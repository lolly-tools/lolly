// SPDX-License-Identifier: MPL-2.0
import { mountCalculator } from './production-calculator.ts';
// Short strings printed on the festival pieces, independent of shell language.
const campaigns = [
  ['en', 'English', 'Brisbane', 'BNE', '17 JUL', '17.07.27', 'Radio', 'ALL ACCESS'],
  ['zh-Hans', '中文', '广州', 'CAN', '7月24日', '2027年7月24日', '电台', '全场通行证'],
  ['ar', 'العربية', 'دبي', 'DXB', '٧ أغسطس', '٠٧.٠٨.٢٧', 'إذاعة', 'دخول شامل'],
  ['cs', 'Čeština', 'Praha', 'PRG', '14. 8.', '14. 8. 2027', 'Rádio', 'Všechny zóny'],
] as const;
const words: Record<string, [string, string[], string[]]> = {
  'zh-Hans': [
    '形态',
    ['城市指南', 'B 厅', '演出阵容', '数据', '黎明', '形态', '聆听', '信号', '影响', '轨道', '回声', '安可'],
    [
      '第 01 期',
      '三楼',
      '16:00 入场',
      '到场人数',
      '光影研究',
      '声音节',
      '电台 01',
      '音响系统',
      '年度回顾',
      '雕塑',
      '印刷系列',
      '现场字幕',
    ],
  ],
  ar: [
    'شكل',
    [
      'دليل المدينة',
      'استوديو ب',
      'البرنامج',
      'بالأرقام',
      'الفجر',
      'شكل',
      'استمع',
      'إشارة',
      'الأثر',
      'مدار',
      'صدى',
      'من جديد',
    ],
    [
      'العدد ١',
      'الطابق ٣',
      'الدخول ١٦:٠٠',
      'الحضور',
      'دراسة الضوء',
      'مهرجان الصوت',
      'إذاعة ١',
      'نظام الصوت',
      'حصاد العام',
      'منحوتة',
      'مطبوعات',
      'عناوين حية',
    ],
  ],
  cs: [
    'Tvar',
    [
      'Průvodce',
      'Studio B',
      'Program',
      'Čísla',
      'Úsvit',
      'Tvar',
      'Poslech',
      'Signál',
      'Dopad',
      'Oběžnice',
      'Ozvěna',
      'Přídavek',
    ],
    [
      'Č. 01',
      '3. patro',
      'Vstup 16.00',
      'Účast',
      'Studie světla',
      'Festival zvuku',
      'Rádio 01',
      'Ozvučení',
      'Rok v kostce',
      'Socha',
      'Série tisků',
      'Živé titulky',
    ],
  ],
};

function campaign(root: HTMLElement) {
  const artwork = root.querySelector<HTMLElement>('.campaign')!;
  const controls = root.querySelector<HTMLElement>('.cities')!;
  const cards = Array.from(root.querySelectorAll<HTMLElement>('.tile'), (tile) => {
    const title = tile.querySelector('div.cardFoot span')!;
    const tag = tile.querySelector('div.cardFoot small')!;
    return { tile, title, tag, original: title.textContent, caption: tag.textContent };
  });
  function select(i: number) {
    const [lang, , city, code, day, date, station, pass] = campaigns[i]!;
    const text = words[lang],
      name = text?.[0] ?? 'Form';
    artwork.lang = lang;
    artwork.classList.toggle('local', lang !== 'en');
    artwork.dataset.city = String(i);
    artwork.setAttribute('aria-label', [name, city, date, pass, station].join(' · '));
    const dir = lang === 'ar' ? 'rtl' : 'ltr';
    const set = (selector: string, value: string) =>
      root.querySelectorAll(selector).forEach((el) => {
        el.textContent = value;
      });
    set('.form-name', name);
    set('.p-date', date);
    set('.p-code', code);
    set('.p-city', city);
    set('.p-day', day);
    set('.access-label', pass);
    set('.radio-label', station);
    artwork.querySelectorAll<HTMLElement>('.pass,.soundhead,.posterfoot,.postertop').forEach((el) => {
      el.dir = dir;
    });
    const img = artwork.querySelector<HTMLImageElement>('.sculpt img')!;
    img.src = `/info/form-media/form-${i}.svg`;
    cards.forEach(({ tile, title, tag, original, caption }, n) => {
      // Keep the link's accessible name in the reader's language.
      for (const face of tile.querySelectorAll<HTMLElement>('.cardTop,.cardFoot')) {
        face.lang = lang;
        face.dir = dir;
      }
      title.textContent = text?.[1][n] ?? original;
      tag.textContent = text?.[2][n] ?? caption;
    });
    for (const button of controls.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(button.lang === lang));
  }
  controls.replaceChildren(...campaigns.map(([lang, label], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.lang = lang;
    button.dir = 'auto';
    button.textContent = label;
    button.onclick = () => select(i);
    return button;
  }));
  const initial = root.lang.startsWith('zh') ? 'zh-Hans' : root.lang;
  select(Math.max(0, campaigns.findIndex(([lang]) => lang === initial)));
}

