/* Inform: print-ready production file export (client-side, no build step, no external libraries).
 *
 * window.InformPrint = { renderPNG, renderSVG, exportPackage, inkColors, PLACEMENTS }
 *
 * Output standard (see research notes): PNG, 300 DPI (pHYs), sRGB chunk, transparent background,
 * canvas at exact print size (full front 15x18 in = 4500x5400 px). Companion SVG with fonts
 * embedded as base64 @font-face. One-page PDF work order, order.csv, mockups, all in a ZIP.
 *
 * Artwork is drawn in a 4500 x 5400 coordinate space (the designer's print area).
 * renderPNG/renderSVG opts: {widthPx, heightPx, dpi, fonts:[families], shirtHex, widthIn, heightIn}.
 *   fonts: optional filter; web fonts are auto-detected from font-family attributes (system fonts skipped).
 *   shirtHex: paint in exactly this color becomes a knockout (transparent), so the shirt shows through.
 * exportPackage(order, {download:false, onProgress:fn}) also returns {blob, filename, files, method, sides}.
 * Large PNGs are rasterized in horizontal strips and PNG-encoded with CompressionStream so the
 * export also works on iPhone Safari, which caps a single canvas at ~16.7 million pixels.
 */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var XL = 'http://www.w3.org/1999/xlink';
  var ART_W = 4500, ART_H = 5400;
  var SYSTEM_FONTS = /^(georgia|arial|arial black|helvetica|helvetica neue|times|times new roman|impact|verdana|tahoma|trebuchet ms|courier|courier new|brush script mt|serif|sans-serif|monospace|cursive|fantasy|system-ui|inherit)$/i;
  var SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];

  /* Print placement defaults: canvas size in inches + how the printer should position it. */
  var PLACEMENTS = {
    'full-front':   { label: 'Full front', backLabel: 'Full back',   w: 15, h: 18,  front: 'centered, top of print area 3 in below collar', back: 'centered, top of print area 4 in below collar' },
    'center-chest': { label: 'Center chest', backLabel: 'Center back', w: 10, h: 12,  front: 'centered, top of print area 3 in below collar', back: 'centered, top of print area 4 in below collar' },
    'left-chest':   { label: 'Left chest', backLabel: 'Upper back',   w: 4,  h: 4.8, front: "wearer's left chest, top 3.5 in below collar, centered ~4 in left of shirt center", back: 'centered, top 2 in below collar (upper back / yoke)' },
    'full-back':    { label: 'Full back', backLabel: 'Full back',    w: 15, h: 18,  front: 'centered, top of print area 3 in below collar', back: 'centered, top of print area 4 in below collar' }
  };

  /* ---------------- small utils ---------------- */
  function escXml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function slug(s) { return String(s || 'customer').trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'customer'; }
  function fmtIn(x) { return (Math.round(x * 100) / 100).toFixed(2).replace(/\.?0+$/, ''); }
  function u8(str) { return new TextEncoder().encode(str); }

  var CRC_T = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes, crc) { crc = (crc === undefined ? 0xFFFFFFFF : crc); for (var i = 0; i < bytes.length; i++) crc = CRC_T[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8); return crc; }
  function crcDone(c) { return (c ^ 0xFFFFFFFF) >>> 0; }

  function blobToDataURL(blob) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsDataURL(blob); });
  }

  /* ---------------- color helpers ---------------- */
  var NAMED = { white: '#ffffff', black: '#000000', red: '#ff0000', blue: '#0000ff', green: '#008000', yellow: '#ffff00', gray: '#808080', grey: '#808080', orange: '#ffa500', pink: '#ffc0cb', purple: '#800080', navy: '#000080', gold: '#ffd700', silver: '#c0c0c0', maroon: '#800000' };
  function normColor(v) {
    if (!v) return null; v = String(v).trim().toLowerCase();
    if (!v || v === 'none' || v === 'transparent' || v === 'currentcolor' || v === 'inherit' || v.indexOf('url(') === 0) return null;
    var m;
    if ((m = v.match(/^#([0-9a-f]{3})$/))) return '#' + m[1].split('').map(function (c) { return c + c; }).join('');
    if ((m = v.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/))) return (m[2] === '00') ? null : '#' + m[1];
    if ((m = v.match(/^rgba?\(\s*([\d.]+)%?\s*[, ]\s*([\d.]+)%?\s*[, ]\s*([\d.]+)%?\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/))) {
      if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
      return '#' + [m[1], m[2], m[3]].map(function (x) { var n = Math.max(0, Math.min(255, Math.round(+x))); return (n < 16 ? '0' : '') + n.toString(16); }).join('');
    }
    return NAMED[v] || null;
  }
  function hexLum(h) { return (parseInt(h.substr(1, 2), 16) * 299 + parseInt(h.substr(3, 2), 16) * 587 + parseInt(h.substr(5, 2), 16) * 114) / 1000; }
  function hexRgb01(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }

  /* ---------------- SVG parsing ---------------- */
  function parseArt(artSvg) {
    try {
      var doc = new DOMParser().parseFromString('<svg xmlns="' + NS + '" xmlns:xlink="' + XL + '">' + (artSvg || '') + '</svg>', 'image/svg+xml');
      if (doc.getElementsByTagName('parsererror').length) return null;
      return doc.documentElement;
    } catch (e) { return null; }
  }
  function styleProp(el, name) {
    var st = el.getAttribute && el.getAttribute('style'); if (!st) return null;
    var m = st.match(new RegExp('(?:^|;)\\s*' + name + '\\s*:\\s*([^;]+)', 'i')); return m ? m[1].trim() : null;
  }
  function attrOrStyle(el, name) { return styleProp(el, name) || (el.getAttribute ? el.getAttribute(name) : null); }

  /* Lists ink colors (distinct fill/stroke/stop-color hex values) found in artSvg, ignoring the shirt color. */
  function inkColors(artSvg, shirtHex) {
    var shirt = normColor(shirtHex), seen = {}, out = [];
    function add(c) { c = normColor(c); if (c && c !== shirt && !seen[c]) { seen[c] = 1; out.push(c); } }
    var root = parseArt(artSvg);
    if (root) {
      var all = root.getElementsByTagName('*');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        // elements inside clipPath/mask don't print as ink
        if (el.closest && el.closest('clipPath,mask')) continue;
        ['fill', 'stroke', 'stop-color'].forEach(function (p) { add(attrOrStyle(el, p)); });
        // text/shapes with no fill attribute default to black
        if (/^(text|rect|circle|ellipse|path|polygon|polyline|tspan)$/i.test(el.localName) && !attrOrStyle(el, 'fill') && !inheritedFill(el)) add('#000000');
      }
    } else {
      var re = /(?:fill|stroke|stop-color)\s*[=:]\s*["']?\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|[a-zA-Z]+)/g, m;
      while ((m = re.exec(artSvg || ''))) add(m[1]);
    }
    return out;
  }
  function inheritedFill(el) { for (var p = el.parentNode; p && p.getAttribute; p = p.parentNode) { if (attrOrStyle(p, 'fill')) return true; } return false; }

  function artFeatures(artSvg) {
    var s = artSvg || '';
    return {
      hasImage: /<image[\s>]/i.test(s),
      hasGradient: /<(linear|radial)Gradient[\s>]/i.test(s),
      hasOpacity: /\b(?:fill-|stroke-)?opacity\s*[=:]\s*["']?\s*0?\.\d/i.test(s),
      hasText: /<text[\s>]/i.test(s)
    };
  }

  /* ---------------- fonts: fetch Google Fonts woff2 and embed as base64 ---------------- */
  var fontCache = {};
  function detectFonts(svgMarkup) {
    // returns {family: {weights:{w:1}, italic:{w:1}, text:'chars'}}
    var res = {}, root = parseArt(svgMarkup);
    function note(famAttr, weight, style, text) {
      if (!famAttr) return;
      var fam = famAttr.split(',')[0].trim().replace(/^['"]|['"]$/g, '').trim();
      if (!fam || SYSTEM_FONTS.test(fam)) return;
      var w = String(weight || '400').toLowerCase(); w = w === 'bold' ? '700' : (w === 'normal' ? '400' : w.replace(/[^0-9]/g, '') || '400');
      var f = res[fam] || (res[fam] = { weights: {}, italic: {}, text: '' });
      if (/italic|oblique/i.test(style || '')) f.italic[w] = 1; else f.weights[w] = 1;
      f.text += text || '';
    }
    if (root) {
      var els = root.getElementsByTagName('*');
      for (var i = 0; i < els.length; i++) {
        var el = els[i], fam = null, wt = null, st = null;
        for (var p = el; p && p.getAttribute; p = p.parentNode) {
          fam = fam || attrOrStyle(p, 'font-family'); wt = wt || attrOrStyle(p, 'font-weight'); st = st || attrOrStyle(p, 'font-style');
        }
        if (/^(text|tspan|textPath)$/.test(el.localName) && fam) note(fam, wt, st, el.textContent);
      }
    } else {
      var re = /font-family="([^"]+)"[^>]*?(?:font-weight="([^"]+)")?[^>]*>([^<]*)/g, m;
      while ((m = re.exec(svgMarkup || ''))) note(m[1].replace(/&apos;|&#39;/g, "'"), m[2], '', m[3]);
    }
    return res;
  }
  function uniqChars(s) { var o = {}, out = ''; Array.from(s).forEach(function (c) { if (!o[c] && !/\s/.test(c)) { o[c] = 1; out += c; } }); return out; }

  async function fetchFontCss(family, weight, italic, text) {
    var key = family + '|' + weight + '|' + italic + '|' + text;
    if (fontCache[key] !== undefined) return fontCache[key];
    var fam = encodeURIComponent(family).replace(/%20/g, '+');
    var urls = [
      'https://fonts.googleapis.com/css2?family=' + fam + ':ital,wght@' + (italic ? 1 : 0) + ',' + weight + (text ? '&text=' + encodeURIComponent(text) : '') + '&display=block',
      'https://fonts.googleapis.com/css2?family=' + fam + (text ? '&text=' + encodeURIComponent(text) : '') + '&display=block'
    ];
    var css = null;
    for (var i = 0; i < urls.length && css === null; i++) {
      try { var r = await fetch(urls[i]); if (r.ok) css = await r.text(); } catch (e) { /* try next */ }
    }
    if (css === null) { fontCache[key] = ''; throw new Error('Google Fonts CSS unavailable for ' + family + ' ' + weight); }
    // inline every url(...) in the CSS as base64
    var parts = css.match(/url\(([^)]+)\)/g) || [], map = {};
    await Promise.all(parts.map(async function (p) {
      var u = p.slice(4, -1).replace(/^['"]|['"]$/g, ''); if (map[u] || /^data:/.test(u)) return;
      var r = await fetch(u); if (!r.ok) throw new Error('font file ' + r.status + ' ' + u);
      var b = await r.blob(), mime = /\.woff2(\?|$)/.test(u) || /woff2/.test(b.type) ? 'font/woff2' : (/\.woff(\?|$)/.test(u) ? 'font/woff' : (b.type || 'font/ttf'));
      var du = await blobToDataURL(b); map[u] = 'data:' + mime + ';base64,' + du.split(',')[1];
    }));
    css = css.replace(/url\(([^)]+)\)/g, function (all, u) { u = u.replace(/^['"]|['"]$/g, ''); return map[u] ? 'url(' + map[u] + ')' : all; });
    css = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/font-display:\s*\w+;?/g, 'font-display: block;');
    fontCache[key] = css; return css;
  }

  /* Builds the @font-face CSS for every web font used in the markup. Never throws: failures warn and fall back to system fonts. */
  async function fontFaceCss(svgMarkup, wantFamilies) {
    var found = detectFonts(svgMarkup), css = [], want = null, tasks = [];
    if (wantFamilies && wantFamilies.length) { want = {}; wantFamilies.forEach(function (f) { want[String(f).toLowerCase()] = 1; }); }
    Object.keys(found).forEach(function (fam) {
      if (want && !want[fam.toLowerCase()]) return;
      var f = found[fam], text = uniqChars(f.text);
      if (!text) return;
      Object.keys(f.weights).forEach(function (w) { tasks.push({ fam: fam, w: w, it: false, text: text }); });
      Object.keys(f.italic).forEach(function (w) { tasks.push({ fam: fam, w: w, it: true, text: text }); });
    });
    var results = await Promise.all(tasks.map(function (t) {
      return fetchFontCss(t.fam, t.w, t.it, t.text).catch(function (e) {
        console.warn('[InformPrint] Could not embed font "' + t.fam + '" (' + t.w + (t.it ? ' italic' : '') + '); the file will use the fallback font. ' + (e && e.message || e));
        return '';
      });
    }));
    results.forEach(function (c) { if (c) css.push(c); });
    return css.join('\n');
  }

  /* Make <image> elements portable: add xlink:href, and inline non-data URLs as data URLs when possible. */
  async function portableImages(markup) {
    var urls = {}, re = /<image\b[^>]*?\s(?:xlink:)?href="([^"]+)"/g, m;
    while ((m = re.exec(markup))) if (!/^data:/i.test(m[1])) urls[m[1]] = 1;
    await Promise.all(Object.keys(urls).map(async function (u) {
      try { var r = await fetch(u.replace(/&amp;/g, '&')); if (!r.ok) throw new Error(r.status); urls[u] = await blobToDataURL(await r.blob()); }
      catch (e) { console.warn('[InformPrint] Could not inline image ' + u + ' (' + e + '); it may not appear in the print file.'); urls[u] = null; }
    }));
    return markup.replace(/<image\b([^>]*?)(\/?)>/g, function (all, attrs, selfClose) {
      var hm = attrs.match(/\s(?:xlink:)?href="([^"]+)"/); if (!hm) return all;
      var href = urls[hm[1]] || hm[1];
      attrs = attrs.replace(/\s(?:xlink:)?href="[^"]*"/g, '');
      return '<image href="' + href + '" xlink:href="' + href + '"' + attrs + selfClose + '>';
    });
  }

  /* ---------------- SVG documents ---------------- */
  function svgRootInfo(markup) {
    // If markup is a full <svg ...> document, return its viewBox + inner; otherwise treat as art in 4500x5400.
    var t = String(markup || '').trim();
    var m = t.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/i);
    if (m) {
      var vb = (m[1].match(/viewBox="([^"]+)"/) || [])[1];
      var nums = vb ? vb.split(/[\s,]+/).map(Number) : null;
      if (!nums || nums.length !== 4) {
        var w = parseFloat((m[1].match(/\swidth="([\d.]+)/) || [])[1]) || 300, h = parseFloat((m[1].match(/\sheight="([\d.]+)/) || [])[1]) || 320;
        nums = [0, 0, w, h];
      }
      return { full: true, vb: nums, inner: t };
    }
    return { full: false, vb: [0, 0, ART_W, ART_H], inner: t };
  }

  // Nested <svg> that maps the source viewBox onto W x H output pixels (top-centered, keep aspect).
  function nestedArt(info, W, H) {
    if (info.full) {
      // replace the root svg attrs with our own placement
      return info.inner.replace(/^<svg\b[^>]*>/i, '<svg x="0" y="0" width="' + W + '" height="' + H + '" viewBox="' + info.vb.join(' ') + '" preserveAspectRatio="xMidYMin meet" overflow="hidden">');
    }
    return '<svg x="0" y="0" width="' + W + '" height="' + H + '" viewBox="' + info.vb.join(' ') + '" preserveAspectRatio="xMidYMin meet" overflow="hidden">' + info.inner + '</svg>';
  }

  /* Knockouts: art filled with the exact shirt color is meant to let the shirt show through, so it must be
     transparent in the print file (otherwise DTG/DTF would print it as ink). Builds a luminance mask from a copy of
     the art: shirt-colored paint -> black (cut), every other paint -> white (keep). */
  function applyKnockout(inner, shirtHex) {
    var shirt = normColor(shirtHex); if (!shirt) return inner;
    var hit = false;
    function swap(v) { var c = normColor(v); if (!c) return v; if (c === shirt) { hit = true; return '#000000'; } return '#ffffff'; }
    var m = inner
      .replace(/\b(fill|stroke|stop-color)(\s*=\s*")([^"]*)"/g, function (a, k, eq, v) { return k + eq + swap(v) + '"'; })
      .replace(/\b(fill|stroke|stop-color)(\s*:\s*)([^;"]+)/g, function (a, k, c, v) { return k + c + swap(v); })
      .replace(/\bid="([^"]+)"/g, 'id="km-$1"')
      .replace(/url\(#([^)]+)\)/g, 'url(#km-$1)')
      .replace(/(\s(?:xlink:)?href=")#([^"]+)"/g, '$1#km-$2"')
      .replace(/<image\b/g, '<image filter="url(#km-white)"');
    if (!hit) return inner;
    return '<defs><filter id="km-white" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter>' +
      '<mask id="km-mask" maskUnits="userSpaceOnUse" x="-20000" y="-20000" width="60000" height="60000" style="mask-type:luminance"><g fill="#ffffff">' + m + '</g></mask></defs>' +
      '<g mask="url(#km-mask)">' + inner + '</g>';
  }

  async function prepare(markup, opts) {
    opts = opts || {};
    var info = svgRootInfo(markup);
    info.inner = await portableImages(info.inner);
    if (opts.shirtHex && !info.full) info.inner = applyKnockout(info.inner, opts.shirtHex);
    var css = await fontFaceCss(info.inner, opts.fonts);
    var style = css ? '<defs><style type="text/css"><![CDATA[\n' + css + '\n]]></style></defs>' : '';
    return { info: info, style: style };
  }

  /* ---------------- PNG encoding ---------------- */
  function pngChunk(type, data) {
    var len = data.length, out = new Uint8Array(12 + len), dv = new DataView(out.buffer);
    dv.setUint32(0, len); out.set(u8(type), 4); out.set(data, 8);
    dv.setUint32(8 + len, crcDone(crc32(out.subarray(4, 8 + len))));
    return out;
  }
  function physChunk(dpi) {
    var ppm = Math.round(dpi / 0.0254), d = new Uint8Array(9), dv = new DataView(d.buffer);
    dv.setUint32(0, ppm); dv.setUint32(4, ppm); d[8] = 1; return pngChunk('pHYs', d);
  }
  function srgbChunk() { return pngChunk('sRGB', new Uint8Array([0])); }
  var PNG_SIG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

  // Insert pHYs + sRGB after IHDR (and drop any existing pHYs/sRGB/gAMA/iCCP) of a canvas-made PNG.
  async function setPngDpi(blob, dpi) {
    var b = new Uint8Array(await blob.arrayBuffer()), parts = [PNG_SIG], p = 8, dv = new DataView(b.buffer);
    while (p < b.length) {
      var len = dv.getUint32(p), type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]), end = p + 12 + len;
      if (!/^(pHYs|sRGB|gAMA|iCCP|cHRM)$/.test(type)) parts.push(b.subarray(p, end));
      if (type === 'IHDR') { parts.push(srgbChunk()); parts.push(physChunk(dpi)); }
      p = end;
    }
    return new Blob(parts, { type: 'image/png' });
  }

  function loadImage(src) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () { res(img); };
      img.onerror = function () { rej(new Error('The browser could not rasterize the SVG (bad markup?).')); };
      img.src = src;
    });
  }
  function svgDataUrl(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }

  async function drawSvgOn(ctx, svg, w, h) {
    var img = await loadImage(svgDataUrl(svg));
    if (img.decode) { try { await img.decode(); } catch (e) { } }
    await sleep(30); // give embedded fonts a beat (Safari)
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
  }

  function stripSvg(prep, W, H, y0, sh) {
    return '<svg xmlns="' + NS + '" xmlns:xlink="' + XL + '" width="' + W + '" height="' + sh + '" viewBox="0 ' + y0 + ' ' + W + ' ' + sh + '">' +
      prep.style + nestedArt(prep.info, W, H) + '</svg>';
  }

  function bboxUpdate(bb, data, w, h, yOff) {
    for (var y = 0; y < h; y++) {
      var row = y * w * 4, rowHas = false, x;
      for (x = 3; x < w * 4; x += 4) if (data[row + x] > 8) { rowHas = true; break; }
      if (!rowHas) continue;
      var first = (x - 3) / 4, last = first;
      for (x = w * 4 - 1; x > (first * 4); x -= 4) if (data[row + x] > 8) { last = (x - 3) / 4; break; }
      if (first < bb.x0) bb.x0 = first; if (last > bb.x1) bb.x1 = last;
      if (y + yOff < bb.y0) bb.y0 = y + yOff; bb.y1 = Math.max(bb.y1, y + yOff);
    }
  }

  // Strip renderer + streaming PNG encoder (CompressionStream 'deflate' = zlib, as PNG IDAT needs).
  async function rasterStreamed(prep, W, H, dpi) {
    var stripH = Math.max(1, Math.min(H, Math.floor(4000000 / W)));
    var canvas = document.createElement('canvas'); canvas.width = W; canvas.height = stripH;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas unavailable');
    var cs = new CompressionStream('deflate'), writer = cs.writable.getWriter();
    var chunksP = new Response(cs.readable).arrayBuffer();
    var bb = { x0: W, y0: H, x1: -1, y1: -1 };
    for (var y0 = 0; y0 < H; y0 += stripH) {
      var sh = Math.min(stripH, H - y0);
      if (sh !== canvas.height) { canvas.height = sh; }
      await drawSvgOn(ctx, stripSvg(prep, W, H, y0, sh), W, sh);
      var data = ctx.getImageData(0, 0, W, sh).data;
      bboxUpdate(bb, data, W, sh, y0);
      var raw = new Uint8Array(sh * (W * 4 + 1));
      for (var y = 0; y < sh; y++) { raw[y * (W * 4 + 1)] = 0; raw.set(data.subarray(y * W * 4, (y + 1) * W * 4), y * (W * 4 + 1) + 1); }
      await writer.write(raw);
    }
    await writer.close();
    var idat = new Uint8Array(await chunksP);
    var ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
    dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    var parts = [PNG_SIG, pngChunk('IHDR', ihdr), srgbChunk(), physChunk(dpi)];
    for (var off = 0; off < idat.length; off += 1 << 20) parts.push(pngChunk('IDAT', idat.subarray(off, Math.min(idat.length, off + (1 << 20)))));
    parts.push(pngChunk('IEND', new Uint8Array(0)));
    return { blob: new Blob(parts, { type: 'image/png' }), bounds: bb };
  }

  // Single-canvas fallback (browsers without CompressionStream).
  async function rasterCanvas(prep, W, H, dpi) {
    var canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('This browser cannot make a ' + W + 'x' + H + ' canvas. Try a desktop browser.');
    await drawSvgOn(ctx, stripSvg(prep, W, H, 0, H), W, H);
    var bb = { x0: W, y0: H, x1: -1, y1: -1 }, step = 512;
    for (var y = 0; y < H; y += step) { var sh = Math.min(step, H - y); bboxUpdate(bb, ctx.getImageData(0, y, W, sh).data, W, sh, y); }
    var blob = await new Promise(function (res, rej) { canvas.toBlob(function (b) { b ? res(b) : rej(new Error('Canvas export failed (image too large for this browser?)')); }, 'image/png'); });
    return { blob: await setPngDpi(blob, dpi), bounds: bb };
  }

  async function renderPNGInfo(markup, opts) {
    opts = opts || {};
    var W = Math.round(opts.widthPx || ART_W), H = Math.round(opts.heightPx || ART_H), dpi = opts.dpi || 300;
    var prep = await prepare(markup, opts);
    var useStream = typeof CompressionStream === 'function' && !opts._singleCanvas;
    var r = useStream ? await rasterStreamed(prep, W, H, dpi) : await rasterCanvas(prep, W, H, dpi);
    var bb = r.bounds, empty = bb.x1 < 0;
    r.width = W; r.height = H; r.dpi = dpi;
    r.artBoundsIn = empty ? null : { x: bb.x0 / dpi, y: bb.y0 / dpi, w: (bb.x1 - bb.x0 + 1) / dpi, h: (bb.y1 - bb.y0 + 1) / dpi };
    return r;
  }

  /* Public: PNG Blob, transparent, 300 DPI pHYs. Blob carries .informInfo = {width,height,dpi,artBoundsIn}. */
  async function renderPNG(artSvg, opts) {
    var r = await renderPNGInfo(artSvg, opts);
    try { r.blob.informInfo = { width: r.width, height: r.height, dpi: r.dpi, artBoundsIn: r.artBoundsIn }; } catch (e) { }
    return r.blob;
  }

  /* Public: standalone SVG string with fonts embedded. Physical size in inches (default 15 x 18 in). */
  async function renderSVG(artSvg, opts) {
    opts = opts || {};
    var dpi = opts.dpi || 300;
    var prep = await prepare(artSvg, opts);
    var vb = prep.info.vb;
    var wIn = opts.widthIn || (opts.widthPx ? opts.widthPx / dpi : vb[2] / dpi), hIn = opts.heightIn || (opts.heightPx ? opts.heightPx / dpi : vb[3] / dpi);
    var body = prep.info.full ? prep.info.inner.replace(/^<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '') : prep.info.inner;
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="' + NS + '" xmlns:xlink="' + XL + '" version="1.1" width="' + fmtIn(wIn) + 'in" height="' + fmtIn(hIn) + 'in" viewBox="' + vb.join(' ') + '">\n' +
      (opts.title ? '<title>' + escXml(opts.title) + '</title>\n' : '') +
      prep.style + '\n' + body + '\n</svg>\n';
  }

  /* ---------------- mockup ---------------- */
  function simpleMockup(artSvg, shirtHex, side, placement) {
    var body = side === 'back'
      ? 'M96 22 L60 34 L12 74 L40 118 L66 102 L66 304 L234 304 L234 102 L260 118 L288 74 L240 34 L204 22 C190 32 172 36 150 36 C128 36 110 32 96 22 Z'
      : 'M96 22 L60 34 L12 74 L40 118 L66 102 L66 304 L234 304 L234 102 L260 118 L288 74 L240 34 L204 22 C196 44 176 56 150 56 C124 56 104 44 96 22 Z';
    var line = hexLum(normColor(shirtHex) || '#ffffff') < 140 ? 'rgba(255,255,255,.3)' : 'rgba(14,15,26,.8)';
    // art box in shirt units: full print area 120 x 144 (a 15x18 in area on a ~37 in wide shirt view)
    var p = PLACEMENTS[placement] || PLACEMENTS['full-front'], k = 120 / 15, w = p.w * k, h = p.h * k;
    var lc = placement === 'left-chest' && side !== 'back';
    var x = lc ? 164 : 150 - w / 2, y = side === 'back' ? 54 : (lc ? 76 : 68); // wearer's left = viewer's right
    return '<svg xmlns="' + NS + '" viewBox="0 0 300 320"><path d="' + body + '" fill="' + (shirtHex || '#ffffff') + '" stroke="' + line + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<svg x="' + x.toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" viewBox="0 0 ' + ART_W + ' ' + ART_H + '" preserveAspectRatio="xMidYMin meet" overflow="hidden">' + artSvg + '</svg></svg>';
  }

  async function renderMockupCanvas(mockupSvg, fonts, W) {
    var prep = await prepare(mockupSvg, { fonts: fonts });
    var vb = prep.info.vb, H = Math.round(W * vb[3] / vb[2]);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    await drawSvgOn(c.getContext('2d'), stripSvg(prep, W, H, 0, H), W, H);
    return c;
  }

  /* ---------------- print method recommendation ---------------- */
  function recommendMethod(totalQty, sides, shirt) {
    var maxInks = 0, fullColor = false, dark = hexLum(normColor(shirt.colorHex) || '#ffffff') < 140, nLoc = 0;
    sides.forEach(function (s) { nLoc++; maxInks = Math.max(maxInks, s.inks.length); if (s.features.hasImage || s.features.hasGradient || s.features.hasOpacity || s.inks.length > 4) fullColor = true; });
    var fleece = /hoodie|crewneck/i.test(shirt.style || '');
    var method, why;
    if (!fullColor && maxInks >= 1 && maxInks <= 4 && totalQty >= 24) {
      method = 'Screen print';
      why = maxInks + ' spot color' + (maxInks > 1 ? 's' : '') + ' at ' + totalQty + ' pieces: screen printing is the lowest cost per shirt and the most durable.' +
        (dark ? ' Dark garment: add a white underbase (one extra screen).' : '') + ' Alternative: DTF.';
    } else if (fullColor) {
      method = dark || fleece ? 'DTF (direct-to-film)' : 'DTG (direct-to-garment)';
      why = 'Full-color art (photo, gradient, logo image or 5+ colors)' + (totalQty ? ' at ' + totalQty + ' pieces' : '') + ': ' +
        (dark || fleece ? 'DTF holds color on dark and fleece blanks without pretreat.' : 'DTG prints it with no screen setup on cotton.') + ' Alternative: ' + (dark || fleece ? 'DTG with white underbase.' : 'DTF.');
    } else {
      method = dark || fleece ? 'DTF (direct-to-film)' : 'DTG (direct-to-garment)';
      why = 'Small run (' + totalQty + ' pc, under 24): no screen setup fees. ' + (dark || fleece ? 'DTF is bright and durable on dark/fleece blanks.' : 'DTG suits light cotton tees.') +
        ' If the run grows to 24+ with ' + (maxInks || 1) + ' color' + (maxInks > 1 ? 's' : '') + ', switch to screen print.';
    }
    return { method: method, why: why };
  }

  /* ---------------- ZIP (store, no compression; PNGs are already compressed) ---------------- */
  async function makeZip(files) {
    var parts = [], central = [], offset = 0, d = new Date();
    var dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (var i = 0; i < files.length; i++) {
      var f = files[i], data = f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : (typeof f.data === 'string' ? u8(f.data) : f.data);
      var name = u8(f.name), crc = crcDone(crc32(data));
      var lh = new Uint8Array(30), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true); lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
      parts.push(lh, name, data);
      var ch = new Uint8Array(46), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      central.push(ch, name);
      offset += 30 + name.length + data.length;
    }
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end]), { type: 'application/zip' });
  }

  /* ---------------- tiny PDF writer (Helvetica + JPEG images, US Letter) ---------------- */
  var WINANSI = { '\u2014': 151, '\u2013': 150, '\u2022': 149, '\u00B7': 183, '\u2018': 145, '\u2019': 146, '\u201C': 147, '\u201D': 148, '\u2026': 133, '\u00D7': 215, '\u00B0': 176, '\u2122': 153, '\u20AC': 128 };
  function pdfStr(s) {
    var out = '';
    Array.from(String(s)).forEach(function (ch) {
      var c = ch.charCodeAt(0);
      if (WINANSI[ch] !== undefined) c = WINANSI[ch]; else if (ch.length > 1 || c > 255) c = 63; // '?'
      if (c === 40 || c === 41 || c === 92) out += '\\' + ch;
      else if (c < 32 || c > 126) out += '\\' + ('00' + c.toString(8)).slice(-3);
      else out += ch;
    });
    return '(' + out + ')';
  }
  var measureCtx = null;
  function textW(s, size, bold) {
    if (!measureCtx) { measureCtx = document.createElement('canvas').getContext('2d'); }
    measureCtx.font = (bold ? 'bold ' : '') + '100px Helvetica, Arial, "Liberation Sans", sans-serif';
    return measureCtx.measureText(String(s)).width * size / 100;
  }
  function wrap(s, size, maxW, bold) {
    var lines = [];
    String(s || '').split(/\n/).forEach(function (para) {
      var words = para.split(/\s+/), cur = '';
      words.forEach(function (w) {
        var t = cur ? cur + ' ' + w : w;
        if (textW(t, size, bold) <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
      });
      lines.push(cur);
    });
    return lines;
  }

  function PDFPage() { this.ops = []; this.images = []; }
  PDFPage.prototype.text = function (x, y, s, size, bold, rgb) {
    this.ops.push((rgb ? rgb.map(function (v) { return v.toFixed(3); }).join(' ') + ' rg ' : '0 0 0 rg ') + 'BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + x.toFixed(2) + ' ' + (792 - y).toFixed(2) + ' Td ' + pdfStr(s) + ' Tj ET');
  };
  PDFPage.prototype.rect = function (x, y, w, h, fill, stroke, lw) {
    var o = 'q ';
    if (fill) o += fill.map(function (v) { return v.toFixed(3); }).join(' ') + ' rg ';
    if (stroke) o += stroke.map(function (v) { return v.toFixed(3); }).join(' ') + ' RG ' + (lw || 0.6) + ' w ';
    o += x.toFixed(2) + ' ' + (792 - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re ' + (fill && stroke ? 'B' : fill ? 'f' : 'S') + ' Q';
    this.ops.push(o);
  };
  PDFPage.prototype.line = function (x1, y1, x2, y2, rgb, lw) {
    this.ops.push('q ' + (rgb || [0, 0, 0]).join(' ') + ' RG ' + (lw || 0.6) + ' w ' + x1 + ' ' + (792 - y1) + ' m ' + x2 + ' ' + (792 - y2) + ' l S Q');
  };
  PDFPage.prototype.image = function (jpegBytes, pxW, pxH, x, y, w, h) {
    var name = 'Im' + (this.images.length + 1);
    this.images.push({ name: name, bytes: jpegBytes, w: pxW, h: pxH });
    this.ops.push('q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + x.toFixed(2) + ' ' + (792 - y - h).toFixed(2) + ' cm /' + name + ' Do Q');
  };
  PDFPage.prototype.build = function () {
    var objs = [], self = this;
    // 1 catalog, 2 pages, 3 page, 4 F1, 5 F2, 6 content, 7.. images
    var imgObjStart = 7;
    var xobj = this.images.map(function (im, i) { return '/' + im.name + ' ' + (imgObjStart + i) + ' 0 R'; }).join(' ');
    objs[1] = u8('<< /Type /Catalog /Pages 2 0 R >>');
    objs[2] = u8('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    objs[3] = u8('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /XObject << ' + xobj + ' >> >> /Contents 6 0 R >>');
    objs[4] = u8('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    objs[5] = u8('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    var content = u8(this.ops.join('\n'));
    objs[6] = [u8('<< /Length ' + content.length + ' >>\nstream\n'), content, u8('\nendstream')];
    this.images.forEach(function (im, i) {
      objs[imgObjStart + i] = [u8('<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n'), im.bytes, u8('\nendstream')];
    });
    var parts = [u8('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')], off = parts[0].length, xref = [];
    for (var n = 1; n < objs.length; n++) {
      xref[n] = off;
      var body = Array.isArray(objs[n]) ? objs[n] : [objs[n]];
      var seg = [u8(n + ' 0 obj\n')].concat(body, [u8('\nendobj\n')]);
      seg.forEach(function (s) { parts.push(s); off += s.length; });
    }
    var x = 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for (n = 1; n < objs.length; n++) x += ('0000000000' + xref[n]).slice(-10) + ' 00000 n \n';
    x += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R /Info << /Producer (Inform print export) >> >>\nstartxref\n' + off + '\n%%EOF\n';
    parts.push(u8(x));
    return new Blob(parts, { type: 'application/pdf' });
  };

  async function canvasJpeg(canvas) {
    var c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    var x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0);
    var blob = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.9); });
    return { bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
  }

  async function buildWorkOrder(o) {
    var pg = new PDFPage(), ink = [0.055, 0.06, 0.1], mute = [0.38, 0.4, 0.45], cobalt = [0.17, 0.25, 0.85], line = [0.8, 0.8, 0.84];
    var L = 40, R = 572, y = 44;
    // header
    pg.rect(0, 0, 612, 6, cobalt);
    pg.text(L, y + 14, (o.brand || 'Inform').toUpperCase(), 22, true, ink);
    pg.text(L + textW((o.brand || 'Inform').toUpperCase(), 22, true) + 10, y + 14, 'PRODUCTION WORK ORDER / TECH SHEET', 10, true, mute);
    var right = 'Order ' + o.ref;
    pg.text(R - textW(right, 10, true), y + 2, right, 10, true, ink);
    var dl = 'Ordered ' + o.date + (o.needBy ? '   Need by ' + o.needBy : '');
    pg.text(R - textW(dl, 9, false), y + 15, dl, 9, false, o.needBy ? [0.7, 0.1, 0.2] : mute);
    y += 26; pg.line(L, y, R, y, line, 0.8); y += 18;

    var colW = 330, rx = 392, rw = R - rx;
    function label(t, yy, xx) { pg.text(xx || L, yy, t.toUpperCase(), 7.5, true, mute); }
    // customer + garment
    label('Customer', y); y += 13;
    pg.text(L, y, o.customer.name || '-', 11, true, ink); y += 13;
    if (o.customer.phone) { pg.text(L, y, o.customer.phone, 9.5, false, ink); y += 13; }
    y += 6; label('Garment', y); y += 13;
    pg.text(L, y, o.shirt.style + (o.shirt.blank ? '  (' + o.shirt.blank + ')' : ''), 10.5, true, ink); y += 14;
    pg.rect(L, y - 9, 11, 11, hexRgb01(o.shirt.hex), [0.5, 0.5, 0.55], 0.6);
    pg.text(L + 17, y, o.shirt.colorName + '  ' + o.shirt.hex.toUpperCase(), 10, false, ink); y += 20;

    // sizes table
    label('Size breakdown', y); y += 8;
    var sizes = o.sizeRows, cw = Math.min(46, colW / (sizes.length + 1)), th = 17;
    sizes.concat([['TOTAL', o.total]]).forEach(function (s, i) {
      var x = L + i * cw, isT = i === sizes.length;
      pg.rect(x, y, cw, th, isT ? [0.93, 0.94, 0.99] : [0.96, 0.96, 0.97], line);
      pg.rect(x, y + th, cw, th, null, line);
      pg.text(x + (cw - textW(s[0], 8, true)) / 2, y + 12, s[0], 8, true, mute);
      var q = String(s[1]); pg.text(x + (cw - textW(q, 10.5, true)) / 2, y + th + 12.5, q, 10.5, true, isT ? cobalt : ink);
    });
    y += th * 2 + 18;

    // print locations
    label('Print locations', y); y += 13;
    o.sides.forEach(function (s) {
      pg.text(L, y, s.sideLabel + ': ' + s.placementLabel, 10, true, ink); y += 12;
      pg.text(L + 10, y, 'Print area ' + fmtIn(s.wIn) + ' x ' + fmtIn(s.hIn) + ' in (' + s.px + ' @ 300 DPI)', 8.5, false, ink); y += 11;
      wrap('Placement: ' + s.placementText, 8.5, colW - 10).forEach(function (ln) { pg.text(L + 10, y, ln, 8.5, false, ink); y += 11; });
      if (s.art) { wrap('Artwork: ' + fmtIn(s.art.w) + ' x ' + fmtIn(s.art.h) + ' in, starting ' + fmtIn(s.art.y) + ' in below top of print area' + (s.collarIn !== null ? ' (~' + fmtIn(s.collarIn + s.art.y) + ' in below collar)' : ''), 8.5, colW - 10).forEach(function (ln) { pg.text(L + 10, y, ln, 8.5, false, ink); y += 11; }); }
      pg.text(L + 10, y, 'File: ' + s.file, 8.5, false, mute); y += 12;
      // inks
      var x = L + 10;
      pg.text(x, y, 'Inks:', 8.5, true, ink); x += 26;
      if (!s.inks.length) { pg.text(x, y, s.features.hasImage ? 'full color (logo image)' : 'none', 8.5, false, mute); }
      s.inks.forEach(function (h) {
        if (x > L + colW - 60) { y += 13; x = L + 36; }
        pg.rect(x, y - 8, 10, 10, hexRgb01(h), [0.5, 0.5, 0.55], 0.5); pg.text(x + 13, y, h.toUpperCase(), 8, false, ink); x += 60;
      });
      if (s.inks.length && s.features.hasImage) { y += 12; pg.text(L + 36, y, '+ full-color logo image', 8, false, mute); }
      y += 18;
    });

    // mockups (right column)
    var my = 106;
    for (var i = 0; i < o.mockups.length; i++) {
      var m = o.mockups[i], h = rw * m.h / m.w;
      if (h > 250) h = 250;
      var w = h * m.w / m.h;
      pg.text(rx, my, (m.label + ' mockup').toUpperCase(), 7.5, true, mute);
      pg.rect(rx, my + 5, rw, h + 8, [0.97, 0.97, 0.98], line);
      pg.image(m.bytes, m.w, m.h, rx + (rw - w) / 2, my + 9, w, h);
      my += h + 30;
    }
    y = Math.max(y, my) + 4;

    // method
    pg.line(L, y, R, y, line, 0.8); y += 16;
    label('Recommended print method', y); y += 13;
    pg.text(L, y, o.method.method, 11, true, cobalt); y += 13;
    wrap(o.method.why, 9, R - L).forEach(function (ln) { pg.text(L, y, ln, 9, false, ink); y += 11.5; });
    y += 8;
    if (o.customer.notes) {
      label('Notes', y); y += 12;
      var nl = wrap(o.customer.notes, 9, R - L), maxL = Math.max(1, Math.floor((730 - y) / 11.5));
      if (nl.length > maxL) { nl = nl.slice(0, maxL); nl[maxL - 1] += ' ...'; }
      nl.forEach(function (ln) { pg.text(L, y, ln, 9, false, ink); y += 11.5; });
    }
    // footer: file specs
    pg.line(L, 742, R, 742, line, 0.6);
    pg.text(L, 754, 'Files: PNG = production file, 300 DPI, sRGB, transparent background, exact print-area size. SVG = vector, fonts embedded (outline text for screens).', 7, false, mute);
    pg.text(L, 764, 'order.csv = size/qty lines. Shirt-colored areas in the art are knockouts (no ink). Please confirm ink matches (PMS) and placement before printing.', 7, false, mute);
    return pg.build();
  }

  function csvCell(v) { v = String(v === undefined || v === null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 60000);
  }

  /* Public: build ZIP of production files + work order; downloads it unless opts.download === false. */
  async function exportPackage(order, opts) {
    opts = opts || {};
    if (!order || !order.sides) throw new Error('exportPackage: order.sides is required');
    var brand = order.brand || 'Inform', date = today(), cust = order.customer || {}, shirt = order.shirt || {};
    var shirtHex = normColor(shirt.colorHex) || '#ffffff';
    var fonts = order.fonts && order.fonts.length ? order.fonts : null;
    var sizesIn = order.sizes || {}, keys = Object.keys(sizesIn).sort(function (a, b) { var ia = SIZE_ORDER.indexOf(a), ib = SIZE_ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    var sizeRows = keys.map(function (k) { return [k, Math.max(0, parseInt(sizesIn[k], 10) || 0)]; });
    var total = sizeRows.reduce(function (a, r) { return a + r[1]; }, 0);
    var files = [], sides = [], mockups = [];
    var progress = typeof opts.onProgress === 'function' ? opts.onProgress : function () { };

    var sideNames = ['front', 'back'].filter(function (s) { return order.sides[s] && (order.sides[s].artSvg || '').trim(); });
    if (!sideNames.length) throw new Error('exportPackage: no artwork on any side');
    for (var i = 0; i < sideNames.length; i++) {
      var sn = sideNames[i], sd = order.sides[sn];
      var plc = sd.placement && PLACEMENTS[sd.placement] ? sd.placement : 'full-front';
      var P = PLACEMENTS[plc], wIn = +sd.printWidthIn || P.w, hIn = +sd.printHeightIn || P.h;
      var W = Math.round(wIn * 300), H = Math.round(hIn * 300);
      progress('Rendering ' + sn + ' print file (' + W + 'x' + H + ')');
      var r = await renderPNGInfo(sd.artSvg, { widthPx: W, heightPx: H, dpi: 300, fonts: fonts, shirtHex: shirtHex });
      files.push({ name: sn + '-print.png', data: r.blob });
      progress('Writing ' + sn + ' SVG');
      files.push({ name: sn + '-print.svg', data: await renderSVG(sd.artSvg, { widthIn: wIn, heightIn: hIn, fonts: fonts, shirtHex: shirtHex, title: brand + ' ' + sn + ' print, ' + fmtIn(wIn) + ' x ' + fmtIn(hIn) + ' in' }) });
      progress('Rendering ' + sn + ' mockup');
      var mc = await renderMockupCanvas(sd.mockupSvg || simpleMockup(sd.artSvg, shirtHex, sn, plc), fonts, 900);
      files.push({ name: sn + '-mockup.png', data: await new Promise(function (res) { mc.toBlob(res, 'image/png'); }) });
      var jp = await canvasJpeg(mc);
      mockups.push({ label: sn, bytes: jp.bytes, w: jp.w, h: jp.h });
      var placementText = sd.placementNote || P[sn === 'back' ? 'back' : 'front'];
      var collarM = placementText.match(/([\d.]+) in below collar/);
      sides.push({
        side: sn, sideLabel: sn === 'back' ? 'Back' : 'Front', placement: plc, placementLabel: sn === 'back' ? P.backLabel : P.label, placementText: placementText,
        wIn: wIn, hIn: hIn, px: W + ' x ' + H + ' px', file: sn + '-print.png', art: r.artBoundsIn, collarIn: collarM ? parseFloat(collarM[1]) : null,
        inks: inkColors(sd.artSvg, shirtHex), features: artFeatures(sd.artSvg)
      });
    }

    var method = recommendMethod(total, sides, { colorHex: shirtHex, style: shirt.style });
    var now = new Date(), ref = 'INF-' + date.replace(/-/g, '') + '-' + pad2(now.getHours()) + pad2(now.getMinutes());
    progress('Building work order PDF');
    var pdf = await buildWorkOrder({
      brand: brand, ref: ref, date: date, needBy: order.needBy || '', customer: { name: cust.name || '', phone: cust.phone || '', notes: cust.notes || '' },
      shirt: { style: shirt.style || 'T-shirt', colorName: shirt.colorName || 'Custom', hex: shirtHex, blank: shirt.blank || '' },
      sizeRows: sizeRows, total: total, sides: sides, mockups: mockups, method: method
    });
    files.push({ name: 'work-order.pdf', data: pdf });

    var placementCsv = sides.map(function (s) { return s.side + ': ' + s.placementLabel + ' ' + fmtIn(s.wIn) + 'x' + fmtIn(s.hIn) + ' in, ' + s.placementText; }).join(' | ');
    var front = sides.filter(function (s) { return s.side === 'front'; })[0], back = sides.filter(function (s) { return s.side === 'back'; })[0];
    var rows = [['style', 'color', 'size', 'qty', 'front_file', 'back_file', 'placement']];
    var csvSizes = sizeRows.filter(function (r) { return r[1] > 0; }); if (!csvSizes.length) csvSizes = sizeRows;
    csvSizes.forEach(function (r) { rows.push([shirt.style || 'T-shirt', (shirt.colorName || 'Custom') + ' (' + shirtHex + ')', r[0], r[1], front ? front.file : '', back ? back.file : '', placementCsv]); });
    files.push({ name: 'order.csv', data: rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n' });

    progress('Zipping');
    var blob = await makeZip(files);
    var filename = brand.replace(/[^A-Za-z0-9]+/g, '') + '-order-' + slug(cust.name) + '-' + date + '.zip';
    if (opts.download !== false) triggerDownload(blob, filename);
    return { blob: blob, filename: filename, files: files.map(function (f) { return f.name; }), method: method, sides: sides.map(function (s) { return { side: s.side, inks: s.inks, artBoundsIn: s.art, printSizeIn: [s.wIn, s.hIn] }; }) };
  }

  window.InformPrint = {
    renderPNG: renderPNG,
    renderSVG: renderSVG,
    exportPackage: exportPackage,
    inkColors: inkColors,
    PLACEMENTS: PLACEMENTS
  };
})();
