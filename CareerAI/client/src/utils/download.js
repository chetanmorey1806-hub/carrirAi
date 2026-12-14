import { api, isNative } from '../services/api.js';

/** Downloads a protected file. Android web views cannot save blobs, so there it opens the share sheet. */
export async function downloadFile(url, filename, params) {
  const { data } = await api.blob(url, params);
  if (isNative) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const base64 = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = reject;
      r.readAsDataURL(data);
    });
    const { uri } = await Filesystem.writeFile({ path: filename.replace(/[^\w.-]/g, '_'), data: base64, directory: Directory.Cache });
    await Share.share({ title: filename, url: uri }).catch(() => {}); // closing the sheet is not an error
    return;
  }
  const href = URL.createObjectURL(data);
  Object.assign(document.createElement('a'), { href, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}
