import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { buildNotifications, isTempoNotification, NOTIFICATION_CHANNEL, TEST_NOTIFICATION_ID } from './schedule.js';

/** Last known state for the settings screen. */
export const notifications = { status: { native: false, permission: 'unknown', exact: 'unknown' }, scheduled: 0, error: '' };

const unsupported = () => ({ native: false, permission: 'unsupported', exact: 'unsupported' });
let synchronization = Promise.resolve();

export async function getNotificationStatus() {
  if (!Capacitor.isNativePlatform()) return unsupported();
  const { display } = await LocalNotifications.checkPermissions();
  const exact = Capacitor.getPlatform() === 'android'
    ? (await LocalNotifications.checkExactNotificationSetting()).exact_alarm
    : 'not-required';
  return { native: true, permission: display, exact };
}

/** Invoke from the user's explicit "Bildirimleri aç" button only. */
export async function enableNotifications() {
  if (!Capacitor.isNativePlatform()) return unsupported();
  await LocalNotifications.requestPermissions();
  return getNotificationStatus();
}

/** Android's separate exact-alarm settings; never opened while saving a plan. */
export async function requestExactAlarms() {
  if (!Capacitor.isNativePlatform()) return unsupported();
  if (Capacitor.getPlatform() === 'android') await LocalNotifications.changeExactNotificationSetting();
  return getNotificationStatus();
}

async function prepareChannel() {
  if (Capacitor.getPlatform() !== 'android') return;
  await LocalNotifications.createChannel({
    id: NOTIFICATION_CHANNEL,
    name: 'Su ve antrenman hatırlatmaları',
    description: 'Tempo takvimine eklediğin yerel hatırlatmalar',
    importance: 4,
    visibility: 0,
    vibration: true,
    // Omit sound here to retain Android's default notification sound.
  });
}

function deviceNotifications(notifications, status) {
  return notifications.map(notification => ({
    ...notification,
    // Capacitor 8.3+ otherwise opens exact-alarm settings from schedule().
    isExactNotification: status.exact === 'granted',
    isExactMandatory: false,
  }));
}

async function synchronize(reminders) {
  // Validate and enforce the slot budget before touching existing OS alarms.
  const wanted = buildNotifications(reminders);
  const status = await getNotificationStatus();
  if (!status.native) return { ...status, scheduled: 0 };

  const { notifications: pending } = await LocalNotifications.getPending();
  const current = pending.filter(isTempoNotification);
  if (status.permission !== 'granted') {
    // A disabled/deleted alarm must not reappear after permission is restored.
    if (current.length) await LocalNotifications.cancel({ notifications: current.map(({ id }) => ({ id })) });
    return { ...status, scheduled: 0 };
  }

  await prepareChannel();
  const wantedIds = new Set(wanted.map(({ id }) => id));
  const stale = current.filter(notification => notification.id !== TEST_NOTIFICATION_ID && !wantedIds.has(notification.id));
  if (stale.length) await LocalNotifications.cancel({ notifications: stale.map(({ id }) => ({ id })) });
  // Same IDs replace previous requests. Keep unchanged IDs until replacement
  // succeeds, instead of deleting every device alarm at the start of a sync.
  if (!wanted.length) return { ...status, scheduled: 0 };
  const result = await LocalNotifications.schedule({ notifications: deviceNotifications(wanted, status) });
  if (result.notifications.length !== wanted.length) {
    throw new Error('Bazı cihaz alarmları kurulamadı. Bildirim izinlerini kontrol edip tekrar deneyin.');
  }
  return { ...status, scheduled: result.notifications.length };
}

/** Saves are serialized so a slow previous save cannot overwrite newer alarms. */
export function syncNotifications(reminders) {
  let snapshot;
  try { snapshot = JSON.parse(JSON.stringify(reminders)); }
  catch { return Promise.reject(new Error('Alarm kayıtları okunamadı.')); }
  const operation = synchronization.catch(() => {}).then(() => synchronize(snapshot));
  synchronization = operation;
  return operation;
}

export async function sendTestNotification() {
  const status = await getNotificationStatus();
  if (!status.native || status.permission !== 'granted') return { ...status, scheduled: 0 };
  await prepareChannel();
  await LocalNotifications.schedule({ notifications: deviceNotifications([{
    id: TEST_NOTIFICATION_ID,
    title: 'Tempo hazır',
    body: 'Bu bir deneme bildirimi. Ses ve titreşim cihaz ayarlarına bağlıdır.',
    schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
    sound: 'default',
    channelId: NOTIFICATION_CHANNEL,
    autoCancel: true,
    extra: { app: 'tempo', type: 'test' },
  }], status) });
  return { ...status, scheduled: 1 };
}
