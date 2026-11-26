// exact-scheduler/data: the data side of exact-scheduler, for an app's data
// module (app.ts). Pure functions with no imports, clock, network or storage,
// so Exact's data runtime takes them on every platform. They name months and
// weekdays in a locale, and turn the app's records into the per-day segments
// (with overlap lanes already laid out) that the Contract views draw.
//
// Intl's `formatToParts` is not on Apple's engine, so nothing here uses it.

const DAY = 86400000;
const MINUTE = 60000;
const DAY_MINUTES = 1440;
const DEFAULT_EVENT_MINUTES = 30;
const DEFAULT_MIN_MINUTES = 30;
const DEFAULT_MARK_DOTS = 3;
const MAX_SPAN_DAYS = 3660;
const MAX_OFFSET = 1080;
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_TIME = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/;
const DURATION = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/;

// CLDR's week data for engines with no `getWeekInfo`: regions whose week
// starts on a day other than Monday, and whose weekend is not Saturday and
// Sunday. 0 is Sunday.
const SUNDAY_REGIONS = new Set('AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'.split(' '));
const SATURDAY_REGIONS = new Set('AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' '));
const LIKELY_REGION = { en: 'US', ar: 'EG', fa: 'IR', he: 'IL', hi: 'IN', ja: 'JP', ko: 'KR', pt: 'BR', th: 'TH', ur: 'PK', bn: 'BD', id: 'ID', ta: 'IN', te: 'IN' };
const FRIDAY_SATURDAY = new Set('BH DZ EG IL IQ JO KW LY OM QA SA SD SY YE'.split(' '));

const isFiniteNumber = (n) => typeof n === 'number' && Number.isFinite(n);
const text = (v) => (typeof v === 'string' ? v : '');
// A text's own direction, as HTML's dir="auto" finds it: its first strong letter's. Scripts written right to left
// give "rtl", any other letter "ltr", and a text with no letter "" (the view's).
const RIGHT_TO_LEFT = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Adlam}\p{Script=Hanifi_Rohingya}\p{Script=Yezidi}]/u;
const textDirection = (s) => {
  const letter = s.match(/\p{L}/u)?.[0];
  return letter === undefined ? '' : RIGHT_TO_LEFT.test(letter) ? 'rtl' : 'ltr';
};
const pad = (n) => String(n).padStart(2, '0');

// The whole-day index (days since 1970-01-01) of a real day key.
function dayIndex(day, who) {
  const m = typeof day === 'string' ? DAY_KEY.exec(day) : null;
  if (m) {
    const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (new Date(at).toISOString().slice(0, 10) === day) return at / DAY;
  }
  throw new TypeError(`${who}: "${day}" is not a YYYY-MM-DD day`);
}
const dayKey = (index) => new Date(index * DAY).toISOString().slice(0, 10);

/** A day `n` days after `day` (before, when negative). */
export function addDays(day, n) {
  if (!Number.isInteger(n)) throw new TypeError('addDays: n must be a whole number');
  return dayKey(dayIndex(day, 'addDays') + n);
}

// A zone as a function from an instant to its local wall time, in ms as if
// it were UTC. One formatter serves every call: making one is slow on Hermes.
function wallClock({ timeZone, utcOffset = 0 } = {}) {
  if (timeZone === undefined || timeZone === '') {
    if (!isFiniteNumber(utcOffset) || utcOffset < -MAX_OFFSET || utcOffset > MAX_OFFSET) throw new TypeError('exact-scheduler: utcOffset must be minutes east of UTC');
    return (at) => at + utcOffset * MINUTE;
  }
  if (typeof timeZone !== 'string') throw new TypeError('exact-scheduler: timeZone must be an IANA zone name');
  const f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  return (at) => {
    const [month, day, year, hour, minute] = f.format(new Date(at)).match(/\d+/g).map(Number);
    return Date.UTC(year, month - 1, day, hour % 24, minute);
  };
}

function checkInstant(at, who) {
  if (!isFiniteNumber(at)) throw new TypeError(`${who}: needs a finite number of milliseconds`);
}

/** The local day ("YYYY-MM-DD") of an instant. */
export function localDay(at, zone) {
  checkInstant(at, 'localDay');
  return dayKey(Math.floor(wallClock(zone)(at) / DAY));
}

/** The minutes since local midnight of an instant. */
export function localMinute(at, zone) {
  checkInstant(at, 'localMinute');
  const wall = wallClock(zone)(at);
  return Math.floor((wall - Math.floor(wall / DAY) * DAY) / MINUTE);
}

