// Background page readings run only after extension approval.
importScripts('policy.js', 'workspace-origin.js', 'workspaces.js', 'consent-flow.js');

const CDP = '1.3';

/**
 * Site read (`lolly-capture/site`) budgets. Every one of them degrades, never throws.
 *
 * Kept deliberately tight, because the wait is the risk. This worker is an MV3
 * service worker: Chrome may evict it while it is idle-waiting, and the tab
 * close lives in a `finally` that eviction skips. Two things guard that — a
 * keep-alive ticker while a read runs, and a session-recorded tab list swept on
 * the next worker start (see `sweepOrphanTabs`) — but the cheapest guard is not
 * to wait 75 seconds in the first place. Worst case here is ~50 s.
 */
const SITE_LOAD_TIMEOUT_MS = 30000;
const SITE_SETTLE_MS = 600;
const SITE_COLLECT_TIMEOUT_MS = 20000;
const SITE_CAPS = {
  /** Characters of `documentElement.outerHTML` kept (~4 MB of latin text). */
  maxHtmlChars: 4_000_000,
  /** Characters of stylesheet text kept in total, across every sheet. */
  maxCssChars: 4_000_000,
  maxSheets: 60,
  maxRulesPerSheet: 20_000,
  maxAssets: 10,
  maxAssetBytes: 2_000_000,
  maxAssetTotalBytes: 8_000_000,
  fetchTimeoutMs: 8000,
};

// ─── The tab-close guarantee ──────────────────────────────────────────────────
// Both readings promise the same thing: one inactive tab, opened for one
// reading, closed again. The close is in a `finally`, which is in-worker state —
// if Chrome evicts this service worker mid-read, the `finally` never runs and an
// inactive tab is left loaded on a third-party origin, in the user's own
// profile, still running that page's scripts, with nothing on screen to say
// Lolly opened it. That is a privacy failure, not an untidy one.
//
// So the tab id is written to session storage the moment it exists and removed
// when the tab is closed, and every start of this worker sweeps whatever is
// left over. A worker start only happens when the worker was NOT running, so a
// recorded id at that moment is by definition an orphan. Session storage (not
// local) because the list must not survive the browser: a tab id means nothing
// in the next session, and stale ids would close a tab somebody else opened.

const OPEN_TABS_KEY = 'lolly-open-tabs';

async function readOpenTabs() {
  const bag = await chrome.storage.session.get(OPEN_TABS_KEY);
  const ids = bag && bag[OPEN_TABS_KEY];
  return Array.isArray(ids) ? ids : [];
}

async function rememberTab(tabId) {
  try {
    const ids = await readOpenTabs();
    if (!ids.includes(tabId)) await chrome.storage.session.set({ [OPEN_TABS_KEY]: [...ids, tabId] });
  } catch { /* the sweep is a safety net; never let it break a reading */ }
}

async function forgetTab(tabId) {
  try {
    const ids = await readOpenTabs();
    await chrome.storage.session.set({ [OPEN_TABS_KEY]: ids.filter((id) => id !== tabId) });
  } catch { /* as above */ }
}

async function sweepOrphanTabs() {
  try {
    const ids = await readOpenTabs();
    if (!ids.length) return;
    await chrome.storage.session.set({ [OPEN_TABS_KEY]: [] });
    for (const id of ids) {
      try { await chrome.tabs.remove(id); } catch { /* already gone */ }
    }
  } catch { /* nothing to sweep, or no storage */ }
}

// Top-level, so it runs on install, on browser start, and on every revival of an
// evicted worker — which is exactly when an orphan can exist. Not awaited: a
// classic service worker script has no top-level await, and nothing below
// depends on the sweep finishing.
void sweepOrphanTabs();

/**
 * Hold the worker awake for the length of one reading.
 *
 * An MV3 worker is evicted after ~30 s with no extension-API activity, and both
 * readings spend most of their time in plain timers waiting for a page. Any
 * extension API call resets that clock, so a cheap one on a 20 s tick keeps the
 * worker (and therefore the `finally` that closes the tab) alive. Returns the
 * stop function; always call it in a `finally`.
 */
function keepWorkerAlive() {
  const timer = setInterval(() => {
    try { chrome.runtime.getPlatformInfo().catch(() => {}); } catch { /* worker going down anyway */ }
  }, 20000);
  return () => clearInterval(timer);
}

