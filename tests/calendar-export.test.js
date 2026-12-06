import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCalendar, exportCalendar } from '../src/calendar-export.js';

const reminder = patch => ({ id:'water', title:'Su iç', type:'water', enabled:true, mode:'daily', time:'09:15', ...patch });
const unfolded = ics => ics.replace(/\r\n[ \t]/g, '');
const events = ics => unfolded(ics).split('BEGIN:VEVENT\r\n').slice(1).map(block => block.split('END:VEVENT')[0]);
const prop = (event, name) => event.split('\r\n').find(line => line.startsWith(`${name}:`))?.slice(name.length + 1);

test('daily exports the next local wall-clock time with a UTC creation stamp and a display alarm', () => {
  const now = new Date(2026,10,29,10,0,0);
  const [event] = events(buildCalendar([reminder({})], now));
  assert.equal(prop(event,'DTSTART'),'20261130T091500');
  assert.equal(prop(event,'DTSTAMP'),now.toISOString().replace(/[-:]/g,'').replace('.000',''));
  assert.equal(prop(event,'RRULE'),'FREQ=DAILY');
  assert.equal(prop(event,'DURATION'),'PT5M');
  assert.match(event,/BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:PT0S\r\n/);
  const [laterToday] = events(buildCalendar([reminder({time:'10:01'})],now));
  assert.equal(prop(laterToday,'DTSTART'),'20261129T100100');
});

test('hourly exports one daily event per hour and UIDs survive title/time changes and reordering', () => {
  const now = new Date(2026,10,29,9,0,0);
  const list=events(buildCalendar([reminder({mode:'hourly',startHour:8,endHour:10})],now));
  assert.equal(list.length,3);
  assert.deepEqual(list.map(e=>prop(e,'DTSTART')).sort(),['20261129T100000','20261130T080000','20261130T090000']);
  assert.ok(list.every(e=>prop(e,'RRULE')==='FREQ=DAILY'));
  const a=reminder({id:'a'}),b=reminder({id:'b',mode:'weekly',days:[1,5]});
  const first=events(buildCalendar([a,b],now)).map(e=>prop(e,'UID'));
  const second=events(buildCalendar([{...b,days:[5,1],title:'Yeni başlık'},{...a,time:'17:30'}],now)).map(e=>prop(e,'UID'));
  assert.deepEqual(first,second);
});

test('weekly events preserve Sunday/Monday mapping and advance to a matching weekday', () => {
  const now=new Date(2026,10,29,20); // Sunday evening, after the requested hour.
  const list=events(buildCalendar([reminder({mode:'weekly',days:[0,1],time:'18:30',type:'workout'})],now));
  const sunday=list.find(e=>prop(e,'RRULE').includes('BYDAY=SU'));
  const monday=list.find(e=>prop(e,'RRULE').includes('BYDAY=MO'));
  assert.equal(prop(sunday,'DTSTART'),'20261206T183000');
  assert.equal(prop(monday,'DTSTART'),'20261130T183000');
  assert.ok(list.every(e=>prop(e,'DURATION')==='PT1H'));
});

test('once preserves its exact instant while expired and disabled reminders are excluded', () => {
  const now=new Date(2026,10,29,12);
  const data=[
    reminder({mode:'once',date:'2026-12-01',time:'18:30'}),
    reminder({id:'past',mode:'once',date:'2026-11-29',time:'11:00'}),
    reminder({id:'disabled',enabled:false}),
  ];
  const list=events(buildCalendar(data,now));
  assert.equal(list.length,1);
  const date=new Date(2026,11,1,18,30);
  assert.equal(prop(list[0],'DTSTART'),date.toISOString().replace(/[-:]/g,'').replace('.000',''));
  assert.equal(prop(list[0],'RRULE'),undefined);
  assert.throws(()=>buildCalendar([data[1],data[2]],now),/Aktarılacak/);
});

test('UTF-8 folding preserves text and cannot inject new calendar components', () => {
  const title=`${'ç'.repeat(45)}${'💧'.repeat(8)}\nBEGIN:VEVENT\r\nSUMMARY:Kaçış; , \\ son`;
  const ics=buildCalendar([reminder({title})],new Date(2026,10,29,12));
  const physical=ics.split('\r\n');
  assert.ok(physical.every(line=>new TextEncoder().encode(line).length<=75));
  assert.ok(physical.some(line=>line.startsWith(' ')));
  assert.equal((ics.match(/^BEGIN:VEVENT\r?$/gm)||[]).length,1);
  const expected=title.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
  assert.equal(prop(events(ics)[0],'SUMMARY'),expected);
  assert.match(ics,/\r\nEND:VCALENDAR\r\n$/);
});

test('recurring dates skip a daylight-saving gap without shifting the chosen clock time', () => {
  const previous=process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
  process.env.TZ='America/New_York';
  try {
    const now=new Date(2026,2,7,12);
    assert.equal(now.getTimezoneOffset(),300);
    const [daily]=events(buildCalendar([reminder({time:'02:30'})],now));
    assert.equal(prop(daily,'DTSTART'),'20260309T023000');
    const [weekly]=events(buildCalendar([reminder({mode:'weekly',days:[0],time:'02:30'})],now));
    assert.equal(prop(weekly,'DTSTART'),'20260315T023000');
  } finally {process.env.TZ=previous;}
});

test('share returns a handoff rather than an imported-calendar claim and respects cancellation', async () => {
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  let shared;
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
    canShare:({files})=>files[0].name.endsWith('.ics'),
    share:async data=>{shared=data;},
  }});
  try {
    const result=await exportCalendar([reminder({mode:'hourly',startHour:8,endHour:9})]);
    assert.deepEqual(result,{method:'share',cancelled:false,count:2});
    assert.equal(events(await shared.files[0].text()).length,2);
    globalThis.navigator.share=async()=>{const error=new Error('User cancelled');error.name='AbortError';throw error;};
    assert.deepEqual(await exportCalendar([reminder({})]),{method:'share',cancelled:true,count:1});
  } finally {if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;}
});

