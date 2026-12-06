import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNotifications, MAX_PENDING_NOTIFICATIONS, isTempoNotification, TEST_NOTIFICATION_ID } from '../src/schedule.js';

const now = new Date(2026, 10, 29, 12, 0);
const reminder = overrides => ({ id: 'water', title: 'Su iç', type: 'water', enabled: true, mode: 'daily', time: '09:15', ...overrides });

test('hourly water repeats at each clock hour including both bounds', () => {
  const result = buildNotifications([reminder({ mode: 'hourly', startHour: 8, endHour: 22 })], now);
  assert.equal(result.length, 15);
  assert.deepEqual(result.map(x => x.schedule.on.hour).sort((a,b) => a-b), Array.from({length:15}, (_,i)=>i+8));
  assert.ok(result.every(x => x.schedule.on.minute === 0 && x.schedule.repeats && x.schedule.allowWhileIdle));
});

test('all-day hourly range includes midnight and 23:00', () => {
  const result = buildNotifications([reminder({ mode: 'hourly', startHour: 0, endHour: 23 })], now);
  assert.equal(result.length, 24);
  assert.ok(result.some(x => x.schedule.on.hour === 0));
  assert.ok(result.some(x => x.schedule.on.hour === 23));
});

test('weekly maps JS weekdays correctly and deduplicates selected days', () => {
  const result = buildNotifications([reminder({ mode: 'weekly', days: [6, 0, 1, 1], time: '18:30' })], now);
  assert.deepEqual(result.map(x => x.schedule.on.weekday).sort(), [1, 2, 7]);
  assert.ok(result.every(x => x.schedule.on.hour === 18 && x.schedule.on.minute === 30 && x.schedule.repeats));
});

test('one-time alarm uses local date and does not repeat', () => {
  const [result] = buildNotifications([reminder({ mode: 'once', date: '2026-12-01', time: '18:30' })], now);
  assert.equal(result.schedule.at.getFullYear(), 2026);
  assert.equal(result.schedule.at.getMonth(), 11);
  assert.equal(result.schedule.at.getDate(), 1);
  assert.equal(result.schedule.at.getHours(), 18);
  assert.equal(result.schedule.at.getMinutes(), 30);
  assert.equal(result.schedule.repeats, false);
});

test('expired one-time and disabled reminders are not scheduled', () => {
  assert.deepEqual(buildNotifications([
    reminder({ mode: 'once', date: '2026-11-29', time: '11:59' }),
    reminder({ id: 'exactly-now', mode: 'once', date: '2026-11-29', time: '12:00' }),
    reminder({ id: 'disabled', enabled: false }),
  ], now), []);
});

test('invalid dates, clock times and weekday ranges fail', () => {
  for (const patch of [
    { mode: 'once', date: '2026-02-30' }, { mode: 'once', date: '2026-13-01' },
    { time: '24:00' }, { time: '9:00' }, { time: '12:60' },
    { mode: 'weekly', days: [] }, { mode: 'weekly', days: [7] },
    { mode: 'hourly', startHour: 22, endHour: 8 }, { mode: 'hourly', startHour: 0, endHour: 24 },
    { mode: 'hourly', startHour: 9.5, endHour: 10 }, { mode: 'unknown' },
  ]) assert.throws(() => buildNotifications([reminder(patch)], now));
});

test('invalid reminder identities and duplicate IDs fail', () => {
  assert.throws(() => buildNotifications([reminder({id:''})], now));
  assert.throws(() => buildNotifications([reminder({title:' '})], now));
  assert.throws(() => buildNotifications([reminder({type:'wrong'})], now));
  assert.throws(() => buildNotifications([reminder({}), reminder({})], now));
});

test('stable positive signed-int IDs survive edits and input reordering', () => {
  const a = reminder({id:'a'}), b = reminder({id:'b', mode:'weekly', days:[1,3,5]});
  const before = buildNotifications([a,b], now);
  const after = buildNotifications([{...b, days:[5,1,3], title:'Spor'}, {...a,time:'10:00'}], now);
  assert.deepEqual(before.map(x=>x.id), after.map(x=>x.id));
  assert.equal(new Set(before.map(x=>x.id)).size, before.length);
  assert.ok(before.every(x => Number.isInteger(x.id) && x.id > 0 && x.id <= 2147483647));
});

test('cross-platform slot limit is enforced without silent truncation', () => {
  const allowed = Array.from({length:MAX_PENDING_NOTIFICATIONS}, (_,i) => reminder({id:`slot-${i}`}));
  assert.equal(buildNotifications(allowed, now).length, MAX_PENDING_NOTIFICATIONS);
  assert.throws(() => buildNotifications([...allowed, reminder({id:'overflow'})], now), /60 alarm/);
});

test('recognizes only Tempo scheduled/test notification IDs', () => {
  assert.ok(isTempoNotification(buildNotifications([reminder({})], now)[0]));
  assert.ok(isTempoNotification({id:TEST_NOTIFICATION_ID}));
  assert.equal(isTempoNotification({id:3}), false);
  assert.equal(isTempoNotification({id:'100000001'}), false);
});
