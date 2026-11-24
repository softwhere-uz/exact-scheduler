// The exact-scheduler example's data module: pretend events around the day of
// the launch, as segments and marks, and the names in the person's locale.
import type { Answer, Result, Sources } from './app.contract.d.ts';
import { addDays, fromCalendarEvents, schedulerNames, toMarks, toSegments, type SchedulerRecord } from 'exact-scheduler/data';

export const grants = '';

const at = (day: string, time: string) => `${day}T${time}`;

// Events placed by their distance from today, so every run has some.
function records(today: string): SchedulerRecord[] {
  const d = (n: number) => addDays(today, n);
  const daily = Array.from({ length: 41 }, (_, i) => i - 20).filter((n) => n % 3 === 0).map((n) => (
    { id: `standup${n}`, title: 'Standup', detail: 'Room 2', start: at(d(n), '09:30'), end: at(d(n), '10:00') }));
  return [
    ...daily,
    { id: 'design', title: 'Design review', detail: 'Studio', tint: '-exact-system-purple', start: at(d(0), '10:00'), end: at(d(0), '11:30') },
    { id: 'lunch', title: 'Lunch with Ada', detail: 'Corner café', tint: '-exact-system-green', start: at(d(0), '11:00'), end: at(d(0), '12:15') },
    { id: 'call', title: 'Call the garage', tint: '-exact-system-orange', start: at(d(0), '11:15'), end: at(d(0), '11:30') },
    { id: 'train', title: 'Night train', detail: 'Platform 4', tint: '-exact-system-indigo', start: at(d(1), '22:00'), end: at(d(2), '06:30') },
    { id: 'trip', title: 'Samarkand trip', detail: 'Hotel booked', tint: '-exact-system-teal', start: d(2), end: d(5) },
    { id: 'birthday', title: 'Grace’s birthday', tint: '-exact-system-pink', start: d(0) },
    { id: 'gym', title: 'Gym', tint: '-exact-system-green', start: at(d(-1), '18:00'), end: at(d(-1), '19:00') },
    // What @exact/calendar answers, read by fromCalendarEvents.
    ...fromCalendarEvents([{ id: 'dentist', title: 'Dentist', start: `${d(1)}T14:00:00`, duration: 'PT45M', showWithoutTime: false, location: 'Main street 5' }], { tint: '-exact-system-red' }),
  ];
}

const sources: Sources = {
  names: ([locale, resolved]): Result<'names'> => schedulerNames(resolved !== '' && !locale.startsWith(resolved) ? resolved : locale),
  agenda: ([today, locale, allDay, events]): Result<'agenda'> => {
    if (today === '') return { segments: [], marks: [] };
    const segments = toSegments(records(today), { locale, allDay });
    return { segments, marks: toMarks(segments, { label: (n) => events.replace('{count}', String(n)) }) };
  },
};
export const answer: Answer = (source, args, store, storage, native) => sources[source](args, store, storage, native);