/** A locale's first day of the week and weekend days (0 is Sunday). */
export function weekInfo(locale) {
  const parsed = new Intl.Locale(locale);
  const info = typeof parsed.getWeekInfo === 'function' ? parsed.getWeekInfo() : parsed.weekInfo;
  if (info && isFiniteNumber(info.firstDay)) return { firstDay: info.firstDay % 7, weekend: info.weekend.map((d) => d % 7) };
  const region = parsed.region || LIKELY_REGION[parsed.language] || '';
  const firstDay = region === 'MV' ? 5 : SUNDAY_REGIONS.has(region) ? 0 : SATURDAY_REGIONS.has(region) ? 6 : 1;
  const weekend = FRIDAY_SATURDAY.has(region) ? [5, 6] : region === 'AF' ? [4, 5] : region === 'IR' ? [5] : region === 'IN' || region === 'UG' ? [0] : [6, 0];
  return { firstDay, weekend };
}

// A locale whose formatters write Latin digits, so a pattern's numbers can be
// found in what they print.
const latin = (locale) => new Intl.Locale(locale, { numberingSystem: 'latn', calendar: 'gregory' }).toString();

// Replaces the first of `find` in `s`, in either case (Uzbek writes "28-okt"
// but "Okt" alone); nothing when `find` is empty or absent.
function put(s, find, token) {
  const i = find === '' ? -1 : s.toLowerCase().indexOf(find.toLowerCase());
  return i === -1 ? s : `${s.slice(0, i)}${token}${s.slice(i + find.length)}`;
}

// The month's name as it is written beside a day ("14 марта"), from a date
// printed with only the day and the month. A locale that writes the month as
// a number there (Chinese, "3月14日") has no such name.
function monthBesideDay(format, at, alone) {
  const s = format.format(at);
  const digits = s.match(/\d+/g) ?? [];
  if (digits.length !== 1) return alone;
  const words = s.match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
  return words.reduce((longest, w) => (w.length > longest.length ? w : longest), '') || alone;
}

/**
 * Every name the views print for `locale`, from the engine's Intl: month and
 * weekday names, title patterns, digits, hour labels, and the week's first
 * day and weekend. `overrides` replaces any field with the app's own (and
 * takes `hour12`, for the hour labels).
 *
 * The `locale` of the answer is the one the engine had data for. Where that is not
 * the language asked for (Exact's Android engine carries English only), pass
 * the app's own names.
 */
export function schedulerNames(locale, overrides = {}) {
  const { hour12, ...own } = overrides;
  const tag = latin(locale);
  const fmt = (o) => new Intl.DateTimeFormat(tag, { timeZone: 'UTC', ...o });
  const monthDays = Array.from({ length: 12 }, (_, m) => Date.UTC(2026, m, 28));
  const weekDays = Array.from({ length: 7 }, (_, d) => Date.UTC(2026, 0, 4 + d)); // 2026-01-04 is a Sunday
  const list = (dates, f) => dates.map((at) => f.format(new Date(at)));
  const long = fmt({ month: 'long' });
  const months = list(monthDays, long);
  const monthsShort = list(monthDays, fmt({ month: 'short' }));
  const beside = fmt({ month: 'long', day: 'numeric' });
  const monthsInDate = monthDays.map((at, m) => monthBesideDay(beside, new Date(at), months[m]));
  const weekdays = list(weekDays, fmt({ weekday: 'long' }));
  const weekdaysShort = list(weekDays, fmt({ weekday: 'short' }));
  const october = new Date(monthDays[9]); // a Wednesday, the 28th: no number in it is another's
  const numbered = (s) => put(put(s, '28', '{day}'), '10', '{monthNumber}');
  const monthTitle = put(put(put(put(fmt({ month: 'long', year: 'numeric' }).format(october), '2026', '{year}'), months[9], '{month}'), monthsInDate[9], '{month}'), '10', '{monthNumber}');
  const dayTitle = numbered(put(put(put(fmt({ weekday: 'long', month: 'long', day: 'numeric' }).format(october), weekdays[3], '{weekday}'), monthsInDate[9], '{monthInDate}'), months[9], '{monthInDate}'));
  const dayShort = numbered(put(fmt({ month: 'short', day: 'numeric' }).format(october), monthsShort[9], '{monthShort}'));
  const hourFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', timeZone: 'UTC', ...(typeof hour12 === 'boolean' ? { hour12 } : {}) });
  const digitFormat = new Intl.NumberFormat(locale, { useGrouping: false });
  const derived = {
    locale: new Intl.DateTimeFormat(locale).resolvedOptions().locale,
    months, monthsShort, monthsInDate, weekdays, weekdaysShort,
    weekdaysNarrow: list(weekDays, fmt({ weekday: 'narrow' })),
    ...weekInfo(locale),
    digits: Array.from({ length: 10 }, (_, n) => digitFormat.format(n)).join(''),
    hours: Array.from({ length: 24 }, (_, h) => hourLabel(hourFormat, h, digitFormat.format(0))),
    monthTitle, dayTitle, dayShort,
  };
  return { ...derived, ...own };
}

