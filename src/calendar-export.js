import { buildNotifications } from './schedule.js';

// Export is a snapshot for manual import. It does not add events to a calendar,
// subscribe a device, send mail, or verify the eventual delivery of an alert.
const dayCodes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const encoder = new TextEncoder();
const two = value => String(value).padStart(2, '0');

function localStamp(date) {
  return `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}T${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
}

function utcStamp(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeText(value) {
  return String(value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

// RFC 5545 limits a physical content line to 75 octets, excluding CRLF.
// Iterate code points so a fold cannot split a multibyte UTF-8 character.
function foldLine(line) {
  let output = '', physical = '', bytes = 0;
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) {
      output += `${physical}\r\n`;
      physical = ' ';
      bytes = 1;
    }
    physical += char;
    bytes += length;
  }
  return output + physical;
}

function nextOccurrence(on, now) {
  const wantedDay = on.weekday === undefined ? null : on.weekday - 1;
  // Daily candidates need at most two days; a weekly trigger whose next local
  // time falls into a daylight-saving gap may need the following week instead.
  for (let offset = 0; offset <= 14; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    if (wantedDay !== null && day.getDay() !== wantedDay) continue;
    const candidate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), on.hour, on.minute, on.second || 0);
    if (candidate.getFullYear() !== day.getFullYear() || candidate.getMonth() !== day.getMonth() ||
        candidate.getDate() !== day.getDate() || candidate.getHours() !== on.hour ||
        candidate.getMinutes() !== on.minute) continue;
    if (candidate.getTime() > now.getTime()) return candidate;
  }
  throw new Error('Takvim için bir sonraki geçerli yerel saat bulunamadı.');
}

function prepareCalendar(reminders, now) {
  const slots = buildNotifications(reminders, now);
  if (!slots.length) throw new Error('Aktarılacak etkin bir gelecek hatırlatması yok. Önce bir hatırlatıcı veya program günü ekle.');
  const stamp = utcStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tempo//Hatirlatmalar 1.0//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText('Tempo hatırlatmaları')}`,
  ];

  for (const slot of slots) {
    const { schedule } = slot;
    const repeating = !!schedule.on;
    // Repeating wall-clock times stay at the chosen local hour, including when
    // the importing calendar changes time zones. One-time requests preserve the
    // exact instant already validated by the native schedule builder.
    const start = repeating ? localStamp(nextOccurrence(schedule.on, now)) : utcStamp(schedule.at);
    const description = `${slot.body}\nTempo'dan dışa aktarılmış kopya. Tempo'daki sonraki değişiklikler bu takvime otomatik aktarılmaz.`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:tempo-${slot.id}@tempo.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DURATION:${slot.extra.type === 'workout' ? 'PT1H' : 'PT5M'}`,
      `SUMMARY:${escapeText(slot.title)}`,
      `DESCRIPTION:${escapeText(description)}`,
      'STATUS:CONFIRMED',
      'TRANSP:TRANSPARENT',
    );
    if (repeating) {
      lines.push(schedule.on.weekday === undefined
        ? 'RRULE:FREQ=DAILY'
        : `RRULE:FREQ=WEEKLY;BYDAY=${dayCodes[schedule.on.weekday - 1]};WKST=MO`);
    }
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:PT0S',
      `DESCRIPTION:${escapeText(slot.title)}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return { content: lines.map(foldLine).join('\r\n') + '\r\n', count: slots.length };
}

/** Create a standards-based calendar file without accessing browser globals. */
export function buildCalendar(reminders, now = new Date()) {
  return prepareCalendar(reminders, now).content;
}

/** Invoke directly from a user click so the browser can open its share sheet. */
export async function exportCalendar(reminders) {
  const now = new Date();
  const { content, count } = prepareCalendar(reminders, now);
  const filename = `tempo-takvim-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.ics`;
  const nav = globalThis.navigator;
  let file;
  if (typeof File !== 'undefined') file = new File([content], filename, { type: 'text/calendar;charset=utf-8' });
  let canShare = false;
  try { canShare = !!(file && nav?.share && nav?.canShare?.({ files: [file] })); }
  catch { /* Some browsers reject calendar MIME types in canShare(). */ }
  if (canShare) {
    try {
      await nav.share({ files: [file], title: 'Tempo takvim dosyası' });
      return { method: 'share', cancelled: false, count };
    } catch (error) {
      if (error?.name === 'AbortError' || /cancelled|canceled/i.test(error?.message || '')) {
        return { method: 'share', cancelled: true, count };
      }
      // A share-sheet rejection is not an imported calendar. Fall back to a
      // local download so a supported Mail-import route remains available.
    }
  }
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Takvim dosyasını paylaşmak veya indirmek için uygulamayı tarayıcıda aç.');
  }
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  try { anchor.click(); }
  finally { anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000); }
  return { method: 'download', cancelled: false, count };
}
