// Pure local-calendar scheduling. No network, timers or native bridge required.
export const MAX_PENDING_NOTIFICATIONS = 60;
export const NOTIFICATION_ID_MIN = 100_000_000;
export const NOTIFICATION_ID_MAX = 1_999_999_999;
export const TEST_NOTIFICATION_ID = 2_100_000_001;
export const NOTIFICATION_CHANNEL = 'tempo-reminders-v1';

function fail(message) { throw new Error(message); }

function parseTime(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    fail('Alarm saati 00:00–23:59 aralığında olmalı.');
  }
  const [hour, minute] = value.split(':').map(Number);
  return { hour, minute, second: 0 };
}

function localDate(value, time) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    fail('Alarm için geçerli bir tarih seçin.');
  }
  const [year, month, day] = value.split('-').map(Number);
  const result = new Date(year, month - 1, day, time.hour, time.minute, 0, 0);
  // Reject rollover (31 February) and nonexistent local times during DST changes.
  if (year < 2000 || result.getFullYear() !== year || result.getMonth() !== month - 1 ||
      result.getDate() !== day || result.getHours() !== time.hour || result.getMinutes() !== time.minute) {
    fail('Seçilen tarih veya saat bu cihazın saat diliminde geçerli değil.');
  }
  return result;
}

function hashKey(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return NOTIFICATION_ID_MIN + ((hash >>> 0) % (NOTIFICATION_ID_MAX - NOTIFICATION_ID_MIN + 1));
}

export function isTempoNotification(notification) {
  return notification?.id === TEST_NOTIFICATION_ID ||
    (Number.isInteger(notification?.id) && notification.id >= NOTIFICATION_ID_MIN && notification.id <= NOTIFICATION_ID_MAX);
}

/**
 * Daily/hourly/weekly triggers repeat indefinitely in the device's local time.
 * Each selected weekday/hour occupies one OS notification slot, not one per date.
 * `days` follows JavaScript (Sunday=0); Capacitor follows Calendar (Sunday=1).
 */
export function buildNotifications(reminders, now = new Date()) {
  if (!Array.isArray(reminders)) fail('Alarm listesi okunamadı.');
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) fail('Cihaz tarihi okunamadı.');
  const slots = [];
  const reminderIds = new Set();

  for (const reminder of reminders) {
    if (!reminder || typeof reminder !== 'object') fail('Alarm kaydı okunamadı.');
    if (reminder.enabled !== true) continue;
    if (typeof reminder.id !== 'string' || !reminder.id.trim() || reminder.id.length > 200) {
      fail('Alarm kimliği geçersiz.');
    }
    if (reminderIds.has(reminder.id)) fail('Aynı alarm birden fazla kez kaydedilmiş.');
    reminderIds.add(reminder.id);
    if (typeof reminder.title !== 'string' || !reminder.title.trim() || reminder.title.length > 160) {
      fail('Alarm başlığı 1–160 karakter olmalı.');
    }
    if (!['water', 'workout', 'custom'].includes(reminder.type)) fail('Alarm türü geçersiz.');

    const addSlot = (suffix, schedule) => {
      slots.push({ key: JSON.stringify([reminder.id, suffix]), reminder, schedule });
    };
    switch (reminder.mode) {
      case 'hourly': {
        const { startHour, endHour } = reminder;
        if (!Number.isInteger(startHour) || !Number.isInteger(endHour) ||
            startHour < 0 || endHour > 23 || startHour > endHour) {
          fail('Saatlik alarm aralığı 00–23 arasında olmalı; bitiş başlangıçtan önce olamaz.');
        }
        for (let hour = startHour; hour <= endHour; hour++) {
          addSlot(`hour-${hour}`, { on: { hour, minute: 0, second: 0 }, repeats: true, allowWhileIdle: true });
        }
        break;
      }
      case 'daily':
        addSlot('daily', { on: parseTime(reminder.time), repeats: true, allowWhileIdle: true });
        break;
      case 'weekly': {
        const time = parseTime(reminder.time);
        if (!Array.isArray(reminder.days) || !reminder.days.length ||
            reminder.days.some(day => !Number.isInteger(day) || day < 0 || day > 6)) {
          fail('Haftalık alarm için en az bir geçerli gün seçin.');
        }
        for (const day of [...new Set(reminder.days)].sort((a, b) => a - b)) {
          addSlot(`weekday-${day}`, { on: { ...time, weekday: day + 1 }, repeats: true, allowWhileIdle: true });
        }
        break;
      }
      case 'once': {
        const at = localDate(reminder.date, parseTime(reminder.time));
        if (at.getTime() > now.getTime()) addSlot('once', { at, repeats: false, allowWhileIdle: true });
        break;
      }
      default:
        fail('Alarm tekrarı geçersiz.');
    }
    if (slots.length > MAX_PENDING_NOTIFICATIONS) {
      fail(`En fazla ${MAX_PENDING_NOTIFICATIONS} alarm saati kurulabilir. Saat aralıklarını veya seçili günleri azaltın. Mevcut cihaz alarmları değiştirilmedi.`);
    }
  }

  // Sorting also makes collision resolution independent of input order.
  slots.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const usedIds = new Set();
  return slots.map(({ key, reminder, schedule }) => {
    let id = hashKey(key);
    while (usedIds.has(id)) id = id === NOTIFICATION_ID_MAX ? NOTIFICATION_ID_MIN : id + 1;
    usedIds.add(id);
    const body = reminder.type === 'water' ? 'Bir su molası ver. İçtiğin miktarı Tempo’ya ekleyebilirsin.' :
      reminder.type === 'workout' ? 'Planladığın antrenmanın zamanı geldi. Programın hazır.' : 'Planladığın hatırlatmanın zamanı geldi.';
    return {
      id, title: reminder.title.trim(), body, schedule,
      channelId: NOTIFICATION_CHANNEL,
      // iOS uses its system sound if this name does not resolve to a bundled file.
      sound: 'default',
      autoCancel: true,
      extra: { app: 'tempo', reminderId: reminder.id, type: reminder.type },
    };
  });
}
