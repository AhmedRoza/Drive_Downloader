// In-page launcher: a floating button that opens the Drive panel on top of the page (works on Firefox for Android, where there is no toolbar).
(function () {
  if (window.top !== window || window.__driveExtUI) return; window.__driveExtUI = true;
  const btn = document.createElement('button'); btn.textContent = 'Drive';
  btn.setAttribute('style', 'all:initial;position:fixed;z-index:2147483647;bottom:16px;left:16px;background:#2f6fed;color:#fff;font:700 16px sans-serif;padding:12px 18px;border-radius:99px;box-shadow:0 2px 10px rgba(0,0,0,.4);cursor:pointer');
  let box = null;
  const close = () => { if (box) { box.remove(); box = null; } btn.style.display = ''; };
  btn.onclick = () => {
    box = document.createElement('iframe'); box.src = browser.runtime.getURL('ui.html?embedded=1');
    box.setAttribute('style', 'all:initial;position:fixed;z-index:2147483647;left:0;right:0;bottom:0;width:100%;height:62vh;border:0;border-top:2px solid #2f6fed;background:#12141a;box-shadow:0 -4px 16px rgba(0,0,0,.5)');
    document.documentElement.appendChild(box); btn.style.display = 'none';
  };
  window.addEventListener('message', (e) => { if (e.data && (e.data.driveExt === 'close' || e.data.driveExt === 'min')) close(); });
  document.documentElement.appendChild(btn);
})();
