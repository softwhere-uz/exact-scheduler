# Changelog

All notable changes to this package are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-06

The first npm release.

### Verified

On Exact `f7788c9e6` (2026-12-04), with no change to the package:

- iOS: run on an iPhone 12 (iOS 27.2.1), a development build made on Linux: a picked day and its rows, a
  swipe that turned the month, the week timeline and the agenda.
- Android: run on an API 35 emulator (x86_64) by hand: a picked day, the week, the agenda in dark, a swipe.
- Web: `bun exact.mjs verify`, 13 of 13 tests, `contract verify` 0 findings. The compiler now warns
  `lower-list-beside-fixed` for the title bar over the timeline and month schedule (advice; see the README).
- Linux: 13 of 13 tests headless.
- macOS and Windows: not built, not run.
- The example's app.json accepts the edge-cut row findings of the web check, with the reason.
- README: screenshots from iPhone, Android, the web and Linux, and `bun add exact-scheduler`.

### Fixed

- In a week or any timeline of two days or more, an event that shares its time with another kept breaking its title
  between letters, so a narrow one stood one letter a line ("D", "e", "s", …). It now keeps its title to one line,
  cut short. Its button's label still says the whole title, time and place.
- A title that reads the other way from the page (an English title in an Arabic week, or the reverse) lost its start
  when cut short: "Standup" showed as "…tand". Chips and timeline events now draw a title in its own direction, at
  the view's start side, so the start shows.

### Added

- `SchedulerSegment.dir`: the title's own direction, `"ltr"`, `"rtl"`, or `""` for the view's, from its first strong
  letter. `toSegments` fills it in. A segment an app writes by hand needs the field too (`""` keeps the view's).

### Changed

- The example is built and tested against Exact `main` at `e2a98fb3`, and builds for iOS too (app.json now names the
  iOS host). Its day rows show an event's title and time as two lines, so neither runs into the other right to left.
- With Exact `e2a98fb3`, all 13 example tests pass on the Linux host (the picker test whose last day is past ran on
  the web only before) and all 13 on the Android emulator's headless host (the wide-window one included).

## Before the first npm release (2026-11-24)

### Added

- `MonthCalendar`: a month grid with marked dates (up to three dots), chosen days, a range band, today, week
  numbers, neighbouring months' days, and a year of months behind its title.
- `DatePicker` and `DateRangePicker`, which turn their own pages. A range can be limited in length and never spans a
  day the rules refuse.
- `MonthSchedule`: a month with events written in its days, for wide windows.
- `DayTimeline`, `WeekTimeline` and `Timeline` (any number of days from 1 to 7): hours, an all-day row, overlapping
  events side by side, a line at the time now, and pressable free hours.
- `Agenda`: a virtualized list of days and their events that opens at a day you give.
- `SchedulerRules`: first and last day, disabled days and disabled weekdays, obeyed by every view.
- Arrows, swipes and the keyboard turn pages, mirrored right to left. Page motion stops under reduced motion.
- Date functions in Contract (`addDays`, `addMonths`, `startOfWeek`, `weekNumberOf`, `monthDays` and others) and
  title functions (`monthTitle`, `dayTitle`, `dayShort`, `weekTitle`).
- `exact-scheduler/data` for `app.ts`: `schedulerNames` (month and weekday names, patterns, digits, hours and the
  week's first day, from Intl), `toSegments` (events per day, with lanes), `toMarks`, `fromCalendarEvents` (for
  `@exact/calendar`) and zone helpers, with types and unit tests.
- An example app (`example/`) with Contract tests.