async function capture(spec = {}, request) {
  const url = String(spec.url ?? '');
  if (!/^https?:\/\//i.test(url)) throw new Error('Only http(s) URLs can be captured.');

  const width = Math.min(10000, Math.max(1, Math.round(Number(spec.width) || 1280)));
  const height = Math.min(10000, Math.max(1, Math.round(Number(spec.height) || 720)));
  const dpr = Number.isFinite(spec.dpr) && spec.dpr > 0 ? Math.min(4, spec.dpr) : 1;
  const waitMs = Number.isFinite(spec.waitMs) ? Math.min(10000, Math.max(0, spec.waitMs)) : 500;

  assertReading(request, 'running');
  const tab = await chrome.tabs.create({ url, active: false });
  request.targetTabId = tab.id;
  const target = { tabId: tab.id };
  await rememberTab(tab.id);
  const stopKeepAlive = keepWorkerAlive();

  try {
    await waitForComplete(tab.id);
    await assertTargetPresent(request, tab.id);
    await chrome.debugger.attach(target, CDP);
    await send(target, 'Page.enable');
    // Drive the layout viewport + device pixel ratio (instead of the real window).
    await send(target, 'Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: dpr, mobile: false,
    });

    // Custom CSS — additive userstyles, layered over the page as a DevTools inspector
    // stylesheet. A <style> element is subject to the page's Content-Security-Policy,
    // and a strict style-src refused it silently; the element stays as the fallback.
    await assertTargetPresent(request, tab.id);
    if (typeof spec.css === 'string' && spec.css.trim()) {
      const css = spec.css.trim().slice(0, 64 * 1024);
      try {
        await send(target, 'DOM.enable');
        await send(target, 'CSS.enable');
        const { frameTree } = await send(target, 'Page.getFrameTree');
        const { styleSheetId } = await send(target, 'CSS.createStyleSheet', { frameId: frameTree.frame.id });
        await send(target, 'CSS.setStyleSheetText', { styleSheetId, text: css });
      } catch {
        await send(target, 'Runtime.evaluate', { expression: injectCssExpr(css) });
      }
    }

    // Scroll: 0..1 fraction of the scrollable height, or a px offset when > 1.
    if (Number.isFinite(spec.scrollDepth) && spec.scrollDepth > 0) {
      const d = spec.scrollDepth;
      const expr = d <= 1
        ? `window.scrollTo(0,(document.body.scrollHeight-window.innerHeight)*${d});`
        : `window.scrollTo(0,${d});`;
      await send(target, 'Runtime.evaluate', { expression: expr });
    }

    await sleep(waitMs);
    if (spec.vector === true) return await walkTab(target, tab.id, width, height, dpr, spec, request);

    // captureBeyondViewport lets a tall height grab below-the-fold content; the
    // device-metrics DPR already scales resolution, so clip.scale stays 1.
    await assertTargetPresent(request, tab.id);
    const { data } = await send(target, 'Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height, scale: 1 },
    });
    await assertTargetPresent(request, tab.id);
    return { dataUrl: `data:image/png;base64,${data}` };
  } finally {
    stopKeepAlive();
    try { await chrome.debugger.detach(target); } catch { /* already gone */ }
    if (request.targetTabId === tab.id) request.targetTabId = null;
    try { await chrome.tabs.remove(tab.id); } catch { /* already closed */ }
    await forgetTab(tab.id);
  }
}

/** The ceiling on the bytes one vector reading hands back from the tab. */
const WALK_RESOURCE_BYTES = 48 * 1024 * 1024;

/**
 * The vector reading: the packaged page-walk script (built from the Lolly app's
 * shells/web/src/capture/page-walk.ts) turns the live layout into SVG geometry in
 * the tab. This returns the walk, a screenshot of the same moment and the bytes of
 * the pictures, stylesheets and font files it named, which the app finishes on its
 * side (outlined text, filled region boxes, a score against the screenshot).
 *
 * Only the extension's own copy of the script runs: the request carries options,
 * never code. The bytes come from what the tab already loaded, and a font the cache
 * does not keep is asked for through the page's own network stack, which the page's
 * Content-Security-Policy still governs. Nothing is fetched from elsewhere.
 */
