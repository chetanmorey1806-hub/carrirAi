import { isNative } from '../services/api.js';

/** Android only: status bar, splash screen and hardware back button. Returns a cleanup function. */
export function initNative() {
  if (!isNative) return undefined;
  let handle, stopped = false;
  (async () => {
    const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([import('@capacitor/app'), import('@capacitor/status-bar'), import('@capacitor/splash-screen')]);
    const sync = () => StatusBar.setStyle({ style: document.documentElement.classList.contains('dark') ? Style.Dark : Style.Light }).catch(() => {});
    sync();
    new MutationObserver(sync).observe(document.documentElement, { attributeFilter: ['class'] });
    SplashScreen.hide();
    handle = await App.addListener('backButton', ({ canGoBack }) => {
      const dialog = document.querySelector('.MuiBackdrop-root:not(.MuiBackdrop-invisible)');
      if (dialog) dialog.click(); // close an open dialog or the menu first
      else if (canGoBack && !['/', '/app', '/admin', '/login'].includes(window.location.pathname)) window.history.back();
      else App.exitApp();
    });
    if (stopped) handle.remove();
  })();
  return () => { stopped = true; handle?.remove(); };
}