function coverFlow(root: HTMLElement) {
  const rail = root.querySelector<HTMLElement>('.rail')!;
  const cards = Array.from(rail.querySelectorAll('a'));
  const total = cards.length;
  const action = root.querySelector<HTMLAnchorElement>('.take')!;
  const direction = root.dir === 'rtl' ? -1 : 1;
  let active = 5;
  function select(index: number) {
    active = (index + total) % total;
    cards.forEach((card, i) => {
      const offset = ((i - active + total * 1.5) % total) - total / 2;
      const distance = Math.abs(offset),
        sign = Math.sign(offset) * direction;
      const x = sign * (distance === 0 ? 0 : 87 + (distance - 1) * 57);
      const tilt = -sign * (distance === 0 ? 0 : distance === 1 ? 33 : 46);
      const scale = distance === 0 ? 1 : 0.88 - (distance - 1) * 0.03;
      const style = card.style;
      card.tabIndex = -1;
      style.zIndex = String(total - distance);
      style.visibility = distance > 4 ? 'hidden' : 'visible';
      style.transitionDuration = distance > 4 ? '0s' : '';
      style.transform = `translate(-50%,-50%) translateX(${x}%) perspective(1050px) rotateY(${tilt}deg) scale(${scale})`;
      card.setAttribute('aria-current', String(distance === 0));
    });
    const current = cards[active]!;
    action.querySelector('span')!.textContent = current.getAttribute('aria-label');
    action.setAttribute('href', current.getAttribute('href')!);
    root.querySelector<HTMLElement>('.rain')!.style.setProperty('--glow', current.style.getPropertyValue('--bg'));
  }
  select(active);
  root.querySelectorAll<HTMLButtonElement>('.fan-nav button').forEach((b, i) => {
    b.onclick = () => select(active + (i ? 1 : -1));
  });
  let start: number | null = null,
    swiped = false;
  rail.onpointerdown = (e) => {
    start = e.clientX;
    swiped = false;
  };
  rail.onpointerup = (e) => {
    if (start != null && Math.abs(e.clientX - start) > 27) {
      swiped = true;
      select(active + direction * Math.sign(start - e.clientX));
    }
    start = null;
  };
  rail.onpointercancel = () => {
    start = null;
  };
  cards.forEach((a, i) => {
    a.onclick = (e) => {
      if (swiped && e.detail) {
        e.preventDefault();
        swiped = false;
      } else if (i !== active) {
        e.preventDefault();
        select(i);
      }
    };
  });
  rail.onkeydown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      select(active + direction * (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.key === 'Enter' && e.target === rail) {
      e.preventDefault();
      action.click();
    }
  };
}

function integrations(root: HTMLElement) {
  const wall = root.querySelector<HTMLElement>('.constellation')!;
  const filters = root.querySelectorAll<HTMLButtonElement>('.filters button');
  const status = root.querySelector<HTMLElement>('.connections .sr')!;
  const clear = () => wall.querySelector('.chosen')?.classList.remove('chosen');
  function show(current: HTMLButtonElement) {
    clear();
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === current));
    let count = 0;
    for (const li of wall.querySelectorAll('li')) {
      li.hidden = current !== filters[0] && li.dataset.group !== current.dataset.group;
      if (!li.hidden) li.style.setProperty('--order', String(count++));
    }
    status.textContent = current.textContent + ' · ' + count.toLocaleString(root.lang);
  }
  for (const button of filters) button.onclick = () => show(button);
  show(filters[0]!);
  for (const anchor of wall.querySelectorAll('a')) {
    let pointer = '';
    const position = () => {
      const label = anchor.querySelector<HTMLElement>('.caption')!;
      label.style.translate = 'none';
      const box = label.getBoundingClientRect();
      label.style.translate = Math.max(9 - box.x, Math.min(0, innerWidth - 9 - box.right)) + 'px 0';
    };
    anchor.onpointerenter = position;
    anchor.onfocus = position;
    anchor.onpointerdown = (e) => {
      pointer = e.pointerType;
    };
    anchor.onclick = (e) => {
      if (!anchor.classList.contains('chosen') && e.detail && (pointer === 'touch' || pointer === 'pen')) {
        e.preventDefault();
        position();
        clear();
        anchor.classList.add('chosen');
        status.textContent = anchor.getAttribute('aria-label') + '. ' + status.dataset.tap;
      }
    };
  }
  return clear;
}

