const $ = (s) => document.querySelector(s);
const P = new URLSearchParams(location.search);
let J = null; const mem = {}; // item.id -> {chunks, got}
$('#t1').onclick = () => { $('#job').hidden = false; $('#logv').hidden = true; };
$('#t2').onclick = () => { $('#job').hidden = true; $('#logv').hidden = false; drawLog(); };
$('#q').oninput = drawLog;
async function drawLog() {
  const { log = {} } = await browser.storage.local.get('log'); const q = $('#q').value.toLowerCase();
  const rows = Object.values(log).filter((x) => !q || (x.name || '').toLowerCase().includes(q)).sort((a, b) => b.last - a.last);
  $('#lt').innerHTML = '<tr><th>الاسم</th><th>الحالة</th><th>آخر مرة</th></tr>' + rows.map((x) => `<tr><td><a style="color:#8ab4ff" target="_blank" href="${x.url || 'https://drive.google.com/file/d/' + x.id + '/view'}">${x.name || x.id}</a></td><td><span class="pill ${x.done ? 'p-ok' : 'p-mid'}">${x.done ? 'اتحمل' : 'اتفتح بس'}</span></td><td>${new Date(x.last).toLocaleString('ar-EG')}</td></tr>`).join('');
}
const ST = { pending: ['p-mid', 'مستني'], run: ['p-mid', 'بيتحمل'], ok: ['p-ok', 'كامل'], partial: ['p-bad', 'ناقص'], blocked: ['p-bad', 'مقفول، افتحه'], fail: ['p-bad', 'فشل'] };
async function save() { const c = Object.assign({}, J, { zipBlob: undefined, zipHref: undefined, items: J.items.map((i) => Object.assign({}, i, { blob: undefined, href: undefined })) }); await browser.storage.local.set({ ['job_' + J.id]: JSON.parse(JSON.stringify(c)) }); }
function draw() {
  const done = J.items.filter((i) => i.status === 'ok').length, need = J.items.filter((i) => ['partial', 'blocked', 'fail', 'pending'].includes(i.status)).length;
  $('#job').innerHTML = `<h3>${J.name} <span class="small">(${J.mode === 'zip' ? 'زيب' : 'ملفات في فولدرات'}${J.subject ? ' • ' + J.subject : ''})</span></h3>
  <progress max="${J.items.length || 1}" value="${done}"></progress><div class="small" id="top">${done} من ${J.items.length} كامل</div>
  <div class="row"><button id="resume" ${need ? '' : 'disabled'}>كمّل / أعد المحاولة للناقص</button><button class="g" id="openb">افتح المقفول في تابات</button></div>
  <table>${J.items.map((i, n) => `<tr><td>${i.path}${i.name}</td><td>${DX.human(i.size)}</td><td><span class="pill ${ST[i.status][0]}">${ST[i.status][1]}${i.note ? ' • ' + i.note : ''}</span></td><td>${i.blob && J.mode !== 'zip' ? `<a class="dl" style="color:#86efac;font-weight:700" download="${(J.subject ? DX.safe(J.subject) + ' - ' : '') + DX.safe(i.name)}" href="${i.href || (i.href = URL.createObjectURL(i.blob))}">حفظ</a>` : ''}${['partial', 'fail'].includes(i.status) ? `<button class="g" data-n="${n}">إعادة سحب</button>` : ''}</td></tr>`).join('')}</table>`;
  if (J.zipBlob) $('#job').insertAdjacentHTML('afterbegin', `<div class="box ok"><a download="${(J.subject ? DX.safe(J.subject) + ' - ' : '') + DX.safe(J.name)}.zip" style="color:#86efac;font-size:18px" href="${J.zipHref || (J.zipHref = URL.createObjectURL(J.zipBlob))}">اضغط هنا لحفظ الزيب (${DX.human(J.zipBlob.size)})</a></div>`);
  $('#resume').onclick = () => run(); $('#openb').onclick = () => J.items.filter((i) => i.status === 'blocked').forEach((i) => browser.tabs.create({ url: 'https://drive.google.com/file/d/' + i.id + '/view', active: false }));
  document.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { const i = J.items[+b.dataset.n]; delete mem[i.id]; i.status = 'pending'; run(); });
}
async function enumerate(id, path, out) {
  const items = await listFolder(id);
  for (const x of items) { if (x.folder) await enumerate(x.id, path + DX.safe(x.name) + '/', out); else out.push({ id: x.id, name: x.name, path, status: 'pending', size: 0 }); }
}
async function one(i) {
  i.status = 'run'; i.note = ''; draw();
  const m = mem[i.id] || (mem[i.id] = { chunks: [], got: 0, total: 0 });
  try {
    const p = await probeRange(i.id, m.got);
    if (!p.ok) { i.status = 'blocked'; delete mem[i.id]; return; }
    if (p.name) i.name = DX.safe(p.name);
    m.total = p.total || m.total; i.size = m.total;
    const rd = p.resp.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; m.chunks.push(value); m.got += value.length; i.note = m.total ? Math.round(m.got * 100 / m.total) + '%' : ''; }
    i.note = '';
    if (m.total && m.got < m.total) { i.status = 'partial'; i.note = DX.human(m.got) + ' من ' + DX.human(m.total); return; }
    i.size = m.got; const blob = new Blob(m.chunks);
    if (J.mode === 'zip') { i.blob = blob; }
    else {
      if (HAS_DL) { await saveBlob(blob, ['Drive', ...(J.subject ? [DX.safe(J.subject)] : []), DX.safe(J.name), ...(i.path ? i.path.split('/').filter(Boolean) : []), DX.safe(i.name)]); }
      else { i.blob = blob; i.href = null; }
      delete mem[i.id];
    }
    i.status = 'ok';
    const { log = {} } = await browser.storage.local.get('log'); log[i.id] = Object.assign({ id: i.id, first: Date.now() }, log[i.id], { name: i.name, done: true, doneAt: Date.now(), last: Date.now() }); await browser.storage.local.set({ log });
  } catch (e) { i.status = m.got ? 'partial' : 'fail'; i.note = m.got ? 'اتقطع، كمّل' : ''; }
}
async function probeRange(id, from) {
  try {
    const r = await fetch(DIRECT(id), { credentials: 'include', headers: from ? { Range: 'bytes=' + from + '-' } : {} });
    const ct = r.headers.get('content-type') || '';
    if (!(r.ok || r.status === 206) || /text\/html/.test(ct)) return { ok: false };
    const len = +r.headers.get('content-length') || 0; const cr = r.headers.get('content-range');
    let total = len ? len + (r.status === 206 ? from : 0) : 0; if (cr) { const m = cr.match(/\/(\d+)$/); if (m) total = +m[1]; }
    if (from && r.status === 200) { mem[id].chunks = []; mem[id].got = 0; }
    return { ok: true, resp: r, name: cdName(r.headers.get('content-disposition')), total };
  } catch (e) { return { ok: false }; }
}
async function run() {
  const q = J.items.filter((i) => ['pending', 'partial', 'fail'].includes(i.status)); let k = 0;
  await Promise.all([0, 1].map(async () => { while (k < q.length) { const i = q[k++]; await one(i); draw(); await save(); } }));
  if (J.mode === 'zip' && J.items.every((i) => i.status === 'ok' || i.status === 'blocked') && J.items.some((i) => i.blob)) {
    const ents = []; for (const i of J.items) if (i.blob) ents.push({ name: i.path + DX.safe(i.name), data: new Uint8Array(await i.blob.arrayBuffer()) });
    const zb = DX.makeZip(ents);
    if (HAS_DL) await saveBlob(zb, ['Drive', ...(J.subject ? [DX.safe(J.subject)] : []), DX.safe(J.name) + '.zip']); else { J.zipBlob = zb; J.zipHref = null; }
  }
  draw(); await save();
}
(async () => {
  if (!P.get('job')) { $('#job').innerHTML = '<p class="small">مفيش شغل شغال. افتح فولدر Drive واختار تحميل من الإضافة.</p>'; return; }
  const id = P.get('job'); const old = (await browser.storage.local.get('job_' + id))['job_' + id];
  if (old && old.mode === P.get('mode') && old.items.length) { J = old; J.items.forEach((i) => { if (i.status === 'run') i.status = 'pending'; delete i.blob; if (i.status === 'ok' && J.mode === 'zip') i.status = 'pending'; }); }
  else { J = { id, name: DX.safe(P.get('name') || 'folder'), mode: P.get('mode'), subject: await getSubject(), items: [] }; $('#job').innerHTML = 'بقرا الفولدر...'; await enumerate(id, '', J.items); }
  draw(); await save(); run();
})();
