if (typeof globalThis.browser === 'undefined') globalThis.browser = globalThis.chrome;
// shared helpers: CRC32, store-only ZIP, JPEG->PDF, names, ids
(function (g) {
  const T = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  const enc = new TextEncoder();
  // entries: [{name, data: Uint8Array}] -> Blob (no compression, UTF-8 names)
  function makeZip(entries) {
    const parts = [], central = []; let off = 0;
    for (const e of entries) {
      const nm = enc.encode(e.name), crc = crc32(e.data), sz = e.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true);
      h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, nm, e.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true);
      c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      central.push(c.buffer, nm);
      off += 30 + nm.length + sz;
    }
    let cs = 0; for (let i = 0; i < central.length; i++) cs += central[i].byteLength || central[i].length;
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }
  // pages: [{bytes: Uint8Array(JPEG), w, h}] -> Blob PDF
  function jpegComps(u8) { for (let i = 2; i < u8.length - 9;) { if (u8[i] !== 0xff) { i++; continue; } const m = u8[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return u8[i + 9]; i += 2 + (u8[i + 2] << 8 | u8[i + 3]); } return 3; }
  // lossless page from a PNG file: the PNG's own compressed pixel data (IDAT) goes into the PDF unchanged (Flate + PNG predictor), so no re-encode and no quality loss.
  function pngPage(u8) {
    try {
      const sig = [137, 80, 78, 71, 13, 10, 26, 10]; for (let i = 0; i < 8; i++) if (u8[i] !== sig[i]) return null;
      const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let o = 8, w = 0, h = 0, depth = 0, ct = -1, il = 1; const parts = []; let n = 0;
      while (o + 8 <= u8.length) {
        const len = dv.getUint32(o), ty = String.fromCharCode(u8[o + 4], u8[o + 5], u8[o + 6], u8[o + 7]);
        if (ty === 'IHDR') { w = dv.getUint32(o + 8); h = dv.getUint32(o + 12); depth = u8[o + 16]; ct = u8[o + 17]; il = u8[o + 20]; }
        else if (ty === 'IDAT') { parts.push(u8.subarray(o + 8, o + 8 + len)); n += len; }
        else if (ty === 'IEND') break;
        o += 12 + len;
      }
      if (depth !== 8 || il !== 0 || !(ct === 2 || ct === 0) || !n) return null;
      const bytes = new Uint8Array(n); let k = 0; for (const p of parts) { bytes.set(p, k); k += p.length; }
      return { bytes, w, h, flate: true, colors: ct === 2 ? 3 : 1 };
    } catch (e) { return null; }
  }
  function makePdf(pages) {
    const chunks = []; const offs = []; let len = 0;
    const add = (x) => { const u = typeof x === 'string' ? enc.encode(x) : x; chunks.push(u); len += u.length; };
    add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    const n = pages.length;
    const obj = (id, body) => { offs[id] = len; add(id + ' 0 obj\n' + body + '\nendobj\n'); };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + pages.map((_, i) => (3 + i * 3 + 2) + ' 0 R').join(' ') + '] >>');
    pages.forEach((p, i) => {
      const im = 3 + i * 3, ct = im + 1, pg = im + 2;
      offs[im] = len; add(im + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /' + (p.flate ? (p.colors === 1 ? 'DeviceGray' : 'DeviceRGB') : ({ 1: 'DeviceGray', 3: 'DeviceRGB', 4: 'DeviceCMYK' }[jpegComps(p.bytes)] || 'DeviceRGB')) + ' /BitsPerComponent 8 /Filter /' + (p.flate ? 'FlateDecode' : 'DCTDecode') + (p.flate ? ' /DecodeParms << /Predictor 15 /Colors ' + p.colors + ' /BitsPerComponent 8 /Columns ' + p.w + ' >>' : '') + ' /Length ' + p.bytes.length + ' >>\nstream\n'); add(p.bytes); add('\nendstream\nendobj\n');
      const pw = 595, ph = Math.round(595 * p.h / p.w);
      const cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
      obj(ct, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>');
    });
    const total = 3 + n * 3, xo = len;
    let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    add(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xo + '\n%%EOF');
    return new Blob(chunks, { type: 'application/pdf' });
  }
  function safe(s) { return String(s || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file'; }
  function parseLink(u) {
    try {
      const x = new URL(u); const p = x.pathname;
      let m;
      if ((m = p.match(/\/folders\/([\w-]{10,})/))) return { kind: 'folder', id: m[1] };
      if ((m = p.match(/\/(document|presentation|spreadsheets)\/d\/([\w-]{10,})/))) return { kind: 'doc', sub: m[1], id: m[2] };
      if ((m = p.match(/\/file\/d\/([\w-]{10,})/))) return { kind: 'file', id: m[1] };
      const id = x.searchParams.get('id'); if (id) return { kind: 'file', id };
    } catch (e) {}
    return null;
  }
  function human(b) { if (!b) return '?'; const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return b.toFixed(i ? 1 : 0) + ' ' + u[i]; }
  g.DX = { pngPage, crc32, makeZip, makePdf, safe, parseLink, human };
})(typeof self !== 'undefined' ? self : window);
