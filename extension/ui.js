const $ = (s) => document.querySelector(s); const out = $('#out');
let tabId = null, link = null, title = '', viaBg = false;
(async () => {
  const sel = $('#subject'); const cur = await getSubject();
  sel.innerHTML = '<option value="">من غير مادة</option>' + SUBJECTS.map((s) => `<option>${s}</option>`).join('') + '<option value="__new">+ مادة جديدة...</option>';
  if (cur && !SUBJECTS.includes(cur)) sel.insertAdjacentHTML('afterbegin', `<option>${cur}</option>`);
  sel.value = cur;
  const addSub = async (n) => { if (n) { sel.insertAdjacentHTML('afterbegin', `<option></option>`); sel.firstElementChild.textContent = n; sel.firstElementChild.value = n; sel.value = n; } else sel.value = ''; $('#newrow').hidden = true; await browser.storage.local.set({ subject: sel.value }); };
  sel.onchange = async () => { if (sel.value === '__new') { $('#newrow').hidden = false; $('#newsub').focus(); } else { $('#newrow').hidden = true; await browser.storage.local.set({ subject: sel.value }); } };
  $('#newok').onclick = () => addSub($('#newsub').value.trim());
  $('#lib').onclick = () => tabCreate({ url: browser.runtime.getURL('manager.html') });
  $('#go').onclick = () => choose($('#link').value.trim());
  let t = null;
  if (location.search.includes('embedded')) {
    $('#close').hidden = false; $('#close').onclick = () => parent.postMessage({ driveExt: 'close' }, '*');
    const w = await browser.runtime.sendMessage({ type: 'whoami' }).catch(() => null);
    if (w && w.tabId) t = { id: w.tabId, url: w.url, title: w.title }; viaBg = true;
  } else { [t] = await browser.tabs.query({ active: true, currentWindow: true }); }
  if (t) { tabId = t.id; title = (t.title || '').replace(/\s*-\s*Google.*$/i, ''); }
  run(t && t.url);
})();
function choose(url) {
  const l = DX.parseLink(url || '');
  if (!l) { out.innerHTML = box('mid', 'ده مش لينك Drive معروف. الصق لينك ملف أو فولدر'); return; }
  const isF = l.kind === 'folder';
  out.innerHTML = `<div class="small">${isF ? 'اللينك ده فولدر' : 'اللينك ده ملف'}. عايز تعمل إيه؟</div>
  <button id="cf" style="width:100%;margin:4px 0" ${isF ? 'disabled' : ''}>تحميل ملف</button>
  <button id="cd" style="width:100%;margin:4px 0" ${isF ? '' : 'disabled'}>تحميل فولدر</button>
  <button id="co" class="g" style="width:100%;margin:4px 0">افتح اللينك بس</button>`;
  $('#cf').onclick = () => run(url); $('#cd').onclick = () => run(url); $('#co').onclick = () => tabCreate({ url });
}
function box(cls, txt) { return `<div class="box ${cls}">${txt}</div>`; }
async function run(url) {
  const typed = $('#link').value.trim(); link = DX.parseLink(url || '');
  if (!link) { out.innerHTML = box('mid', 'افتح ملف أو فولدر Drive، أو الصق اللينك فوق'); return; }
  const fromTab = !typed;
  out.innerHTML = box('mid', 'بفحص...');
  const { log = {} } = await browser.storage.local.get('log'); const seen = log[link.id];
  const was = seen && seen.done ? `<div class="small">⚠ حملته قبل كده (${new Date(seen.doneAt).toLocaleString('ar-EG')})</div>` : '';
  if (link.kind === 'folder') return folderView(was);
  const p = await probe(link, false);
  const name = (p.name || (fromTab ? title : '') || (seen && seen.name) || link.id);
  if (p.ok) {
    out.innerHTML = `<div class="name">${name}</div><div class="small">${p.type.split(';')[0]} • ${DX.human(p.size)}</div>${was}${box('ok', 'كامل: التحميل مفتوح')}<button id="dl" style="width:100%">تحميل</button>`;
    $('#dl').onclick = async () => {
      const sj = await getSubject();
      await saveUrl(p.url, ['Drive', ...(sj ? [DX.safe(sj)] : []), DX.safe(name) + (link.kind === 'doc' ? '.pdf' : '')]);
      const l = (await browser.storage.local.get('log')).log || {}; l[link.id] = Object.assign({ id: link.id, first: Date.now() }, l[link.id], { name, done: true, doneAt: Date.now(), url }); await browser.storage.local.set({ log: l });
      $('#dl').textContent = 'اتبعت للتحميل ✓'; out.insertAdjacentHTML('beforeend', `<div class="small" style="margin-top:6px">لو التحميل ما بدأش: <a style="color:#8ab4ff" target="_blank" href="${p.url}" download>اضغط هنا</a></div>`);
    };
    return;
  }
  // blocked: need viewer capture
  if (!fromTab || !tabId) { tabCreate({ url }); out.innerHTML = `<div class="name">${name}</div>${box('bad', 'التحميل مقفول. فتحت اللينك في تاب: افتح الإضافة من هناك وانزل في الملف عشان تسحبه')}`; return; }
  viewer(name, was);
}
function ask(msg) { return (viaBg ? browser.runtime.sendMessage({ type: 'ask', msg }) : browser.tabs.sendMessage(tabId, msg)).then((x) => x === undefined ? null : x, () => null); }
async function viewer(name, was) {
  const draw = (s) => {
    if (!s) { out.innerHTML = box('bad', 'الصفحة محتاجة ريفريش (F5) وبعدين افتح الإضافة تاني'); return; }
    let info = '', cls = 'mid', txt = '', can = true;
    const pv = s.preview ? ' (نسخة معروضة مش الأصل)' : '';
    if (s.kind === 'video') { info = 'فيديو'; cls = s.video ? 'ok' : 'bad'; txt = s.video ? 'جاهز للسحب' : 'شغّل الفيديو ثواني وبعدين اضغط تحديث'; can = s.video; }
    else if (s.kind === 'binary') { info = 'ملف مضغوط/برنامج'; cls = 'bad'; txt = 'مستحيل: Drive مبيعرضوش لو التحميل مقفول'; can = false; }
    else if (s.kind === 'image') { info = 'صورة'; cls = s.got ? 'ok' : 'bad'; txt = s.got ? 'كامل' : 'ناقص'; can = !!s.got; }
    else if (s.fetching) { info = `بسحب الصفحات: ${s.fetching.done} من ${s.fetching.total}`; cls = 'mid'; txt = 'استنى... بيتسحب كل صفحة بأعلى جودة'; can = false; }
    else if (s.kind === 'text') { info = 'ملف نصي'; cls = s.mode === 'text' ? 'mid' : 'bad'; txt = s.mode === 'text' ? 'النص بس هيتسحب' : 'مفيش نص ظاهر'; can = s.mode === 'text'; }
    else if (s.kind === 'pdf' || s.kind === 'office') {
      const ms = s.missing || []; const q = s.maxW ? (s.maxW < 1000 ? ` • جودة قليلة (${s.maxW}px)` : ` • جودة ${s.maxW}px`) : '';
      const ex = s.expected; info = `صفحات: ${s.got} من ${ex || s.total || 'غير معروف'}` + (ex && s.total && ex !== s.total ? ` (Drive بيقول ${s.total})` : '') + pv + q; cls = s.complete ? 'ok' : 'bad';
      txt = s.complete ? (ex ? `كامل ومطابق: ${s.got} صفحة زي اللي كتبته` : 'كامل: كل الصفحات اتسحبت') + pv : (ex && s.got > ex) ? `تنبيه: اتسحب ${s.got} صفحة وانت كاتب ${ex}` : ms.length ? 'ناقص: صفحة ' + ms.slice(0, 12).join('، ') + (ms.length > 12 ? ' ...' : '') : s.total ? 'ناقص: انزل في الملف لحد آخره' : 'عدد الصفحات غير معروف: انزل في الملف لحد ما يظهر';
      can = s.got > 0 || s.mode === 'text';
      if (s.maxW && s.maxW < 1000) txt += '<div class="small" style="font-weight:400">كبّر الصفحة في العارض واسحب تاني عشان الجودة تزيد</div>';
    }
    else { info = ({ doc: 'Google Doc', sheet: 'Google Sheet', slides: 'Google Slides' })[s.kind] + (s.got ? ` • ${s.got} صفحة/شريحة ظاهرة` : '') + pv; cls = s.mode === 'none' ? 'bad' : 'mid'; txt = s.mode === 'pixels' ? 'اتسحب الشكل (صور): انزل لآخره الأول' : s.mode === 'text' ? 'النص بس هيتسحب (من غير الشكل)' : 'مفيش حاجة اتسحبت لسه: انزل في الملف'; can = s.mode !== 'none'; }
    const er = $('#exprow'); er.hidden = !['pdf', 'office', 'doc', 'slides'].includes(s.kind); if (document.activeElement !== $('#exp') && $('#exp').dataset.f !== '1') $('#exp').value = s.expected || s.total || ''; $('#exp').placeholder = s.total ? 'المكتشف: ' + s.total + ' (اكتب عشان تتأكد)' : 'اكتب العدد';
    out.innerHTML = `<div class="name">${s.name || name}</div><div class="small">${info}</div>${was || ''}${box(cls, txt)}
    <div class="row"><button id="dl" style="flex:1" ${can ? '' : 'disabled'}>تحميل</button><button class="g" id="rf">إعادة سحب</button></div>
    ${['pdf', 'office', 'doc', 'slides', 'sheet'].includes(s.kind) ? '<button class="g" id="sc" style="width:100%">سحب الصفحات تلقائي (نزول لآخر الملف)</button>' : ''}<button class="g" id="hq" style="width:100%">دور على جودة أعلى</button><div class="small" id="msg">${s.quality ? s.quality : ''}</div>`;
    $('#dl').onclick = async () => { $('#msg').textContent = 'بجهّز الملف...'; const r = await ask({ type: 'build', subject: await getSubject() }); $('#msg').textContent = r ? (r.ok ? (r.manual ? 'الملف جاهز: اضغط زرار "حفظ الملف" الأخضر اللي ظهر فوق الصفحة' + (r.complete === false ? ' (ناقص: ' + (r.pages || '') + (r.total ? ' من ' + r.total : '') + ')' : '') : (r.complete === false ? 'اتحمل بس ناقص: ' + (r.pages || '') + (r.total ? ' من ' + r.total : '') : 'اتحمل ✓ ' + (r.note || ''))) : r.note) : 'فشل: اعمل ريفريش للصفحة وجرب تاني'; if (r && r.ok && r.manual) parent.postMessage({ driveExt: 'min' }, '*'); };
    $('#expok').onclick = async () => { $('#exp').dataset.f = ''; const n = +$('#exp').value || 0; const r = await ask({ type: 'setExpected', n }); draw(r); if (r && n && r.canFetch && !r.complete) draw(await ask({ type: 'fetchAll' })); };
    $('#exp').onfocus = () => { $('#exp').dataset.f = '1'; }; $('#exp').oninput = () => { $('#exp').dataset.f = '1'; };
    $('#rf').onclick = async () => { out.querySelector('#msg').textContent = 'بسحب من الأول...'; draw(await ask({ type: 'refetch' })); };
    if ($('#hq')) $('#hq').onclick = async () => { $('#msg').textContent = 'بدور على جودة أعلى...'; const r = await ask({ type: 'probeHigher' }); const n = r && r.probe && r.probe.note; draw(r); const m = out.querySelector('#msg'); if (m && n) m.textContent = n; };
    if ($('#sc')) $('#sc').onclick = async () => { $('#msg').textContent = 'بسحب الصفحات...'; draw(await ask({ type: s.canFetch ? 'fetchAll' : 'scrollAll' })); };
  };
  let st = await ask({ type: 'status' }); draw(st);
  if (st && st.canFetch && !st.complete && !st.fetching && ['pdf', 'office'].includes(st.kind)) { ask({ type: 'fetchAll' }); }
  setInterval(async () => { if (document.hidden) return; const s = await ask({ type: 'status' }); if (s && !(document.querySelector('#msg')||{textContent:''}).textContent.includes('...')) draw(s); }, 1000);
}
async function folderView(was) {
  let items = []; try { items = await listFolder(link.id); } catch (e) {}
  if (!items.length) { out.innerHTML = box('bad', 'مقدرتش أقرا الفولدر. اتأكد إنك داخل بحسابك وإنه متاح للعرض'); return; }
  const f = items.filter((x) => x.folder).length;
  out.innerHTML = `<div class="name">${title || 'فولدر'}</div><div class="small">${items.length - f} ملف • ${f} فولدر جوه</div>${was}
  <button id="a" style="width:100%;margin:4px 0">تحميل كل الملفات بفولدراتها</button><button id="z" class="g" style="width:100%">تحميل كله في ملف زيب واحد</button>`;
  const go = (mode) => tabCreate({ url: browser.runtime.getURL('manager.html') + `?job=${link.id}&mode=${mode}&name=${encodeURIComponent(title || 'folder')}` });
  $('#a').onclick = () => go('files'); $('#z').onclick = () => go('zip');
}