async function walkTab(target, tabId, width, height, dpr, spec, request) {
  const script = await fetch(chrome.runtime.getURL('page-walk.js')).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  if (!script) throw new Error('This copy of the extension has no page-walk script. Install a packaged build.');
  await assertTargetPresent(request, tabId);
  await send(target, 'Animation.enable').catch(() => {});
  await send(target, 'Animation.setPlaybackRate', { playbackRate: 0 }).catch(() => {});
  const [sx, sy] = JSON.parse((await send(target, 'Runtime.evaluate', { expression: 'JSON.stringify([scrollX, scrollY])', returnByValue: true })).result.value);
  const { data: shot } = await send(target, 'Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true, clip: { x: sx, y: sy, width, height, scale: 1 },
  });
  await assertTargetPresent(request, tabId);
  await send(target, 'Runtime.evaluate', { expression: script });
  const inset = (v) => (Number.isFinite(v) ? Math.min(0.9, Math.max(0, v)) : 0);
  const c = spec.crop ?? {};
  const l = inset(c.left), r = inset(c.right), t = inset(c.top), b = inset(c.bottom);
  const win = { x: width * l, y: height * t, width: width * (1 - l - r), height: height * (1 - t - b) };
  const out = await send(target, 'Runtime.evaluate', {
    expression: `globalThis.__lollyPageWalk ? globalThis.__lollyPageWalk({ window: ${JSON.stringify(win)} }).then((r) => JSON.stringify(r)) : Promise.reject(new Error('the page-walk script did not install'))`,
    awaitPromise: true, returnByValue: true,
  });
  if (out.exceptionDetails) throw new Error(`The page walk failed: ${out.exceptionDetails.exception?.description ?? out.exceptionDetails.text}`);
  const walk = JSON.parse(out.result.value);
  await assertTargetPresent(request, tabId);
  const resources = await walkResources(target, walk);
  return { vector: { walk, shot, scale: dpr, resources } };
}

/** The tab's bytes for every URL the walk named, plus the url()s inside the
 *  stylesheets it could not read (their font files). Bounded by WALK_RESOURCE_BYTES. */
