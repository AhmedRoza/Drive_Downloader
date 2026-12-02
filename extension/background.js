if (typeof importScripts === "function") importScripts("lib.js");
async function sub() { return (await browser.storage.local.get({ subject: '' })).subject; }
function pathFor(subject, name, extra) {
  const parts = ['Drive']; if (subject) parts.push(DX.safe(subject)); if (extra) parts.push(...extra.split('/').map(DX.safe));
  parts.push(DX.safe(name).replace(/[. ]+$/, '')); return parts.join('/');
}
async function logUpdate(id, patch, add) {
  const { log = {} } = await browser.storage.local.get('log');
  log[id] = Object.assign({ id, first: Date.now(), done: false }, log[id] || {}, add || {}, patch || {}, { last: Date.now() });
  await browser.storage.local.set({ log });
}
browser.runtime.onMessage.addListener((m, s, send) => {
  if (m.type === 'whoami') { send({ tabId: s.tab && s.tab.id, url: s.tab && s.tab.url, title: s.tab && s.tab.title }); return; }
  // extension iframes inside web pages have no tabs/downloads API, so they ask the background to do it
  if (m.type === 'ask') { browser.tabs.sendMessage(s.tab.id, m.msg).then((x) => send(x === undefined ? null : x), () => send(null)); return true; }
  if (m.type === 'tabcreate') { browser.tabs.create(m.opts).then(() => send({ ok: true }), () => send({ ok: false })); return true; }
  if (m.type === 'dlurl') {
    if (!browser.downloads) { send({ ok: false }); return; }
    browser.downloads.download({ url: m.url, filename: m.filename, conflictAction: 'uniquify' }).then((id) => send({ ok: !!id }), () => send({ ok: false })); return true;
  }
  if (m.type === 'save') {
    if (!browser.downloads) { send({ ok: false }); return; }
    browser.downloads.download({ url: m.url, filename: pathFor(m.subject, m.filename), conflictAction: 'uniquify' }).then((id) => send({ ok: !!id }), () => send({ ok: false }));
    return true;
  }
  if (m.type === 'saveblob') {
    if (!browser.downloads || !m.blob) { send({ ok: false }); return; }
    browser.downloads.download({ url: URL.createObjectURL(m.blob), filename: pathFor(m.subject, m.filename), conflictAction: 'uniquify' }).then((id) => send({ ok: !!id }), () => send({ ok: false }));
    return true;
  }
  if (m.type === 'seen') { logUpdate(m.id, {}, { name: m.name, url: m.url }); }
  if (m.type === 'markDone') { logUpdate(m.id, { done: true, doneAt: Date.now() }); }
});
