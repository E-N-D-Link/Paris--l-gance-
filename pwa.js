/* Paris Élégance: installation UI; deliberately independent of authentication. */
'use strict';
(() => {
  const button = document.getElementById('installBtn');
  const dialog = document.getElementById('installDialog');
  const mode = window.matchMedia('(display-mode: standalone)');
  const standalone = () => mode.matches || window.navigator.standalone === true;
  let installPrompt = null;
  let installed = false;
  const refresh = () => { button.hidden = installed || standalone(); };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null; installed = true; refresh();
    if (dialog.open) dialog.close();
  });
  if (mode.addEventListener) mode.addEventListener('change', refresh);
  else if (mode.addListener) mode.addListener(refresh);
  const showGuide = () => {
    const ua = navigator.userAgent || '';
    const apple = /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    document.getElementById('installApple').hidden = !apple;
    document.getElementById('installAndroid').hidden = !android;
    document.getElementById('installDesktop').hidden = apple || android;
    if (!dialog.open) dialog.showModal();
  };
  button.addEventListener('click', async () => {
    if (!installPrompt) { showGuide(); return; }
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice?.outcome === 'accepted') { installed = true; refresh(); }
    } catch (error) {
      console.warn('Installation native indisponible', error);
      showGuide();
    }
  });
  document.getElementById('closeInstall').addEventListener('click', () => dialog.close());
  refresh();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .catch(error => console.warn('Paris Élégance : service worker indisponible', error));
  }
})();
