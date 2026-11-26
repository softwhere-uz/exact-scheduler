import { describe, expect, test } from 'bun:test';
import { addDays, fromCalendarEvents, localDay, localMinute, schedulerNames, toMarks, toSegments, weekInfo } from '../data/index.js';

const at = (s) => Date.parse(s);
const one = (r, o) => toSegments([{ id: 'a', title: 'A', ...r }], o);

describe('days and zones', () => {
  test('adds days across months, years and leap days', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(() => addDays('2026-02-30', 1)).toThrow(TypeError);
  });
  test('reads an instant in a zone, on both sides of a clock change', () => {
    const zone = { timeZone: 'America/New_York' };
    expect(localMinute(at('2026-03-08T06:59:00Z'), zone)).toBe(119);
    expect(localMinute(at('2026-03-08T07:00:00Z'), zone)).toBe(180);
    expect(localDay(at('2026-03-08T04:59:00Z'), zone)).toBe('2026-03-07');
    expect(localMinute(at('2026-03-08T05:00:00Z'), zone)).toBe(0);
  });
  test('reads an instant at a fixed offset', () => {
    expect(localDay(at('2026-11-24T20:00:00Z'), { utcOffset: 300 })).toBe('2026-11-25');
    expect(() => localDay(0, { utcOffset: 5000 })).toThrow(TypeError);
    expect(() => localDay(NaN)).toThrow(TypeError);
  });
});

describe('names', () => {
  test('English', () => {
    const n = schedulerNames('en-US');
    expect(n.months[9]).toBe('October');
    expect(n.weekdaysShort[0]).toBe('Sun');
    expect(n.firstDay).toBe(0);
    expect([n.monthTitle, n.dayTitle, n.dayShort]).toEqual(['{month} {year}', '{weekday}, {monthInDate} {day}', '{monthShort} {day}']);
    expect(n.hours.length).toBe(24);
    expect(schedulerNames('en-US', { hour12: false }).hours[13]).toBe('13:00');
  });
  test('a genitive month, a month as a number, other digits', () => {
    expect(schedulerNames('ru').monthsInDate[9]).toBe('октября');
    expect(schedulerNames('ru').months[9]).toBe('октябрь');
    expect(schedulerNames('zh').monthTitle).toBe('{year}年{monthNumber}月');
    expect(schedulerNames('uz').dayTitle).toContain('{day}-{monthInDate}');
    expect(schedulerNames('ar-EG').digits).toBe('٠١٢٣٤٥٦٧٨٩');
  });
  test('overrides win', () => {
    expect(schedulerNames('en-US', { firstDay: 1 }).firstDay).toBe(1);
  });
  test('week starts', () => {
    expect(['en-US', 'en-GB', 'uz-UZ', 'ar-EG'].map((l) => weekInfo(l).firstDay)).toEqual([0, 1, 1, 6]);
    expect(weekInfo('he-IL').weekend).toEqual([5, 6]);
  });
  test('week starts with no week data in the engine', () => {
    const own = Object.getOwnPropertyDescriptor(Intl.Locale.prototype, 'getWeekInfo');
    const info = Object.getOwnPropertyDescriptor(Intl.Locale.prototype, 'weekInfo');
    delete Intl.Locale.prototype.getWeekInfo;
    delete Intl.Locale.prototype.weekInfo;
    try {
      expect(['en-US', 'en-GB', 'uz-UZ', 'ar-EG', 'ar-AE', 'en-AU', 'is-IS', 'dv-MV'].map((l) => weekInfo(l).firstDay)).toEqual([0, 1, 1, 6, 1, 1, 0, 5]);
      expect(['fa-AF', 'fa-IR', 'hi-IN', 'he-IL', 'en-GB'].map((l) => weekInfo(l).weekend)).toEqual([[4, 5], [5], [0], [5, 6], [6, 0]]);
    } finally {
      if (own) Object.defineProperty(Intl.Locale.prototype, 'getWeekInfo', own);
      if (info) Object.defineProperty(Intl.Locale.prototype, 'weekInfo', info);
    }
  });
});