// "9 AM", or "09:00" where the locale writes a bare hour ("9", "09").
function hourLabel(format, h, zero) {
  const s = format.format(new Date(Date.UTC(2026, 0, 1, h)));
  return /^\p{Nd}+$/u.test(s) ? `${s}:${zero}${zero}` : s;
}

// A record's start or end as wall time in ms, as if it were UTC.
function wallTime(value, wall, who) {
  if (isFiniteNumber(value)) return { at: wall(value), dateOnly: false };
  const m = typeof value === 'string' ? LOCAL_TIME.exec(value) : null;
  if (!m) throw new TypeError(`${who} must be milliseconds, "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM"`);
  const hours = Number(m[2] ?? 0), minutes = Number(m[3] ?? 0);
  if (hours > 24 || minutes > 59 || (hours === 24 && minutes > 0)) throw new TypeError(`${who}: "${value}" has no such time`);
  return { at: dayIndex(m[1], who) * DAY + (hours * 60 + minutes) * MINUTE, dateOnly: m[2] === undefined };
}

// A record as whole days (`first`..`last`) and minutes of its first and last.
function spanOf(r, i, wall) {
  if (r === null || typeof r !== 'object') throw new TypeError(`toSegments: record ${i} is not an object`);
  if (typeof r.id !== 'string' || r.id === '') throw new TypeError(`toSegments: record ${i} needs a non-empty string id`);
  const start = wallTime(r.start, wall, `toSegments: record ${r.id}'s start`);
  const allDay = r.allDay === true || (r.allDay === undefined && start.dateOnly);
  const from = allDay ? Math.floor(start.at / DAY) * DAY : start.at;
  const given = r.end === undefined || r.end === null ? from + (allDay ? DAY : DEFAULT_EVENT_MINUTES * MINUTE) : wallTime(r.end, wall, `toSegments: record ${r.id}'s end`).at;
  if (given < from) throw new RangeError(`toSegments: record ${r.id} ends before it starts`);
  const to = allDay ? Math.max(Math.ceil(given / DAY) * DAY, from + DAY) : given;
  const first = Math.floor(from / DAY);
  const last = Math.max(first, Math.ceil(to / DAY) - 1);
  if (last - first > MAX_SPAN_DAYS) throw new RangeError(`toSegments: record ${r.id} is longer than ${MAX_SPAN_DAYS} days`);
  return { r, allDay, from, to, first, last };
}

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// One day's segments in drawing order, with lanes: overlapping events share
// the column's width in as many lanes as their group needs.
function layOut(daySegments, minMinutes) {
  const sorted = [...daySegments].sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startMinute - b.startMinute || b.endMinute - a.endMinute || compare(a.title, b.title) || compare(a.id, b.id));
  const endOf = (s) => Math.max(s.endMinute, s.startMinute + minMinutes);
  const lanes = new Map();
  let group = [], laneEnds = [], groupEnd = -1;
  const close = () => {
    for (const s of group) lanes.set(s.key, { lane: lanes.get(s.key).lane, lanes: laneEnds.length });
    group = []; laneEnds = []; groupEnd = -1;
  };
  for (const s of sorted.filter((x) => !x.allDay)) {
    if (group.length > 0 && s.startMinute >= groupEnd) close();
    const free = laneEnds.findIndex((end) => end <= s.startMinute);
    const lane = free === -1 ? laneEnds.length : free;
    laneEnds = free === -1 ? [...laneEnds, endOf(s)] : laneEnds.map((end, i) => (i === lane ? endOf(s) : end));
    groupEnd = Math.max(groupEnd, endOf(s));
    group = [...group, s];
    lanes.set(s.key, { lane, lanes: 1 });
  }
  close();
  return sorted.map((s, order) => ({ ...s, order, ...(lanes.get(s.key) ?? { lane: 0, lanes: 1 }) }));
}

/**
 * The app's records as the segments the views draw: one for each day an event
 * touches, sorted by day, with lanes for overlaps and a time label. Ends are exclusive,
 * as in iCalendar: an event ending at midnight does not touch the next day,
 * and an all-day event on the 5th alone ends on the 6th. `allDay` defaults
 * to true for a date-only start. Give `from` and `to` to keep only the days
 * shown. Recurring events are the app's to expand, one record each.
 */
