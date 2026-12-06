const isAppleMobile = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const status = {
  supported: false, offlineReady: false, online: navigator.onLine,
  installed: isStandalone(), appleMobile: isAppleMobile(),
  installAvailable: false, updateAvailable: false, error: '',
};
let started = false;
let registration;
let installPrompt;

export function getPwaStatus() { return { ...status }; }
function publish(patch) {
  Object.assign(status, patch);
  window.dispatchEvent(new CustomEvent('tempo:pwa-status', { detail: getPwaStatus() }));
}

export function getInstallHelp() {
  return {
    title: status.installed ? 'Tempo ana ekranında' : 'iPhone ana ekranına ekle',
    installed: status.installed,
    steps: [
      'Bu bağlantıyı iPhone’unda Safari ile aç.',
      'Paylaş düğmesine dokun. Gerekirse önce Daha Fazla menüsünü aç.',
      'Listeyi aşağı kaydırıp Ana Ekrana Ekle’yi seç.',
      'Görünüyorsa Web Uygulaması Olarak Aç seçeneğini açık bırak ve Ekle’ye dokun.',
      'Ana ekrandaki Tempo simgesini aç. İnternetsiz kullanmadan önce çevrimdışı hazır durumunu bekle.',
    ],
    note: 'Program, hareket rehberi, takvim ve su takibi cihazda çalışır. Bu web sürümü, iPhone’da kapalıyken internetsiz sesli alarm kuramaz.',
    source: 'https://support.apple.com/tr-tr/guide/iphone/iphea86e5236/ios',
  };
}

function cacheStatus(worker) {
  return new Promise(resolve => {
    if (!worker) { resolve(false); return; }
    const channel = new MessageChannel();
    const timeout = setTimeout(() => { channel.port1.close(); resolve(false); }, 5000);
    channel.port1.onmessage = event => {
      if (event.data?.type !== 'TEMPO_CACHE_STATUS') return;
      clearTimeout(timeout);
      channel.port1.close();
      resolve(event.data.offlineReady === true);
    };
    worker.postMessage({ type: 'TEMPO_CACHE_STATUS' }, [channel.port2]);
  });
}

async function refreshReadiness() {
  const ready = await cacheStatus(registration?.active || navigator.serviceWorker.controller);
  publish({ offlineReady: ready, error: ready ? '' : status.error });
}

function watchInstalling(worker) {
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) publish({ updateAvailable: true });
    if (worker.state === 'activated') refreshReadiness();
    if (worker.state === 'redundant' && !status.offlineReady) {
      publish({ error: 'Çevrimdışı dosyalar hazırlanamadı. İnternet bağlantısıyla tekrar aç.' });
    }
  });
}

/** Call once from the web entry point. Never requests notification permission. */
export async function setupPwa() {
  if (started) return getPwaStatus();
  started = true;
  window.addEventListener('online', () => {
    publish({ online: true });
    registration?.update().catch(() => {});
    if (registration) refreshReadiness();
  });
  window.addEventListener('offline', () => publish({ online: false }));
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    publish({ installed: true, installAvailable: false });
  });
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installPrompt = event; publish({ installAvailable: true });
  });
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', () => publish({ installed: isStandalone() }));
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    publish({ supported: false, error: 'Çevrimdışı kurulum için uygulamayı güvenli bağlantısından Safari ile aç.' });
    return getPwaStatus();
  }
  publish({ supported: true });
  try {
    registration = await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
    if (registration.waiting) publish({ updateAvailable: true });
    watchInstalling(registration.installing);
    registration.addEventListener('updatefound', () => watchInstalling(registration.installing));
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      publish({ updateAvailable: false }); refreshReadiness();
    });
    if (registration.active) await refreshReadiness();
    // ready resolves only after activation; the worker confirms every asset.
    navigator.serviceWorker.ready.then(ready => {
      registration = ready; refreshReadiness();
    }).catch(() => {});
  } catch {
    publish({ offlineReady: false, error: 'Çevrimdışı dosyalar hazırlanamadı. Safari’de bağlantıyı yeniden aç.' });
  }
  return getPwaStatus();
}

/** Chrome/Android install prompt only. On iPhone, display getInstallHelp(). */
export async function promptInstall() {
  if (!installPrompt) return { supported: false, help: getInstallHelp() };
  const prompt = installPrompt;
  installPrompt = null;
  await prompt.prompt();
  const result = await prompt.userChoice;
  publish({ installAvailable: false });
  return { supported: true, accepted: result.outcome === 'accepted' };
}

/** Explicit update button only: do not interrupt an open workout automatically. */
export function applyPwaUpdate() {
  if (!registration?.waiting) return false;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  registration.waiting.postMessage({ type: 'TEMPO_SKIP_WAITING' });
  return true;
}

/** Looks for a newer build. Resolves 'updating' (and reloads) when one is applied, 'current' when none, 'error' when offline. */
export async function checkForUpdate({apply=true}={}) {
  if (!registration) return 'error';
  try {
    if (!registration.waiting) {
      await registration.update();
      const worker = registration.installing || registration.waiting;
      if (worker && worker.state !== 'installed' && worker.state !== 'activated') {
        await new Promise(resolve => {
          const done = () => { worker.removeEventListener('statechange', done); resolve(); };
          worker.addEventListener('statechange', done);
          setTimeout(resolve, 20000);
        });
      }
    }
    if (registration.waiting) return apply && applyPwaUpdate() ? 'updating' : 'ready';
    return 'current';
  } catch { return 'error'; }
}