describe('toSegments', () => {
  test("dir is the title's own direction, from its first strong letter", () => {
    const dirOf = (title) => toSegments([{ id: 'a', title, start: '2026-11-24T09:00' }])[0].dir;
    expect(dirOf('Standup')).toBe('ltr');
    expect(dirOf('اجتماع')).toBe('rtl');
    expect(dirOf('שיחה')).toBe('rtl');
    expect(dirOf('12:00 اجتماع')).toBe('rtl');
    expect(dirOf('« Café »')).toBe('ltr');
    expect(dirOf('Встреча')).toBe('ltr');
    expect(dirOf('会议')).toBe('ltr');
    expect(dirOf('2026')).toBe('');
    expect(dirOf('')).toBe('');
  });
  test('an event in one day', () => {
    const [s] = one({ start: '2026-11-24T09:00', end: '2026-11-24T10:30' }, { locale: 'en-US' });
    expect(s).toMatchObject({ key: 'a@2026-11-24', allDay: false, startMinute: 540, endMinute: 630, lane: 0, lanes: 1, order: 0, before: false, after: false });
    expect(s.time.replace(/ /g, ' ')).toBe('9:00 AM – 10:30 AM');
  });
  test('ending at midnight stays on its own day', () => {
    const list = one({ start: '2026-11-24T22:00', end: '2026-11-25T00:00' });
    expect(list.map((s) => [s.day, s.endMinute])).toEqual([['2026-11-24', 1440]]);
  });
  test('across midnights: the whole middle day is an all-day segment', () => {
    const list = one({ start: '2026-11-24T22:00', end: '2026-11-26T01:00' });
    expect(list.map((s) => [s.day, s.allDay, s.startMinute, s.endMinute, s.before, s.after])).toEqual([
      ['2026-11-24', false, 1320, 1440, false, true], ['2026-11-25', true, 0, 1440, true, true], ['2026-11-26', false, 0, 60, true, false]]);
  });
  test('all-day ends are exclusive and default to one day', () => {
    expect(one({ start: '2026-11-24' }).map((s) => s.day)).toEqual(['2026-11-24']);
    expect(one({ start: '2026-11-24', end: '2026-11-26' }, { allDay: 'All day' }).map((s) => [s.day, s.time])).toEqual([['2026-11-24', 'All day'], ['2026-11-25', 'All day']]);
  });
  test('a window keeps only its days', () => {
    expect(one({ start: '2026-11-01', end: '2026-12-01' }, { from: '2026-11-10', to: '2026-11-12' }).length).toBe(3);
  });
  test('overlaps share lanes, a later event starts a new group', () => {
    const list = toSegments([
      { id: 'a', title: 'A', start: '2026-11-24T09:00', end: '2026-11-24T11:00' },
      { id: 'b', title: 'B', start: '2026-11-24T10:00', end: '2026-11-24T12:00' },
      { id: 'c', title: 'C', start: '2026-11-24T11:00', end: '2026-11-24T11:30' },
      { id: 'd', title: 'D', start: '2026-11-24T12:00', end: '2026-11-24T13:00' },
    ]);
    expect(list.map((s) => [s.id, s.lane, s.lanes])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 0, 1]]);
  });
  test('no two overlapping events ever share a lane', () => {
    let seed = 7;
    const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    const hhmm = (m) => `2026-11-24T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    for (let round = 0; round < 50; round++) {
      const records = Array.from({ length: 20 }, (_, i) => { const s = rand(1300); return { id: `${i}`, title: '', start: hhmm(s), end: hhmm(s + rand(130)) }; });
      const list = toSegments(records);
      for (const x of list) for (const y of list) {
        if (x === y || x.lane !== y.lane) continue;
        const end = (s) => Math.max(s.endMinute, s.startMinute + 30);
        expect(x.startMinute >= end(y) || y.startMinute >= end(x)).toBe(true);
      }
      for (const x of list) expect(x.lane).toBeLessThan(x.lanes);
    }
  });
  test('refuses what is wrong, by name', () => {
    expect(() => one({ start: '2026-11-24T10:00', end: '2026-11-24T09:00' })).toThrow('ends before it starts');
    expect(() => one({ start: 'soon' })).toThrow("record a's start");
    expect(() => one({ start: '2026-11-24T25:00' })).toThrow('no such time');
    expect(() => toSegments([{ id: '' }])).toThrow('non-empty string id');
    expect(() => one({ start: '2000-01-01', end: '2020-01-01' })).toThrow('longer than');
  });
});

test('marks are one dot a tint', () => {
  const list = toSegments(['', '', '-exact-system-red'].map((tint, i) => ({ id: `${i}`, title: '', start: '2026-11-24', tint })));
  expect(toMarks(list, { label: (n) => `${n} events` })).toEqual([{ day: '2026-11-24', tints: ['', '-exact-system-red'], label: '3 events' }]);
});

test("@exact/calendar's events become records", () => {
  const list = fromCalendarEvents([
    { id: '1', title: 'All', start: '2026-11-24T00:00:00', duration: 'P2D', showWithoutTime: true },
    { id: '2', title: 'Float', start: '2026-11-24T23:30:00', duration: 'PT1H', showWithoutTime: false, location: 'Room' },
    { id: '3', title: 'Utc', start: '2026-11-24T09:00:00', duration: 'PT1H', showWithoutTime: false, utcStart: 1000, utcEnd: 2000 },
    { id: '4', title: 'Off', start: '2026-11-24T09:00:00', duration: 'PT1H', showWithoutTime: false, status: 'cancelled' },
  ]);
  expect(list.map((r) => [r.id, r.start, r.end, r.detail])).toEqual([
    ['1', '2026-11-24', '2026-11-26', ''], ['2', '2026-11-24T23:30', '2026-11-25T00:30', 'Room'], ['3', 1000, 2000, '']]);
});
