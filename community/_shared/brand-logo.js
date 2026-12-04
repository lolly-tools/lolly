// === lolly:shared brand-logo - canonical source; edit here and run pnpm run sync:shared ===
// Resolve only slots declared by the active design system. Catalogue tags describe
// available artwork; they do not say which identity the person selected.
async function resolveBrandLogo(dark, mono) {
  if (!host.tokens || !host.tokens.resolve || !host.assets || !host.assets.get) return null;
  var suffix = dark ? '-reverse' : '';
  var treatments = mono ? ['mono', 'primary'] : ['primary', 'mono'];
  for (var t = 0; t < treatments.length; t++) {
    for (var o = 0; o < 2; o++) {
      var variant = (o ? 'vertical-' : 'horizontal-') + treatments[t] + suffix;
      try {
        var id = await host.tokens.resolve('{asset.logo.' + variant + '}');
        if (typeof id !== 'string' || !id.trim() || id.indexOf('{') !== -1) continue;
        var asset = await host.assets.get(id);
        if (asset && typeof asset.url === 'string' && asset.url) return asset;
      } catch { /* Try another declared slot on the same background. */ }
    }
  }
  return null;
}

var _lastBrandLogoWarning = '';
function brandLogoWarning(missing) {
  var message = missing
    ? 'A logo for this background is unavailable in the active design system. Add a matching mark in Logos, or turn off the logo.'
    : '';
  if (message && message !== _lastBrandLogoWarning && host.log) host.log('warn', message);
  _lastBrandLogoWarning = message;
  return message;
}
// === /lolly:shared brand-logo ===

// === lolly:shared brand-logo-size - canonical source; edit here and run pnpm run sync:shared ===
// Compute a readable brand logo height from the canvas short side and the active
// design system's marks.default.minSize floor (or 24 px / 8 mm default floor, Plan 378 D6a).
async function resolveBrandLogoSize(choice, shortSide, unit) {
  var u = unit === 'mm' ? 'mm' : 'px';
  var shares = { small: 0.055, standard: 0.08, large: 0.115 };
  var share = shares[choice] || shares.standard;
  var floor = u === 'mm' ? 8 : 24;
  try {
    if (host && host.tokens && typeof host.tokens.snapshot === 'function') {
      var snap = await host.tokens.snapshot();
      var doc = snap && snap.document;
      var ext = doc && doc.$extensions && doc.$extensions['com.suse.lolly'];
      var minSize = ext && ext.marks && ext.marks.default && ext.marks.default.minSize;
      if (minSize && typeof minSize === 'object') {
        if (u === 'mm' && typeof minSize.mm === 'number' && minSize.mm > 0) floor = Math.max(floor, minSize.mm);
        else if (u === 'px') {
          if (typeof minSize.px === 'number' && minSize.px > 0) floor = Math.max(floor, minSize.px);
          else if (typeof minSize.mm === 'number' && minSize.mm > 0) floor = Math.max(floor, minSize.mm * 96 / 25.4);
        }
      }
    }
  } catch (_) { /* Fall back to the default floor when token metadata is unavailable. */ }
  var side = typeof shortSide === 'number' && isFinite(shortSide) && shortSide > 0 ? shortSide : (u === 'mm' ? 100 : 600);
  var value = Math.max(floor, Math.round(side * share * 10) / 10);
  return { value: value, floor: floor, unit: u, css: value + u };
}
// === /lolly:shared brand-logo-size ===
