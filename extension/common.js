const DIRECT = (id) => 'https://drive.usercontent.google.com/download?id=' + id + '&export=download&confirm=t';
const EXPORT = { document: 'https://docs.google.com/document/d/ID/export?format=pdf', presentation: 'https://docs.google.com/presentation/d/ID/export/pdf', spreadsheets: 'https://docs.google.com/spreadsheets/d/ID/export?format=pdf' };
function cdName(h) {
  if (!h) return ''; let m = h.match(/filename\*=UTF-8''([^;]+)/i); if (m) try { return decodeURIComponent(m[1]); } catch (e) {}
  m = h.match(/filename="?([^";]+)"?/i); return m ? m[1] : '';
}
// returns {ok, name, size, resp?, type}; keep=false aborts the body
async function probe(link, keep) {
  const url = link.kind === 'doc' ? EXPORT[link.sub].replace('ID', link.id) : DIRECT(link.id);
  try {
    const r = await fetch(url, { credentials: 'include' });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || /text\/html/.test(ct)) return { ok: false };
    const o = { ok: true, name: cdName(r.headers.get('content-disposition')), size: +r.headers.get('content-length') || 0, type: ct, url };
    if (keep) o.resp = r; else try { r.body.cancel(); } catch (e) {}
    return o;
  } catch (e) { return { ok: false }; }
}
async function listFolder(id) {
  const r = await fetch('https://drive.google.com/embeddedfolderview?id=' + id + '#list', { credentials: 'include' });
  const d = new DOMParser().parseFromString(await r.text(), 'text/html');
  return [...d.querySelectorAll('.flip-entry')].map((e) => {
    const a = e.querySelector('a'); const href = a ? a.href : '';
    return { id: (e.id || '').replace('entry-', ''), name: (e.querySelector('.flip-entry-title') || {}).textContent || '', folder: /\/folders\//.test(href) };
  }).filter((x) => x.id);
}
const SUBJECTS = ['Math 2', 'Physics 2', 'رسم'];
async function getSubject() { return (await browser.storage.local.get({ subject: '' })).subject; }
const HAS_DL = !!(browser.downloads && browser.downloads.download);
// parts: ['Drive', subject?, ..., filename]. With the downloads API: real subfolders. Without it (Firefox Android): one flat file name.
async function saveBlob(blob, parts) {
  if (HAS_DL) { try { await browser.downloads.download({ url: URL.createObjectURL(blob), filename: parts.join('/'), conflictAction: 'uniquify' }); return true; } catch (e) {} }
  return false;
}
const HAS_TABS = !!(browser.tabs && browser.tabs.create);
async function tabCreate(opts) { return HAS_TABS ? browser.tabs.create(opts) : browser.runtime.sendMessage({ type: 'tabcreate', opts }); }
async function saveUrl(url, parts) {
  if (HAS_DL) { try { await browser.downloads.download({ url, filename: parts.join('/'), conflictAction: 'uniquify' }); return true; } catch (e) {} }
  else { const r = await browser.runtime.sendMessage({ type: 'dlurl', url, filename: parts.join('/') }).catch(() => null); if (r && r.ok) return true; }
  await tabCreate({ url, active: false }); return true;
}
const style = `body{margin:0;font-family:Segoe UI,Tahoma,sans-serif;background:#12141a;color:#e8eaf0}
button,select,input{font:inherit;border-radius:8px;border:1px solid #3a3f4d;background:#20242e;color:#e8eaf0;padding:7px 10px}
button{cursor:pointer;background:#2f6fed;border:0} button.g{background:#2b3040} button:disabled{opacity:.4;cursor:default}
.box{border-radius:8px;padding:9px 12px;font-weight:700;text-align:center;margin:8px 0}.ok{background:#14532d;color:#86efac}.bad{background:#7c2d12;color:#fdba74}.mid{background:#2b3040;color:#cbd5e1}
.row{display:flex;gap:6px;align-items:center;margin:6px 0}.name{font-weight:700;word-break:break-all}.small{font-size:12px;color:#9aa3b5}`;
