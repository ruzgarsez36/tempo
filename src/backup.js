import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Native WebViews do not reliably download Blob URLs. Write a UTF-8 cache file
 * and let the OS share sheet save it to Files/Downloads or a user-chosen app.
 * The return value describes the handoff, not a guaranteed saved external copy.
 */
export async function exportBackup(state) {
  if (!state || state.loadError) {
    throw new Error('Kayıt okunamadığı için boş yedek oluşturulmadı. Önce geçerli yedeğini içe aktar.');
  }
  let content;
  try { content = JSON.stringify(state, null, 2); }
  catch { throw new Error('Yedek verisi hazırlanamadı.'); }
  if (!content || new TextEncoder().encode(content).byteLength > 5_000_000) {
    throw new Error('Yedek 5 MB sınırını aşıyor; dışa aktarılamadı.');
  }
  const now = new Date();
  const part = number => String(number).padStart(2, '0');
  const day = `${now.getFullYear()}-${part(now.getMonth() + 1)}-${part(now.getDate())}`;
  const time = `${part(now.getHours())}${part(now.getMinutes())}${part(now.getSeconds())}`;
  const filename = `tempo-yedek-${day}-${time}.json`;

  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      path: `tempo-backups/${filename}`,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    try {
      const result = await Share.share({
        title: 'Tempo yedeği',
        url: uri,
        dialogTitle: 'Tempo yedeğini kaydet veya paylaş',
      });
      // Leave the cache file available: receiving apps can read after the share
      // sheet closes. The OS may reclaim it later; it is not the permanent backup.
      return { native: true, method: 'share', filename, cancelled: false, activityType: result.activityType || '' };
    } catch (error) {
      if (error?.name === 'AbortError' || /cancelled|canceled|cancelation|cancellation/i.test(error?.message || '')) {
        return { native: true, method: 'share', filename, cancelled: true, activityType: '' };
      }
      throw error;
    }
  }

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  try { link.click(); }
  finally {
    link.remove();
    // Avoid revoking before the browser has consumed the download URL.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  return { native: false, method: 'download', filename, cancelled: false };
}