export function toSegments(records, options = {}) {
  if (!Array.isArray(records)) throw new TypeError('toSegments: records must be an array');
  const { from, to, locale, hour12, allDay = '', minMinutes = DEFAULT_MIN_MINUTES } = options;
  if (!isFiniteNumber(minMinutes) || minMinutes < 0) throw new TypeError('toSegments: options.minMinutes must be a number of minutes');
  const wall = wallClock(options);
  const low = from === undefined ? -Infinity : dayIndex(from, 'toSegments');
  const high = to === undefined ? Infinity : dayIndex(to, 'toSegments');
  const format = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC', ...(typeof hour12 === 'boolean' ? { hour12 } : {}) });
  const clock = (at) => format.format(new Date(at));
  const byDay = new Map();
  records.map((r, i) => spanOf(r, i, wall)).forEach((span) => {
    const { r, first, last } = span;
    for (let d = Math.max(first, low); d <= Math.min(last, high); d++) {
      const startMinute = d === first ? (span.from - d * DAY) / MINUTE : 0;
      const endMinute = d === last ? (span.to - d * DAY) / MINUTE : DAY_MINUTES;
      const whole = span.allDay || (startMinute === 0 && endMinute === DAY_MINUTES && first !== last);
      const time = whole ? allDay : first === last ? (span.to > span.from ? `${clock(span.from)} – ${clock(span.to)}` : clock(span.from)) : d === first ? clock(span.from) : `– ${clock(span.to)}`;
      const day = dayKey(d);
      const segment = {
        key: `${r.id}@${day}`, id: r.id, day, title: text(r.title), dir: textDirection(text(r.title)), detail: text(r.detail), tint: text(r.tint),
        allDay: whole, startMinute: Math.floor(startMinute), endMinute: Math.ceil(endMinute), before: d > first, after: d < last, time,
      };
      byDay.set(day, [...(byDay.get(day) ?? []), segment]);
    }
  });
  return [...byDay.keys()].sort().flatMap((day) => layOut(byDay.get(day), minMinutes));
}

/**
 * Marks for `MonthCalendar` from segments: up to `max` dots a day (default
 * 3), one for each different tint, and what a screen reader hears after the date
 * (`label(count, day)`, the app's words).
 */
export function toMarks(segments, { max = DEFAULT_MARK_DOTS, label = () => '' } = {}) {
  const days = new Map();
  for (const s of segments) days.set(s.day, [...(days.get(s.day) ?? []), s]);
  return [...days].map(([day, list]) => ({ day, tints: [...new Set(list.map((s) => s.tint))].slice(0, max), label: label(list.length, day) }));
}

// An ISO 8601 duration as JSCalendar writes it, in minutes.
function durationMinutes(duration, who) {
  const m = DURATION.exec(duration);
  if (!m) throw new TypeError(`${who}: "${duration}" is not a duration`);
  const [weeks, days, hours, minutes, seconds] = m.slice(1).map((n) => Number(n ?? 0));
  return (weeks * 7 + days) * DAY_MINUTES + hours * 60 + minutes + Math.ceil(seconds / 60);
}

/**
 * `@exact/calendar`'s events as records for `toSegments`. Cancelled events
 * are left out. An event with instants (`utcStart`, `utcEnd`) is placed in
 * the zone `toSegments` is given; a floating one by its own local start.
 */
export function fromCalendarEvents(events, { tint = '' } = {}) {
  if (!Array.isArray(events)) throw new TypeError('fromCalendarEvents: events must be an array');
  return events.filter((e) => e.status !== 'cancelled').map((e, i) => {
    const base = e.id ?? e.uid ?? `event-${i}`;
    const shared = { id: e.recurrenceId ? `${base}/${e.recurrenceId}` : base, title: text(e.title), detail: text(e.location), tint };
    const local = `${e.start}`.slice(0, 16);
    const minutes = durationMinutes(e.duration, `fromCalendarEvents: event ${shared.id}`);
    if (e.showWithoutTime) return { ...shared, allDay: true, start: local.slice(0, 10), end: addDays(local.slice(0, 10), Math.max(1, Math.ceil(minutes / DAY_MINUTES))) };
    if (isFiniteNumber(e.utcStart) && isFiniteNumber(e.utcEnd)) return { ...shared, allDay: false, start: e.utcStart, end: e.utcEnd };
    const m = LOCAL_TIME.exec(local);
    if (!m) throw new TypeError(`fromCalendarEvents: event ${shared.id} has no such start "${e.start}"`);
    const end = dayIndex(m[1], 'fromCalendarEvents') * DAY + (Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + minutes) * MINUTE;
    const iso = new Date(end).toISOString();
    return { ...shared, allDay: false, start: `${m[1]}T${pad(Number(m[2] ?? 0))}:${pad(Number(m[3] ?? 0))}`, end: iso.slice(0, 16) };
  });
}
