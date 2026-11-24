# Changelog

All notable changes to this package are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-11-24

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