type OpenLens = (source: HTMLDialogElement, container: HTMLElement) => {
  el: HTMLDialogElement;
  close: () => void;
};

function screenshots(root: HTMLElement, openLens: OpenLens) {
  const pair = root.querySelector<HTMLElement>('.pair')!;
  const devices = pair.querySelectorAll('a');
  const modes = root.querySelectorAll<HTMLButtonElement>('.modes button');
  const source = root.querySelector<HTMLDialogElement>('.lens')!;
  const labels = source.querySelectorAll('.big-screen,.little-screen');
  for (const [i, button] of modes.entries())
    button.onclick = () => {
      modes.forEach((el, j) => { el.setAttribute('aria-pressed', String(i === j)); });
      pair.classList.toggle('music', !!i);
      devices.forEach((el, j) => {
        const img = el.querySelector('img')!;
        const path = i
          ? j
            ? '/info/shots/music-phone.svg'
            : '/info/shots/music-studio.svg'
          : j
            ? '/info/form-media/lab410.svg'
            : '/info/form-media/lab1376.svg';
        // The shell verifies a signed shot asynchronously. Keep the intended
        // destination available even when the previous frame is still visible.
        el.href = path;
        img.src = path;
        img.alt = labels[j]!.textContent + ' · ' + button.textContent;
      });
    };
  if (typeof source.showModal !== 'function') return;
  function inspect(link: HTMLAnchorElement) {
    const { el: dialog, close } = openLens(source, root);
    const preview = dialog.querySelector('img')!;
    const switches = dialog.querySelectorAll<HTMLButtonElement>('.big-screen,.little-screen');
    function show(device: HTMLAnchorElement) {
      const img = device.querySelector('img')!;
      preview.src = device.href;
      preview.alt = img.alt;
      dialog.classList.toggle('portrait', device === devices[1]);
      dialog.classList.toggle('console-only', device.classList.contains('approvals'));
      switches.forEach((button, j) => { button.setAttribute('aria-pressed', String(device === devices[j])); });
      dialog.querySelector('.zoom')!.scrollLeft = 0;
    }
    switches.forEach((button, i) => {
      button.onclick = () => show(devices[i]!);
    });
    const dismiss = dialog.querySelector<HTMLButtonElement>('.close')!;
    dismiss.onclick = () => close();
    dialog.onclick = (e) => {
      if (e.target === dialog) close();
    };
    show(link);
    dismiss.focus();
  }
  for (const link of root.querySelectorAll<HTMLAnchorElement>('.pair a,a.approvals'))
    link.onclick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      inspect(link);
    };
}

export function mountForm(host: ParentNode, openLens: OpenLens): () => void {
  const root = host.querySelector<HTMLElement>('.form-page');
  if (!root) return () => {};
  const guides = root.querySelector<HTMLDetailsElement>('.guides')!;
  mountCalculator(root);
  // A direct link to an example opens that example. Ordinary visits keep all three closed.
  const folds = root.querySelectorAll<HTMLDetailsElement>('details.ed-fold');
  const reveal = (hash: string) => {
    for (const fold of folds) {
      const heading = fold.querySelector('summary h2');
      if (hash === '#' + fold.id || (heading && hash === '#' + heading.id)) fold.open = true;
    }
  };
  const followHash = () => reveal(window.location.hash);
  followHash();
  window.addEventListener('hashchange', followHash);
  campaign(root);
  coverFlow(root);
  screenshots(root, openLens);
  // The last control on the page opens downwards, beyond the visible area.
  const map = host.querySelector<HTMLDetailsElement>('.footer-sitemap .sitemap-disclosure');
  const revealMap = () => {
    if (map?.open) map.scrollIntoView({ block: 'start' });
  };
  map?.addEventListener('toggle', revealMap);
  const clear = integrations(root);
  root.classList.add('ready');
  const click = (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (link && root.contains(link) && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) reveal(link.hash);
    if (!e.target.closest('.guides summary')) guides.open = false;
    if (!e.target.closest('.constellation a')) clear();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    clear();
    if (guides.open) {
      guides.open = false;
      guides.querySelector('summary')!.focus();
    }
  };
  document.addEventListener('click', click);
  document.addEventListener('keydown', key);
  const observer =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries)
              if (entry.isIntersecting) {
                entry.target.classList.add('arrived');
                observer?.unobserve(entry.target);
              }
          },
          { threshold: 0.06 },
        );
  root.querySelectorAll('.pair,.team,.constellation,.tiles').forEach((el) => { observer?.observe(el); });
  return () => {
    window.removeEventListener('hashchange', followHash);
    observer?.disconnect();
    map?.removeEventListener('toggle', revealMap);
    document.removeEventListener('click', click);
    document.removeEventListener('keydown', key);
  };
}
