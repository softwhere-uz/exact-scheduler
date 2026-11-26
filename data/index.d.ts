// Types for exact-scheduler/data. See index.js for each function's contract.

/** Milliseconds since the epoch, a local "YYYY-MM-DD", or a local "YYYY-MM-DDTHH:MM[:SS]". */
export type SchedulerInstant = number | string;

export interface SchedulerRecord {
  id: string;
  title: string;
  start: SchedulerInstant;
  /** Exclusive. Left out: a whole day when all-day, else 30 minutes. */
  end?: SchedulerInstant;
  allDay?: boolean;
  detail?: string;
  /** A Contract colour; "" is the accent. */
  tint?: string;
}

export interface SchedulerSegment {
  key: string; id: string; day: string; title: string;
  /** The title's own direction, from its first strong letter: "ltr", "rtl", or "" when it has no letter. */
  dir: '' | 'ltr' | 'rtl';
  detail: string; tint: string;
  allDay: boolean; startMinute: number; endMinute: number; lane: number; lanes: number;
  order: number; before: boolean; after: boolean; time: string;
}

export interface SchedulerMark { day: string; tints: string[]; label: string }

export interface SchedulerNames {
  locale: string;
  months: string[]; monthsShort: string[]; monthsInDate: string[];
  weekdays: string[]; weekdaysShort: string[]; weekdaysNarrow: string[];
  firstDay: number; weekend: number[]; digits: string; hours: string[];
  monthTitle: string; dayTitle: string; dayShort: string;
}

export interface ZoneOptions {
  /** IANA zone; wins over utcOffset. */
  timeZone?: string;
  /** Minutes east of UTC. */
  utcOffset?: number;
}

export interface SegmentOptions extends ZoneOptions {
  /** First and last day kept, inclusive. */
  from?: string;
  to?: string;
  locale?: string;
  hour12?: boolean;
  /** The words for an all-day event's time. */
  allDay?: string;
  /** The least minutes an event takes when lanes are laid out (default 30). */
  minMinutes?: number;
}

/** The fields of @exact/calendar's CalendarEvent that are read. */
export interface CalendarEventLike {
  id?: string | null; uid?: string | null; title: string; start: string; duration: string;
  showWithoutTime: boolean; location?: string | null; status?: string | null; recurrenceId?: string | null;
  utcStart?: number | null; utcEnd?: number | null; timeZone?: string | null;
}

export declare function schedulerNames(locale: string, overrides?: Partial<SchedulerNames> & { hour12?: boolean }): SchedulerNames;
export declare function weekInfo(locale: string): { firstDay: number; weekend: number[] };
export declare function toSegments(records: SchedulerRecord[], options?: SegmentOptions): SchedulerSegment[];
export declare function toMarks(segments: SchedulerSegment[], options?: { max?: number; label?: (count: number, day: string) => string }): SchedulerMark[];
export declare function fromCalendarEvents(events: CalendarEventLike[], options?: { tint?: string }): SchedulerRecord[];
export declare function localDay(at: number, zone?: ZoneOptions): string;
export declare function localMinute(at: number, zone?: ZoneOptions): number;
export declare function addDays(day: string, n: number): string;