async function walkResources(target, walk) {
  const sheets = walk.text?.fonts?.sheets ?? [];
  const want = [...(walk.unresolved ?? []), ...sheets, ...(walk.text?.fonts?.rules ?? []).flatMap((rule) => rule.urls ?? [])];
  await send(target, 'Page.enable').catch(() => {});
  let tree = null;
  try { ({ frameTree: tree } = await send(target, 'Page.getResourceTree')); } catch { return {}; }
  const where = new Map();
  const visit = (t) => { for (const res of t.resources ?? []) where.set(res.url, { frameId: t.frame.id, mime: res.mimeType }); for (const child of t.childFrames ?? []) visit(child); };
  visit(tree);
  const out = {};
  let total = 0;
  for (let i = 0; i < want.length; i++) {
    const url = want[i];
    if (out[url] || !/^https?:\/\//.test(url)) continue;
    const hit = where.get(url) ?? { frameId: tree.frame.id, mime: '' };
    let base64 = null;
    try {
      const res = await send(target, 'Page.getResourceContent', { frameId: hit.frameId, url });
      base64 = res.base64Encoded ? res.content : btoa(unescape(encodeURIComponent(res.content)));
    } catch {
      base64 = await loadThroughPage(target, hit.frameId, url);
    }
    if (!base64) continue;
    total += base64.length * 0.75;
    if (total > WALK_RESOURCE_BYTES) break;
    out[url] = { base64, mime: hit.mime };
    if (sheets.includes(url)) {
      let css = '';
      try { css = new TextDecoder().decode(Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0))); } catch { css = ''; }
      for (const m of css.matchAll(/url\(\s*(["']?)([^)"']+)\1\s*\)/g)) {
        if (m[2].startsWith('data:')) continue;
        try { want.push(new URL(m[2], url).href); } catch { /* skipped */ }
      }
    }
  }
  return out;
}

/** One resource through the page's own network stack, as base64, or null. */
async function loadThroughPage(target, frameId, url) {
  await send(target, 'Network.enable').catch(() => {});
  for (const includeCredentials of [true, false]) {
    let resource;
    try { ({ resource } = await send(target, 'Network.loadNetworkResource', { frameId, url, options: { disableCache: false, includeCredentials } })); } catch { continue; }
    if (!resource?.success || !resource.stream) continue;
    let bin = '';
    try {
      for (;;) {
        const chunk = await send(target, 'IO.read', { handle: resource.stream, size: 1 << 20 });
        bin += chunk.base64Encoded ? atob(chunk.data) : unescape(encodeURIComponent(chunk.data));
        if (bin.length > WALK_RESOURCE_BYTES) return null;
        if (chunk.eof) break;
      }
    } finally {
      await send(target, 'IO.close', { handle: resource.stream }).catch(() => {});
    }
    return btoa(bin);
  }
  return null;
}

function send(target, method, params) {
  return chrome.debugger.sendCommand(target, method, params || {});
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Resolve when the tab finishes loading, or after a timeout (proceed regardless —
// waitMs gives JS-heavy pages extra settle time after this).
function waitForComplete(tabId, timeoutMs = 30000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timer);
      resolve();
    };
    const onUpdated = (id, info) => { if (id === tabId && info.status === 'complete') finish(); };
    chrome.tabs.onUpdated.addListener(onUpdated);
    const timer = setTimeout(finish, timeoutMs);
    chrome.tabs.get(tabId).then((t) => { if (t && t.status === 'complete') finish(); }).catch(() => {});
  });
}

function injectCssExpr(css) {
  // JSON.stringify yields a safe, fully-escaped JS string literal for the CSS.
  return `(function(){var s=document.createElement('style');s.setAttribute('data-lolly-userstyle','');s.textContent=${JSON.stringify(css)};(document.head||document.documentElement).appendChild(s);})()`;
}

// ─── Site read (lolly-capture/site) ───────────────────────────────────────────

/**
 * Read ONE first-party page for the Lolly app's design-system website source.
 *
 * The page is loaded in an inactive tab exactly as the screenshot path loads it,
 * then a single injected collector (collectSite, below) runs in the tab's isolated
 * world and returns the markup, the stylesheet text and a few icon/logo byte
 * blobs. No crawling: one URL, one tab, one reading, tab closed in the `finally`.
 *
 * Everything is capped (SITE_CAPS) and every failure inside the collector is
 * swallowed there, so a hostile or half-broken page yields partial output rather
 * than an error or a hang.
 */
async function readSite(rawUrl, options = {}, request) {
  const url = String(rawUrl ?? '');
  if (!/^https?:\/\//i.test(url)) throw new Error('Only http(s) URLs can be read.');

  assertReading(request, 'running');
  const tab = await chrome.tabs.create({ url, active: false });
  request.targetTabId = tab.id;
  await rememberTab(tab.id);
  const stopKeepAlive = keepWorkerAlive();

  try {
    await waitForComplete(tab.id, SITE_LOAD_TIMEOUT_MS);
    // Late webfonts and CSSOM-inserted styles land just after `complete`.
    await sleep(SITE_SETTLE_MS);

    await assertTargetPresent(request, tab.id);
    const frames = await withTimeout(
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: collectSite,
        args: [SITE_CAPS, request.targetOrigin],
      }),
      SITE_COLLECT_TIMEOUT_MS,
      'Reading the page timed out.',
    );
    await assertTargetPresent(request, tab.id);
    const collected = frames && frames[0] && frames[0].result;
    if (!collected) throw new Error('The page returned nothing to read.');

    // The screenshot is a bonus (it feeds the colour census with the page AS
    // PAINTED, which catches canvas/webfont brands the CSS misses). It reuses the
    // DevTools path the screenshot capability already uses — no new permission —
    // and a failure here never fails the read.
    let screenshotBase64;
    if (options && options.screenshot) {
      screenshotBase64 = await screenshotTab(tab.id, 1280, 800, 1, request).catch(() => undefined);
    }

    await assertTargetPresent(request, tab.id);
    return {
      html: collected.html || '',
      cssTexts: collected.cssTexts || [],
      styles: collected.styles,
      assets: collected.assets || [],
      finalUrl: collected.finalUrl || url,
      screenshotBase64,
    };
  } finally {
    stopKeepAlive();
    if (request.targetTabId === tab.id) request.targetTabId = null;
    try { await chrome.tabs.remove(tab.id); } catch { /* already closed */ }
    await forgetTab(tab.id);
  }
}

/** Page.captureScreenshot over an ALREADY-OPEN tab (the site read's bonus PNG). */
async function screenshotTab(tabId, width = 1280, height = 800, dpr = 1, request) {
  await assertTargetPresent(request, tabId);
  const target = { tabId };
  await chrome.debugger.attach(target, CDP);
  try {
    await send(target, 'Page.enable');
    await send(target, 'Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: dpr, mobile: false,
    });
    await assertTargetPresent(request, tabId);
    const { data } = await send(target, 'Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height, scale: 1 },
    });
    await assertTargetPresent(request, tabId);
    return data; // bare base64, no data: prefix
  } finally {
    try { await chrome.debugger.detach(target); } catch { /* already gone */ }
  }
}

// Reject after ms. The underlying work keeps running, but the tab close in
// readSite's `finally` tears it down, so nothing is left behind.
function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); },
    );
  });
}

