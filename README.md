# exact-scheduler

Calendar and scheduler views for [Expo Exact](https://github.com/expo/exact), written in Contract alone, with no native code. Every Exact host draws them: Android, iOS, macOS, the web, Windows and Linux.

[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

The package has:

- **Views:** `MonthCalendar`, `MonthSchedule`, `DayTimeline`, `WeekTimeline`, `Timeline`, `Agenda`.
- **Pickers:** `DatePicker`, `DateRangePicker`.
- **`exact-scheduler/data`**, for `app.ts`: locale names from Intl, and your events turned into what the views draw.

## Features

- **Locale.** Month and weekday names, title patterns, the week's first day, the weekend, digits and hour labels are one `SchedulerNames` record. `schedulerNames(locale)` makes it with Intl, or you supply your own.
- **No words of its own.** Every label comes from your `SchedulerStrings`.
- **Rules.** First and last day, disabled days and disabled weekdays. The first and last day also stop the arrows, swipes and keys.
- **Navigation.** Arrows, a sideways swipe (from an event or a day too) and the keyboard. Your app holds the date shown and gets asked to change it.
- **Events.** Overlapping events share a column's width. Events over midnight are split by day. All-day events have their own row.
- **Accessibility.** The month is a `grid` with one Tab stop; every day is labelled with its full date, today, range ends, unavailability and your mark's words. Events are buttons labelled with title, time and place. Titles are headings or labelled buttons. Day and week hours move with the arrows. Text in fixed cells is capped so that it stays in its cell at the largest text sizes.
- **Motion.** A page slides in from the side it was asked from, and the year of months fades in. Both stop under reduced motion.
- **Light and dark** through platform colour roles; the accent is the platform's or your `app.forma`'s.
- **Right to left.** The layout, arrows, swipes and keys mirror (pass `rtl`). An event's title keeps its own direction, so an English title in an Arabic week still shows its start.

It is not a calendar store: it keeps no events. It pairs with `@exact/calendar` through `fromCalendarEvents`, and does not depend on it. Recurring events are yours to expand, one record each. Dragging an event to move or resize it is not in 0.1.0.

## Platform support

What was run for 0.1.0, with the example on Exact `f7788c9e6` (`expo/exact` main, 2026-12-04):

| Platform | Status |
| --- | --- |
| iOS | **Run on an iPhone 12 (iOS 27.2.1)**, a development build made on Linux, driven through XCUITest: a day with events picked in the month (its rows listed under it), a swipe turned the month, the week timeline (with the phone's Monday week start) and the agenda. |
| Android | **Run on an API 35 emulator (x86_64)**, driven by hand through adb: a day picked, the week timeline with overlapping events side by side, the agenda in dark, and a real swipe that turned the month. Exact's own `test android` was not run: from WSL it could not drive this emulator, which runs on the Windows side. |
| Web | `bun exact.mjs verify`: the 13 Contract tests pass; light and dark at two widths, the accessibility tree, reload, the largest text size and `contract verify` (0 findings) are clean apart from the compiler warning below. Rows a scroller cuts at its edge are accepted in the example's app.json (`verify.accept`), with the reason. |
| Linux | The host builds and the 13 tests pass headless; the week was looked at in a screenshot. |
| macOS, Windows | Not built, not run. Nothing is specific to them. |

The package has no native code, so hosts that were not run draw the same Contract as those that were. That is an expectation, not a test.

**A compiler warning.** On `f7788c9e6`, `contract build` warns `lower-list-beside-fixed` for the title bar over the timeline and month schedule: on iOS a list stops at a bar holding text in a hard line, where a hand-built list scrolls under its bar. The bar (arrows and a title) stays put on purpose, as Calendar's does; the warning is advice and nothing fails.

| iPhone: a picked day | iPhone: the week | Android: the week | Android: the agenda, dark |
| --- | --- | --- | --- |
| <img src=\"docs/screenshots/ios-month.png\" width=\"200\"> | <img src=\"docs/screenshots/ios-week.png\" width=\"200\"> | <img src=\"docs/screenshots/android-week.png\" width=\"200\"> | <img src=\"docs/screenshots/android-agenda-dark.png\" width=\"200\"> |

| Web | Linux (headless) |
| --- | --- |
| <img src=\"docs/screenshots/web.png\" width=\"200\"> | <img src=\"docs/screenshots/linux-week.png\" width=\"200\"> |

**Locales without Intl data.** Exact's Android engine and its Linux development host still carried English data only at `e2a98fb3`: an Arabic example shows English month names there. `schedulerNames('ru').locale` then says `en`, which tells you to pass your own names: `schedulerNames('ru', { months: […], … })`.

## Compatibility

| exact-scheduler | Exact |
| --- | --- |
| 0.1.x | `expo/exact` main at `f7788c9e6` (December 2026). Written on `82be4bdc`; the moves to `e2a98fb3` and `f7788c9e6` needed no change to the package. |

Exact has no releases yet, so the package names the commit it was tested on. A later `main` will probably work, but only `f7788c9e6` was tested for this release.

## Installation

```sh
bun add exact-scheduler
```

## Quick start

`app.ts`:

```ts
import type { Answer, Result, Sources } from './app.contract.d.ts';
import { schedulerNames, toMarks, toSegments } from 'exact-scheduler/data';

export const grants = '';

const EVENTS = [
  { id: '1', title: 'Standup', detail: 'Room 2', start: '2026-11-24T09:30', end: '2026-11-24T10:00' },
  { id: '2', title: 'Trip', start: '2026-11-26', end: '2026-11-29', tint: '-exact-system-teal' },
];

const sources: Sources = {
  names: ([locale]): Result<'names'> => schedulerNames(locale),
  events: ([locale, timeZone, allDay]): Result<'events'> => {
    const segments = toSegments(EVENTS, { locale, timeZone, allDay });
    return { segments, marks: toMarks(segments) };
  },
};
export const answer: Answer = (source, args, store, storage, native) => sources[source](args, store, storage, native);
```

`app.contract`:

```contract
use MonthCalendar, SchedulerSegment, SchedulerMark, SchedulerNames, SchedulerStrings, SchedulerRange, anyDay from "exact-scheduler"

shape Time
  epochAtZero: number
  utcOffset: number
  formatLocale: string
  timeZone: string
shape Events
  segments: SchedulerSegment[]
  marks: SchedulerMark[]

component App
  resource time = exactTime() as shape Time
  resource names = names(time.formatLocale) as shape SchedulerNames
  resource events = events(time.formatLocale, time.timeZone, t("allDay")) as shape Events
  state day = ""
  state month = ""
  derive today = formatDate(time.epochAtZero, time.utcOffset, "iso")
  derive strings = SchedulerStrings(previousMonth=t("previousMonth"), nextMonth=t("nextMonth"), previousYear=t("previousYear"), nextYear=t("nextYear"), previousWeek=t("previousWeek"), nextWeek=t("nextWeek"), previousDay=t("previousDay"), nextDay=t("nextDay"), chooseMonth=t("chooseMonth"), today=t("today"), allDay=t("allDay"), week=t("week"), more="+{count}", noEvents=t("noEvents"), now=t("now"), rangeStart=t("rangeStart"), rangeEnd=t("rangeEnd"), unavailable=t("unavailable"), loading=t("loading"))
  action pick(d: string)
    day = d
  action show(d: string)
    month = d
  view
    main padding=16
      if current(names)
        MonthCalendar(id="cal", month=(month == "" ? today : month), today=today, selected=[day], range=SchedulerRange(start="", end=""), marks=events.marks, rules=anyDay(), names=names, strings=strings, label=t("calendar"), weekNumbers=false, outsideDays=true, rtl=false, pick=pick, turnTo=show)
```

Show the views once the names have arrived (`current(names)`). `example/strings/en.json` holds every word, and `example/strings/ar.json` an Arabic table.

## Days and times

A day is a text key, `"2026-11-24"`, in your app's own zone; keys compare in date order. A time of day is minutes since that day's midnight on the wall clock.

## Views

Every prop is required (Contract has no default props). These are shared:

| Prop | Type | What it is |
| --- | --- | --- |
| `id` | `string` | The prefix of every `testId` and element id inside. Unique on the screen. |
| `today` | `string` | Today's key. |
| `names` | `SchedulerNames` | The locale's names. |
| `strings` | `SchedulerStrings` | Your words. |
| `rules` | `SchedulerRules` | Which days may be chosen; `anyDay()` for all. |
| `label` | `string` | What a screen reader calls the calendar. |
| `rtl` | `bool` | Your app lays out right to left: swaps Left and Right, swipes and lanes. |
| `turnTo` | `action` | Hears the day (a key) of the page the person asked for. Store it and pass it back. |

### `MonthCalendar`

```contract
MonthCalendar(id, month, today, selected, range, marks, rules, names, strings, label, weekNumbers, outsideDays, rtl, pick, turnTo)
```

| Prop | Type | What it is |
| --- | --- | --- |
| `month` | `string` | Any day of the month shown. |
| `selected` | `string[]` | Chosen days; several for a multiple choice. |
| `range` | `SchedulerRange` | A band from `start` to `end`; both `""` for none. |
| `marks` | `SchedulerMark[]` | Dots under days. |
| `weekNumbers` | `bool` | ISO week numbers at the start of each row. |
| `outsideDays` | `bool` | Shows the neighbouring months' days. Pressing one turns the page as well. |
| `pick` | `action` | Hears the day pressed. Never a day the rules refuse. |
| `turnTo` | `action` | Hears the first day of the month asked for. |

Pressing the title opens a year of months. Keyboard: arrows by day and week, Home and End to the week's ends, Page Up and Page Down by month, Enter or Space presses.

### `DatePicker`, `DateRangePicker`

```contract
DatePicker(id, value, today, marks, rules, names, strings, label, rtl, change)
DateRangePicker(id, value, today, marks, rules, maxDays, names, strings, label, rtl, change)
```

| Prop | Type | What it is |
| --- | --- | --- |
| `value` | `string`, or `SchedulerRange` | The chosen day (`""` for none), or the range. They open on its month, else on today's (or the limit nearest to it). |
| `marks` | `SchedulerMark[]` | Dots under days. |
| `maxDays` | `number` | The longest range in days, both ends counted; 0 for no limit. |
| `change` | `action` | `DatePicker`: hears the day. `DateRangePicker`: hears a `SchedulerRange` at each press, first with `end` `""`, then with both. |

They remember the page they show. A press before the start, on the far side of a day the rules refuse, or past `maxDays` starts the range again. To put one in a sheet, place it in your route or `dialog`.

### `MonthSchedule`

```contract
MonthSchedule(id, month, today, segments, rules, names, strings, label, maxEvents, rtl, pick, pressEvent, turnTo)
```

| Prop | Type | What it is |
| --- | --- | --- |
| `segments` | `SchedulerSegment[]` | From `toSegments`. |
| `maxEvents` | `number` | Events shown per day before "+n". |
| `pick` | `action` | Hears the day whose number or "+n" was pressed. Rules limit its arrows, not this press. |
| `pressEvent` | `action` | Hears the event's `id`. |

For windows about 800 points and wider. On a phone use a `MonthCalendar` with dots.

### `DayTimeline`, `WeekTimeline`, `Timeline`

```contract
DayTimeline(id, day, today, nowMinute, segments, rules, names, strings, label, hourHeight, openHour, slots, rtl, pressEvent, pressSlot, pickDay, turnTo)
WeekTimeline(… the same …)
Timeline(id, from, days, today, nowMinute, … the rest as above …)
```

| Prop | Type | What it is |
| --- | --- | --- |
| `day` | `string` | The day, or any day of the week (shown from `names.firstDay`). |
| `from`, `days` | `string`, `number` | `Timeline`: the first day and how many, 1 to 7 (3 suits a phone). |
| `nowMinute` | `number` | Minutes since midnight of the line across today; -1 for none. Tick it from your app. |
| `segments` | `SchedulerSegment[]` | From `toSegments`. |
| `hourHeight` | `number` | Points an hour takes; 48 or more. |
| `openHour` | `number` | The hour at the top when it opens. |
| `slots` | `bool` | Makes each hour no event touches a button. |
| `pressEvent` | `action` | Hears the event's `id`. |
| `pressSlot` | `action` | Hears the day and the minute (`hour * 60`). Not for a day the rules refuse. |
| `pickDay` | `action` | Hears the day whose heading was pressed (two days or more). |
| `turnTo` | `action` | Hears the new first day. |

They fill the height they are given (`flex=1`), and scroll inside it. An event shorter than 24 points is drawn 24 points tall. With two days or more, an event that shares its time with another shows its title on one line, cut short; its button's label still says the whole title, time and place. With `days` between 2 and 6, the arrows are labelled `previousWeek` and `nextWeek`: give them words that fit.

### `Agenda`

```contract
Agenda(id, segments, from, today, names, strings, label, loading, pressEvent)
```

| Prop | Type | What it is |
| --- | --- | --- |
| `from` | `string` | The day it opens at, or the first after it with events. Changing it scrolls there. |
| `loading` | `bool` | Shows `strings.loading` and a spinner. |
| `pressEvent` | `action` | Hears the event's `id`. |

It is a virtualized list that fills the height it is given. Its list's id is always `scheduler-agenda`, because a virtualized scroll target must be a literal id: one agenda on a screen.

## Records

| Shape | Fields |
| --- | --- |
| `SchedulerSegment` | One event on one day: `key` (`id@day`), `id`, `day`, `title`, `dir` (the title's own direction, `"ltr"`, `"rtl"`, or `""` for the view's: a title cut short keeps its start in a page written the other way), `detail`, `tint` (a colour, `""` the accent), `allDay`, `startMinute`, `endMinute`, `lane`, `lanes`, `order` (its place in the day, from 0), `before` and `after` (it goes on from or into another day), `time` |
| `SchedulerMark` | `day`, `tints` (a dot each), `label` (heard after the date) |
| `SchedulerRules` | `minDay`, `maxDay` (`""` for none), `disabledDays`, `disabledWeekdays` (0 Sunday) |
| `SchedulerRange` | `start`, `end` (both in it; `""` not chosen) |
| `SchedulerNames` | `locale`, `months`, `monthsShort`, `monthsInDate` (as written beside a day: "24 ноября"), `weekdays`, `weekdaysShort`, `weekdaysNarrow` (from Sunday), `firstDay`, `weekend` (0 Sunday), `digits` (ten characters), `hours` (24 labels), `monthTitle`, `dayTitle`, `dayShort` (patterns of `{month}`, `{year}`, `{weekday}`, `{day}`, `{monthInDate}`, `{monthShort}`, `{monthNumber}`) |
| `SchedulerStrings` | `previousMonth`, `nextMonth`, `previousYear`, `nextYear`, `previousWeek`, `nextWeek`, `previousDay`, `nextDay`, `chooseMonth`, `today`, `allDay`, `week`, `more` (holds `{count}`), `noEvents`, `now`, `rangeStart`, `rangeEnd`, `unavailable`, `loading` |

## Contract functions

| Function | Returns |
| --- | --- |
| `addDays(day, n)`, `addMonths(day, n)` | a day; `addMonths` keeps the date or takes the month's last day |
| `dayNumber(day)`, `dayKeyOf(n)` | days since 1970-01-01, and back |
| `monthOf(day)`, `yearOf(day)`, `monthIndexOf(day)`, `dateOf(day)` | `"2026-11"`, the year, the month from 0, the date |
| `weekdayOf(day)`, `startOfWeek(day, firstDay)`, `weekNumberOf(day)` | 0 Sunday; the week's first day; the ISO week |
| `daysInMonth(day)`, `monthDays(month, firstDay)` | a count; the grid's days in whole weeks |
| `anyDay()`, `dayAllowed(rules, day)`, `monthAllowed(rules, month)` | rules, and what they say |
| `nextRange(range, day, rules, maxDays)`, `inRange(range, day)` | the range after a press; whether a day is in it |
| `monthTitle`, `dayTitle`, `dayShort` `(names, day)`, `weekTitle(names, from, days)` | titles |
| `dayWords(names, day, extras)`, `localDigits(digits, n)` | a spoken day; a number in the locale's digits |

## `exact-scheduler/data`

Pure functions with no clock, network or storage. Types are in `data/index.d.ts`.

| Export | What it is |
| --- | --- |
| `schedulerNames(locale, overrides?)` | `SchedulerNames` from the engine's Intl. `overrides` replaces any field, and takes `hour12`. Pass Exact's `exactTime().formatLocale` to follow the device's hour cycle. |
| `toSegments(records, options?)` | Your events as segments, sorted, with lanes. A record is `{ id, title, start, end?, allDay?, detail?, tint? }`; `start` and `end` are milliseconds, `"YYYY-MM-DD"` or `"YYYY-MM-DDTHH:MM"` (local). `end` is exclusive, as in iCalendar; left out, it is a whole day or 30 minutes. Options: `timeZone` or `utcOffset` (for milliseconds), `from` and `to` (days kept), `locale`, `hour12`, `allDay` (the words), `minMinutes` (30). A wrong record throws, naming it. |
| `toMarks(segments, { max?, label? })` | Marks: one dot per tint, up to `max` (3), and `label(count, day)`. |
| `fromCalendarEvents(events, { tint? })` | `@exact/calendar` events as records; cancelled ones left out. |
| `weekInfo(locale)` | `{ firstDay, weekend }`, from Intl or CLDR's table. |
| `localDay(ms, zone?)`, `localMinute(ms, zone?)`, `addDays(day, n)` | day and minute in a zone; a day moved |

## Test ids

With `id="cal"`: `cal`, `cal-bar`, `cal-previous`, `cal-title`, `cal-next`; months `cal-grid`, `cal-day-<day>`, `cal-months`, `cal-month-<1…12>`; schedules `cal-cell-<day>`, `cal-event-<key>`, `cal-more-<day>`; timelines `cal-head-<day>`, `cal-all-day`, `cal-scroll`, `cal-hours`, `cal-column-<day>`, `cal-event-<key>`, `cal-slot-<day>-<hour>`, `cal-now`; agendas `cal-list`, `cal-title-<day>`, `cal-event-<key>`, `cal-empty`, `cal-loading`.

## Example

```sh
cd example
bun tools/pack-package.mjs   # after every edit to the package
bun exact.mjs verify         # tests, light and dark, two widths, accessibility, reload, large text
bun exact.mjs web            # a live URL
```

`bun test test/` in the package's root runs the data helpers' tests.

## License

MIT, © softwhere.uz. See [LICENSE](./LICENSE).
