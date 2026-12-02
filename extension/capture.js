// Runs inside Drive viewer pages. Collects what the viewer itself shows.
(function () {
  if (window.__driveExt) return; window.__driveExt = true;
  const link = DX.parseLink(location.href) || {};
  const pages = new Map(); // key -> {bytes,w,h,order}
  let total = 0, busy = false, lastNote = '', expected = 0;
  const want = () => expected || total;
  browser.storage.local.get('exp_' + link.id).then((r) => { expected = +(r && r['exp_' + link.id]) || 0; }, () => {});
  const seenSrc = new Set();

  function fileName() { return (document.title || '').replace(/\s*-\s*Google (Drive|Docs|Slides|Sheets).*$/i, '').trim() || 'file'; }
  function fileKind() {
    const n = fileName().toLowerCase();
    if (link.kind === 'doc') return link.sub === 'spreadsheets' ? 'sheet' : link.sub === 'presentation' ? 'slides' : 'doc';
    if (document.querySelector('video') || /\.(mp4|mov|mkv|webm|avi|m4v|mp3|m4a|wav|ogg|flac|aac)$/.test(n)) return 'video';
    if (/\.(png|jpe?g|gif|webp|bmp|heic)$/.test(n)) return 'image';
    if (/\.(zip|rar|7z|tar|gz|exe|apk|dmg|iso)$/.test(n)) return 'binary';
    if (/\.(txt|csv|json|md|xml|html?|py|js|ts|c|cpp|h|java|cs|php|sql|log|tex|r|m)$/.test(n)) return 'text';
    if (/\.(docx?|pptx?|xlsx?|odt|ods|odp|rtf)$/.test(n)) return 'office';
    return 'pdf';
  }
  function textFallback() {
    try {
      if (link.sub === 'spreadsheets') {
        const t = document.querySelector('table'); if (t) return { ext: 'csv', text: [...t.rows].map((r) => [...r.cells].map((c) => '"' + c.innerText.replace(/"/g, '""') + '"').join(',')).join('\n') };
      }
      const el = document.querySelector('.kix-appview-editor') || document.querySelector('[role=main]') || document.body;
      const t = (el.innerText || '').trim(); return t.length > 40 ? { ext: 'txt', text: t } : null;
    } catch (e) { return null; }
  }
  function scroller() {
    let best = null, bh = 0;
    document.querySelectorAll('div').forEach((d) => { const h = d.scrollHeight - d.clientHeight; if (h > 200 && d.clientHeight > 200 && h > bh) { bh = h; best = d; } });
    return best || document.scrollingElement;
  }
  const AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹';
  function nd(t) { return String(t || '').replace(/[٠-٩]/g, (c) => AR.indexOf(c)).replace(/[۰-۹]/g, (c) => FA.indexOf(c)); }
  function ofLabel(t) { const m = nd(t).match(/(\d+)\D+(\d+)/); return m ? [+m[1], +m[2]] : null; }
  function template() {
    const e = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => /\/viewer\/img\?/.test(n) && /[?&]page=\d+/.test(n));
    return e.length ? e[e.length - 1] : null;
  }
  function findTotal() {
    let best = 0;
    document.querySelectorAll('[aria-label]').forEach((e) => { const o = ofLabel(e.getAttribute('aria-label')); if (o && o[1] >= o[0] && o[1] > best && o[1] < 5000) best = o[1]; });
    if (best) { total = best; return; }
    findTotalText();
  }
  function findTotalText() {
    let best = 0; const els = document.querySelectorAll('span,div');
    for (const e of els) {
      if (e.children.length > 3) continue;
      const t = e.textContent; if (!t || t.length > 14) continue;
      const m = t.match(/^\s*(\d{1,4})\s*\/\s*(\d{1,4})\s*$/);
      if (m && +m[2] >= 1 && +m[1] <= +m[2] && +m[2] > best) best = +m[2];
    }
    if (best) total = best;
  }
  // returns best available JPEG bytes for an element: original JPEG bytes when possible, else canvas at q=0.98
  async function grab(el) {
    const w = el.naturalWidth || el.width, h = el.naturalHeight || el.height;
    if (el.tagName === 'IMG' && el.src) {
      const urls = [];
      const big = el.src.replace(/&webp=\w+/g, '').replace(/([?&])w=\d+/, '$1w=3200').replace(/=w\d+(-h\d+)?/, '=w3200').replace(/=s\d+/, '=s3200');
      if (big !== el.src && !el.src.startsWith('blob:')) urls.push(big);
      urls.push(el.src);
      let best = null;
      for (const u of urls) {
        try {
          const r = await fetch(u, { credentials: 'include' }); if (!r.ok) continue;
          const blob = await r.blob(); if (!/^image\//.test(blob.type)) continue;
          const bmp = await createImageBitmap(blob);
          if (best && bmp.width * bmp.height <= best.w * best.h) continue;
          if (blob.type === 'image/jpeg') best = { bytes: new Uint8Array(await blob.arrayBuffer()), w: bmp.width, h: bmp.height };
          else { const pp = DX.pngPage(new Uint8Array(await blob.arrayBuffer())); if (pp) { best = pp; best.orig = blob; } else { const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0); const jb = await new Promise((rr) => cv.toBlob(rr, 'image/jpeg', 0.98)); best = { bytes: new Uint8Array(await jb.arrayBuffer()), w: bmp.width, h: bmp.height }; } }
        } catch (e) {}
      }
      if (best) return best;
    }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h);
    cx.drawImage(el, 0, 0);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.98));
    return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
  }
  async function scan() {
    if (busy) return; busy = true;
    try {
      findTotal();
      const sc = scroller(); const base = !sc || sc === document.scrollingElement ? -(window.scrollY || 0) : sc.getBoundingClientRect().top - (sc.scrollTop || 0);
      const els = [...document.querySelectorAll('img,canvas')];
      for (const el of els) {
        const w = el.naturalWidth || el.width, h = el.naturalHeight || el.height;
        const minS = fileKind() === 'image' ? 120 : 500; if (w < minS || h < minS) continue;
        if (el.tagName === 'IMG') {
          const s = el.src || ''; if (!(s.startsWith('blob:') || /viewerng|googleusercontent|docs\.google/.test(s))) continue;
          if (!el.complete) continue;
        }
        const r = el.getBoundingClientRect(); const y = Math.round(r.top - base);
        const ol = el.tagName === 'IMG' ? ofLabel(el.getAttribute('aria-label') || el.alt) : null; const pm = ol ? [0, ol[0]] : el.tagName === 'IMG' && (m0 => m0 ? [0, +m0[1] + 1] : null)(el.src.match(/[?&]page=(\d+)/));
        const key = pm ? 'p' + String(pm[1]).padStart(4, '0') : 'y' + String(Math.max(0, y)).padStart(7, '0');
        const id = (el.src || 'canvas') + '|' + w + 'x' + h + '|' + key;
        if (seenSrc.has(id)) continue;           // same image already handled
        seenSrc.add(id);
        try {
          const old = pages.get(key);
          if (old && old.w * old.h >= w * h * 0.95 && el.tagName !== 'IMG') continue;
          const j = await grab(el);
          j.y = y; j.dh = r.height;
          if (!old || j.w * j.h > old.w * old.h * 1.05) pages.set(key, j);  // keep the sharpest copy of each page
        } catch (e) {}
      }
    } finally { busy = false; }
  }
  // distinct pages in reading order + missing page numbers (best effort)
  function layout() {
    let keys = [...pages.keys()].sort();
    { const pk = keys.filter((k) => k[0] === 'p'); if (pk.length && want() && pk.length >= want()) keys = pk; } /* fetched numbered pages win over scroll-seen low-res ones */
    let list = keys.map((k) => ({ k, p: pages.get(k) }));
    const numbered = list.length && list.every((x) => x.k[0] === 'p');
    if (numbered) {
      const have = new Set(list.map((x) => +x.k.slice(1)));
      const miss = []; for (let i = 1; i <= want(); i++) if (!have.has(i)) miss.push(i);
      return { list: list.map((x) => x.p), missing: want() ? miss : [], count: list.length };
    }
    // y-keyed: merge entries closer than 40% of a page height (same page seen twice)
    const out = []; for (const x of list) { const prev = out[out.length - 1]; if (prev && x.p.y - prev.y < 0.4 * (prev.dh || prev.h)) { if (x.p.w * x.p.h > prev.w * prev.h) out[out.length - 1] = x.p; continue; } out.push(x.p); }
    const ys = out.map((p) => p.y); const diffs = ys.slice(1).map((v, i) => v - ys[i]).sort((a, b) => a - b);
    const pitch = diffs.length ? diffs[Math.floor(diffs.length / 2)] : 0; const miss = [];
    if (pitch > 50) {
      let n = 1 + Math.max(0, Math.round(ys[0] / pitch)); for (let i = 1; i < n; i++) miss.push(i);
      for (let i = 1; i < ys.length; i++) { const gap = Math.round((ys[i] - ys[i - 1]) / pitch) - 1; for (let g = 0; g < gap; g++) miss.push(n + 1 + g); n += gap + 1; }
      for (let i = n + 1; want() && i <= want(); i++) miss.push(i);
    } else if (want() && out.length < want()) { for (let i = out.length + 1; i <= want(); i++) miss.push(i); }
    return { list: out, missing: want() ? miss.filter((v) => v <= want()) : [], count: out.length };
  }
  setInterval(scan, 800);
  window.addEventListener('scroll', scan, true);

  let fetching = null, maxW = 3200, force = false, probeNote = '';
  async function fetchAll() {
    findTotal(); const t = template();
    if (!t || !want()) return { ok: false, note: !t ? 'مفيش لينك صور للصفحات لسه' : 'عدد الصفحات غير معروف' };
    const T = want(); fetching = { done: 0, total: T };
    const sizes = [maxW, 3200, 2400, 1600, 800].filter((v, i, a) => v <= maxW && a.indexOf(v) === i);
    let bad = [];
    async function one(p) {
      for (const w of sizes) {
        try {
          const u = t.replace(/([?&])page=\d+/, '$1page=' + (p - 1)).replace(/([?&])w=\d+/, '$1w=' + w).replace(/&webp=\w+/g, ''); /* no webp param = Drive sends lossless PNG */
          const r = await fetch(u, { credentials: 'include' }); if (!r.ok) continue;
          const blob = await r.blob(); if (!/^image\//.test(blob.type)) continue;
          const bmp = await createImageBitmap(blob); let pg;
          if (blob.type === 'image/jpeg') pg = { bytes: new Uint8Array(await blob.arrayBuffer()), w: bmp.width, h: bmp.height };
          else { pg = DX.pngPage(new Uint8Array(await blob.arrayBuffer())); if (pg) pg.orig = blob; else { const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0); pg = { bytes: new Uint8Array(await (await new Promise((rr) => cv.toBlob(rr, 'image/jpeg', 0.98))).arrayBuffer()), w: bmp.width, h: bmp.height }; } }
          bmp.close && bmp.close();
          const key = 'p' + String(p).padStart(4, '0'); const old = pages.get(key); /* p is 1-based; Drive's page= is 0-based */
          if (!old || pg.w * pg.h > old.w * old.h) pages.set(key, pg);
          return;
        } catch (e) { document.documentElement.dataset.dxerr = String(e && e.stack || e).slice(0, 300); }
      }
      bad.push(p);
    }
    // pull every missing page; if some failed or are still missing, pull just those again (up to 3 rounds)
    for (let round = 0; round < 3; round++) {
      const todo = []; for (let p = 1; p <= T; p++) { const o = pages.get('p' + String(p).padStart(4, '0')); if (!o || (round === 0 && (force || o.w < 3000))) todo.push(p); }
      if (!todo.length) break;
      bad = []; let k = 0; fetching = { done: 0, total: todo.length, round: round + 1 };
      await Promise.all([0, 1, 2].map(async () => { while (k < todo.length) { const p = todo[k++]; await one(p); fetching.done++; } }));
      if (!bad.length) break;
      await new Promise((r) => setTimeout(r, 800));
    }
    fetching = null; const L = layout();
    return { ok: true, got: L.count, total: T, missing: L.missing, failed: bad };
  }
  // look for higher quality: ask the viewer for page 1 from the biggest width downward, stop at the first size it answers with an image
  async function probeHigher() {
    const t = template(); if (!t) return { ok: false, note: 'مفيش لينك صور للصفحات لسه' };
    const ladder = [8000, 6000, 4800, 4000, 3600, 3200, 2400, 1600]; let best = 0, bestPx = 0; const tried = [];
    for (const w of ladder) {
      try {
        const u = t.replace(/([?&])page=\d+/, '$1page=0').replace(/([?&])w=\d+/, '$1w=' + w).replace(/&webp=\w+/g, '');
        const r = await fetch(u, { credentials: 'include' }); tried.push(w + ':' + r.status);
        if (!r.ok) continue; const blob = await r.blob(); if (!/^image\//.test(blob.type)) continue;
        const bmp = await createImageBitmap(blob); bestPx = Math.max(bmp.width, bmp.height); bmp.close && bmp.close(); best = w; break;
      } catch (e) { tried.push(w + ':err'); }
    }
    document.documentElement.dataset.dxprobe = tried.join(',');
    if (!best) { probeNote = 'مقدرتش أجرب'; return { ok: false, note: probeNote, tried }; }
    if (best > 3200) { maxW = best; force = true; await fetchAll(); force = false; probeNote = 'اتسحب بأعلى جودة متاحة: ' + bestPx + ' بكسل'; }
    else probeNote = 'أعلى جودة متاحة للملف ده هي ' + bestPx + ' بكسل' + (best === 3200 ? '، وده اللي بتسحبه الإضافة بالفعل' : '');
    return { ok: true, best, px: bestPx, note: probeNote, tried };
  }
  async function scanWait() { while (busy) await new Promise((r) => setTimeout(r, 100)); await scan(); }
  async function autoScroll(onStep) {
    const sc = scroller(); if (!sc) return;
    sc.scrollTop = 0; await new Promise((r) => setTimeout(r, 600));
    let last = -1, same = 0;
    while (same < 4) {
      sc.scrollTop += Math.max(300, sc.clientHeight * 0.7);
      await new Promise((r) => setTimeout(r, 650)); await scanWait();
      if (sc.scrollTop === last) same++; else same = 0; last = sc.scrollTop;
      if (want()) { const L = layout(); if (L.count >= want() && !L.missing.length) break; }
    }
    for (let k = 0; k < 3; k++) { await new Promise((r) => setTimeout(r, 700)); await scanWait(); }
  }
  function videoUrls() {
    const e = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => /videoplayback/.test(n));
    const out = {};
    for (const n of e) {
      try { const u = new URL(n); u.searchParams.delete('range'); u.searchParams.delete('rn'); u.searchParams.delete('rbuf'); const mime = u.searchParams.get('mime') || 'video/mp4'; out[mime.startsWith('audio') ? 'audio' : 'video'] = u.toString(); const itag = u.searchParams.get('itag'); if (itag === '18') out.combined = u.toString(); } catch (x) {}
    }
    return out;
  }
  // ---- saving. Desktop: downloads API (real subfolders). Phones: many browsers have no downloads API, or block downloads that do not start from a tap,
  // so we always also give a real tap-to-save tray on the page (link + share + open).
  const IS_FF = /Firefox/.test(navigator.userAgent), IS_PHONE = /Android|iPhone|iPad/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mobile/i.test(navigator.userAgent);
  let savePending = null, lastManual = false;
  function sleepMs(ms) { return new Promise((r) => setTimeout(r, ms)); }
  function showTray(blob, flat) {
    const old = document.getElementById('__driveExtTray'); if (old) old.remove();
    const url = URL.createObjectURL(blob);
    const t = document.createElement('div'); t.id = '__driveExtTray'; t.setAttribute('dir', 'rtl');
    t.setAttribute('style', 'all:initial;position:fixed;z-index:2147483647;top:0;left:0;right:0;background:#12141a;color:#e8eaf0;font:15px sans-serif;padding:10px 12px;border-bottom:3px solid #16a34a;box-shadow:0 2px 12px rgba(0,0,0,.5);display:block;box-sizing:border-box');
    const mk = (tag, txt, st) => { const e = document.createElement(tag); e.textContent = txt; e.setAttribute('style', 'all:initial;display:inline-block;font:700 16px sans-serif;padding:11px 16px;margin:4px 3px;border-radius:8px;cursor:pointer;color:#fff;text-decoration:none;' + st); return e; };
    const msg = document.createElement('div'); msg.setAttribute('style', 'all:initial;display:block;font:700 15px sans-serif;color:#e8eaf0;margin-bottom:4px;word-break:break-all'); msg.textContent = 'الملف جاهز: ' + flat + ' (' + DX.human(blob.size) + ')';
    const a = mk('a', 'حفظ الملف', 'background:#16a34a'); a.href = url; a.download = flat;
    t.append(msg, a);
    try { const f = new File([blob], flat, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [f] })) { const sh = mk('button', 'مشاركة / حفظ في ملفات', 'background:#2f6fed'); sh.onclick = () => navigator.share({ files: [f], title: flat }).catch(() => {}); t.append(sh); } } catch (e) {}
    const op = mk('a', 'فتح', 'background:#2b3040'); op.href = url; op.target = '_blank'; op.rel = 'noopener'; t.append(op);
    const x = mk('button', '✕', 'background:#2b3040'); x.onclick = () => t.remove(); t.append(x);
    document.documentElement.appendChild(t);
  }
  async function saveNow(blob, name, subject) {
    const flat = (subject ? DX.safe(subject) + ' - ' : '') + name;
    let ok = false;
    try {
      if (IS_FF) { const r = await browser.runtime.sendMessage({ type: 'saveblob', blob, filename: name, subject }); ok = !!(r && r.ok); }
      else { const url = URL.createObjectURL(blob); const r = await browser.runtime.sendMessage({ type: 'save', url, filename: name, subject }); ok = !!(r && r.ok); }
    } catch (e) { ok = false; }
    if (ok && !IS_PHONE) return;
    if (!ok && !IS_PHONE) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = flat; document.body.appendChild(a); a.click(); a.remove(); }
    lastManual = true; showTray(blob, flat);
  }
  function save(blob, name, subject) {
    savePending = saveNow(blob, name, subject);
    browser.runtime.sendMessage({ type: 'markDone', id: link.id, name });
  }
  function ordered() { return layout().list; }
  function status() {
    findTotal();
    const kind = fileKind();
    const L = kind === 'video' ? { count: 0, missing: [], list: [] } : layout();
    const got = L.count;
    const maxW = L.list.reduce((m, p) => Math.max(m, p.w), 0);
    const v = kind === 'video' ? videoUrls() : null;
    const tx = got || !['doc', 'sheet', 'slides', 'text'].includes(kind) ? null : textFallback();
    const mode = kind === 'video' ? (v && (v.combined || v.video || v.audio) ? 'stream' : 'none') : kind === 'binary' ? 'none' : got ? 'pixels' : tx ? 'text' : 'none';
    const preview = ['doc', 'sheet', 'slides', 'office'].includes(kind);
    const complete = kind === 'pdf' || kind === 'office' ? (want() > 0 && got >= want() && L.missing.length === 0 && (!expected || got === expected)) : kind === 'image' ? got > 0 : null;
    return { quality: probeNote, id: link.id, kind, name: fileName(), total, expected, got, complete, mode, preview, video: mode === 'stream', missing: L.missing, maxW, fetching, canFetch: !!template() && !!want(), note: lastNote };
  }
  async function build0(subject) {
    const s = status(); const nm = DX.safe(s.name);
    if (s.kind === 'video') {
      const v = videoUrls(); const u = v.combined || v.video || v.audio;
      if (!u) { lastNote = 'شغّل الفيديو ثواني وبعدين جرب تاني'; return { ok: false, note: lastNote }; }
      const r = await fetch(u, { credentials: 'include' }); if (!r.ok) return { ok: false, note: 'فشل سحب الفيديو ' + r.status };
      const len = +r.headers.get('content-length') || 0; const b = await r.blob();
      save(b, nm.replace(/\.\w+$/, '') + ((v.combined || v.video) ? '.mp4' : (nm.match(/\.\w+$/) || ['.m4a'])[0]), subject);
      if (!v.combined && v.audio) { const ar = await fetch(v.audio, { credentials: 'include' }); if (ar.ok) save(await ar.blob(), nm.replace(/\.\w+$/, '') + '_audio.m4a', subject); }
      return { ok: true, complete: !len || b.size >= len, size: b.size, note: v.combined || !v.audio ? '' : 'الصوت اتحفظ في ملف لوحده' };
    }
    if (s.kind === 'binary') return { ok: false, note: 'الملف ده Drive مبيعرضوش، ومفيش طريقة نسحبه لو التحميل مقفول' };
    if (['pdf', 'office', 'doc', 'slides'].includes(s.kind) && template()) { const L0 = layout(); if (!want() || L0.missing.length || L0.count < want()) await fetchAll(); }
    await scanWait();
    if (!pages.size) {
      const tx = ['doc', 'sheet', 'slides', 'text'].includes(s.kind) ? textFallback() : null;
      if (tx) { save(new Blob(['\ufeff' + tx.text], { type: tx.ext === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8' }), nm.replace(/\.\w{2,4}$/, '') + '.' + tx.ext, subject); return { ok: true, complete: false, preview: true, note: 'اتحفظ النص بس (من غير الشكل)' }; }
      return { ok: false, note: 'مفيش حاجة اتسحبت لسه، افتح الملف وانزل لتحت' };
    }
    let list = ordered();
    if (s.kind === 'image' && list.length > 1) list = [list.sort((a, b) => b.w * b.h - a.w * a.h)[0]];
    if (s.kind === 'image' && list.length === 1) { const o = list[0].orig; save(o || new Blob([list[0].bytes], { type: 'image/jpeg' }), nm.replace(/\.\w+$/, '') + (o && o.type === 'image/png' ? '.png' : '.jpg'), subject); return { ok: true, complete: true, pages: 1 }; }
    save(DX.makePdf(list), nm.replace(/\.pdf$/i, '') + '.pdf', subject);
    return { ok: true, complete: want() ? (list.length >= want() && !layout().missing.length && (!expected || list.length === expected)) : null, missing: layout().missing, pages: list.length, total: want(), expected, preview: s.preview, note: s.preview ? 'نسخة معروضة (PDF من الصور) مش الملف الأصلي' : '' };
  }
  async function build(subject) {
    lastManual = false; savePending = null;
    const r = await build0(subject);
    if (savePending) await savePending.catch(() => {});
    if (r && r.ok) r.manual = lastManual;
    return r;
  }
  async function setExpected(n) { expected = Math.max(0, Math.floor(+n) || 0); await browser.storage.local.set({ ['exp_' + link.id]: expected }); return status(); }
  browser.runtime.onMessage.addListener((m, s, send) => {
    if (m.type === 'status') { send(status()); return; }
    if (m.type === 'setExpected') { setExpected(m.n).then(send); return true; }
    if (m.type === 'probeHigher') { probeHigher().then((r) => { const st = status(); st.probe = r; send(st); }); return true; }
    if (m.type === 'fetchAll') { fetchAll().then(() => send(status())); return true; }
    if (m.type === 'scrollAll') { autoScroll().then(() => send(status())); return true; }
    if (m.type === 'refetch') { probeNote = ''; maxW = 3200; pages.clear(); seenSrc.clear(); total = 0; autoScroll().then(() => send(status())); return true; }
    if (m.type === 'build') { build(m.subject).then(send, (e) => send({ ok: false, note: 'خطأ: ' + (e && e.message) })); return true; }
  });
  browser.runtime.sendMessage({ type: 'seen', id: link.id, name: fileName(), url: location.href.split('#')[0] });
})();