/**
 * Runs IN THE TARGET PAGE (chrome.scripting isolated world), not in this worker —
 * it is serialised by `func:`, so it may not reference anything outside itself.
 *
 * Subresource fetches are made from the page, with fetch's default
 * `credentials: 'same-origin'`: a same-origin stylesheet the page could read, we
 * can read; a cross-origin one (a CDN, fonts.googleapis.com) is fetched WITHOUT
 * cookies. Nothing is sent anywhere — the bytes go back to the Lolly tab that
 * asked, and the app parses them on-device.
 */
async function collectSite(caps, expectedOrigin) {
  if (location.origin !== expectedOrigin) throw new Error('The page moved to another site.');
  const out = { html: '', cssTexts: [], assets: [], finalUrl: location.href, styles: null };

  // Read a bounded sample of visible elements, with no text or selectors retained.
  try {
    const properties = ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'gap', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-left-radius'];
    const values = [];
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
    let sampled = 0;
    let visited = 0;
    let element = walker.currentNode;
    while (element && sampled < 200 && visited < 1000) {
      visited++;
      const style = getComputedStyle(element);
      if (style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length) {
        sampled++;
        for (const property of properties) values.push({ property, value: style.getPropertyValue(property).slice(0, 160) });
      }
      element = walker.nextNode();
    }
    out.styles = { version: 1, mode: 'computed', sampled, truncated: !!element, values, viewport: { width: innerWidth, height: innerHeight, scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' } };
  } catch { /* Older transports still provide declared styles. */ }

  const absolute = (u) => {
    if (!u || typeof u !== 'string') return null;
    try { return new URL(u.trim(), document.baseURI).href; } catch { return null; }
  };

  const fetchCapped = async (url) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), caps.fetchTimeoutMs);
    try {
      const res = await fetch(url, { signal: ctl.signal, redirect: 'follow' });
      if (!res.ok) return null;
      return res;
    } catch { return null; } finally { clearTimeout(timer); }
  };

  /**
   * Read a body under `cap`, refusing rather than buffering past it.
   *
   * The declared length is checked first, then every chunk as it arrives, so a
   * response with no Content-Length — or a lying one — cannot allocate past the
   * cap. This is the same shape as read_capped in the native transport
   * (each Tauri shell's src-tauri/src/site_fetch.rs), and it is the difference
   * between a cap and a post-mortem: `await res.arrayBuffer()` then checking
   * `byteLength` has already paid for every byte it is about to discard, which
   * on a page serving thirty oversize responses is thirty full downloads into
   * the memory of the browser the person is using.
   *
   * Returns null for over-cap, unreadable or aborted — one asset never fails a
   * reading.
   */
  const readCapped = async (res, cap) => {
    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > cap) return null;
    if (!res.body || typeof res.body.getReader !== 'function') {
      // No stream to read (an opaque or synthetic response): the declared-length
      // check above is the only bound available, so honour the cap afterwards.
      try {
        const buffer = await res.arrayBuffer();
        return buffer.byteLength > cap ? null : new Uint8Array(buffer);
      } catch { return null; }
    }
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > cap) {
          try { await reader.cancel(); } catch { /* the socket is going anyway */ }
          return null;
        }
        chunks.push(value);
      }
    } catch { return null; }
    // `merged`, not `out` — the collector's accumulator is called that, and
    // shadowing it inside the one helper that returns bytes is a trap.
    const merged = new Uint8Array(size);
    let at = 0;
    for (const chunk of chunks) {
      merged.set(chunk, at);
      at += chunk.byteLength;
    }
    return merged;
  };

  const toBase64 = (bytes) => {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  };

  // ── Markup ──
  try {
    const html = document.documentElement ? document.documentElement.outerHTML : '';
    out.html = html.length > caps.maxHtmlChars ? html.slice(0, caps.maxHtmlChars) : html;
  } catch { /* leave html empty */ }

  // ── Stylesheets ──
  let cssBudget = caps.maxCssChars;
  const pushCss = (text) => {
    if (!text || cssBudget <= 0) return;
    const slice = text.length > cssBudget ? text.slice(0, cssBudget) : text;
    cssBudget -= slice.length;
    out.cssTexts.push(slice);
  };

  const deferredHrefs = [];
  let sheets = [];
  try { sheets = Array.prototype.slice.call(document.styleSheets, 0, caps.maxSheets); } catch { sheets = []; }

  for (const sheet of sheets) {
    if (cssBudget <= 0) break;
    let href = null;
    let inlineStyleElement = false;
    try {
      href = sheet.href || null;
      const owner = sheet.ownerNode;
      inlineStyleElement = !href && !!owner && owner.nodeName === 'STYLE';
    } catch { /* treat as unreadable */ }

    // An inline <style> is already inside the HTML above, so serialising it here
    // would double-count every declaration in the census. Only sheets the markup
    // does NOT carry are collected: external ones, and constructed / adopted
    // sheets (no owner node), which exist only in the CSSOM.
    if (inlineStyleElement) continue;

    let rules = null;
    try { rules = sheet.cssRules; } catch { rules = null; } // cross-origin: opaque
    if (rules) {
      let text = '';
      const n = Math.min(rules.length, caps.maxRulesPerSheet);
      for (let i = 0; i < n && text.length < cssBudget; i++) {
        try { text += `${rules[i].cssText}\n`; } catch { /* skip one rule */ }
      }
      pushCss(text);
    } else if (href) {
      deferredHrefs.push(href);
    }
  }

  // The opaque ones: fetch the file the page itself already loaded. Capped as
  // it streams, at whatever is left of the budget — a 200 MB "stylesheet" costs
  // the bytes up to the cap and then nothing.
  for (const href of deferredHrefs) {
    if (cssBudget <= 0) break;
    const res = await fetchCapped(href);
    if (!res) continue;
    const bytes = await readCapped(res, cssBudget);
    if (!bytes) continue;
    try { pushCss(new TextDecoder().decode(bytes)); } catch { /* skip one sheet */ }
  }

  // ── Icon / logo candidates ──
  // Ordered by how likely each is to BE the logo, because only the first
  // caps.maxAssets survive. The app re-derives its own candidate list from the
  // markup; these bytes are keyed by URL, so anything unmatched is simply unused.
  const seen = new Set();
  const candidates = [];
  const addCandidate = (raw) => {
    if (candidates.length >= caps.maxAssets * 3) return;
    const url = absolute(raw);
    // data: URLs are already carried inside the markup; refetching them here
    // would just duplicate bytes we have.
    if (!url || !/^https?:/i.test(url) || seen.has(url)) return;
    seen.add(url);
    candidates.push(url);
  };
  const each = (selector, read) => {
    let nodes = [];
    try { nodes = Array.prototype.slice.call(document.querySelectorAll(selector), 0, 60); } catch { return; }
    for (const node of nodes) {
      try { addCandidate(read(node)); } catch { /* skip one node */ }
    }
  };

  each('link[rel~="apple-touch-icon"], link[rel~="apple-touch-icon-precomposed"], link[rel~="mask-icon"]', (n) => n.getAttribute('href'));
  each('link[rel~="icon"], link[rel~="shortcut"]', (n) => n.getAttribute('href'));
  each('header img, [role="banner"] img, nav img, a[href="/"] img', (n) => n.currentSrc || n.getAttribute('src'));
  each('img[class*="logo" i], img[id*="logo" i], img[alt*="logo" i], img[src*="logo" i], img[class*="brand" i], img[src*="wordmark" i]', (n) => n.currentSrc || n.getAttribute('src'));
  each('meta[property="og:image"], meta[name="og:image"], meta[name="twitter:image"], meta[property="twitter:image"]', (n) => n.getAttribute('content'));

  let assetBudget = caps.maxAssetTotalBytes;
  let attempts = 0;
  for (const url of candidates) {
    if (out.assets.length >= caps.maxAssets || assetBudget <= 0) break;
    // Bound the WORK, not only the output. The candidate list runs to
    // maxAssets * 3, so without this a page that answers every one of them with
    // something unusable costs thirty round trips to keep nothing.
    if (++attempts > caps.maxAssets * 2) break;
    const res = await fetchCapped(url);
    if (!res) continue;
    // The cap is enforced ON THE WAY IN, so an oversize icon costs the first
    // maxAssetBytes and then a cancelled socket — never a full download that is
    // measured and thrown away.
    const bytes = await readCapped(res, Math.min(caps.maxAssetBytes, assetBudget));
    if (!bytes || !bytes.length) continue;
    assetBudget -= bytes.length;
    out.assets.push({
      url,
      mime: (res.headers.get('content-type') || '').split(';')[0].trim(),
      bytesBase64: toBase64(bytes),
    });
  }

  if (location.origin !== expectedOrigin) throw new Error('The page moved to another site.');
  return out;
}
