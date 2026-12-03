import * as Calendar from 'expo-calendar/legacy';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { taskMoment, toDateKey, type Task } from '@/data/model';
import { getCopy } from '@/i18n/translate';

const FILE_NAME = 'calendar.json';
const CALENDAR_TITLE = 'Shughuli';

type Links = {
  calendarId: string;
  account: string;
  /** Events Shughuli created, keyed by task id. */
  events: Record<string, string>;
  /** Device-calendar events already copied in, keyed by task id. Never written back. */
  imported?: Record<string, string>;
  googleAccount?: string;
  outlookAccount?: string;
  outlookCalendarId?: string;
};

export type GoogleScheduleItem = {
  id: string;
  title: string;
  start: string;
  end: string;
};

let writing: Promise<unknown> = Promise.resolve();

function enqueue<T>(job: () => Promise<T>) {
  const run = writing.then(job, job);
  writing = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function readCalendarLink() {
  return readLinks();
}

export async function calendarAccessGranted() {
  if (Platform.OS === 'web') return false;
  const permission = await Calendar.getCalendarPermissionsAsync();
  return permission.granted;
}

export async function connectGoogleCalendar(consent = false) {
  await ensureCalendarPermission(consent);
  const calendar = await ensureProviderCalendar(isGoogle, getCopy().addGoogleAccount);
  const account = calendar.ownerAccount || calendar.source?.name || 'Google';
  const current = (await readLinks()) ?? { calendarId: calendar.id, account, events: {} };
  current.calendarId = calendar.id;
  current.account = account;
  current.googleAccount = account;
  await writeLinks(current);
  return current;
}

export async function connectOutlookCalendar(consent = false) {
  await ensureCalendarPermission(consent);
  const calendar = await ensureProviderCalendar(isOutlook, getCopy().addOutlookAccount);
  const account = calendar.ownerAccount || calendar.source?.name || 'Outlook';
  const current = (await readLinks()) ?? { calendarId: calendar.id, account, events: {} };
  current.outlookAccount = account;
  current.outlookCalendarId = calendar.id;
  if (!current.googleAccount) {
    current.calendarId = calendar.id;
    current.account = account;
  }
  await writeLinks(current);
  return current;
}

async function ensureCalendarPermission(consent: boolean) {
  if (Platform.OS === 'web') {
    throw new Error(getCopy().googlePhoneOnly);
  }
  const existing = await Calendar.getCalendarPermissionsAsync();
  if (existing.granted) return;
  if (!consent) throw new Error(getCopy().agreeCalendar);
  const permission = await Calendar.requestCalendarPermissionsAsync();
  if (!permission.granted) throw new Error(getCopy().allowCalendar);
}

export async function pullGoogleEvents(save: (tasks: Task[]) => Promise<void>, existing: Task[] = []) {
  const links = await readLinks();
  if (!links || Platform.OS === 'web') return;
  const permission = await Calendar.getCalendarPermissionsAsync();
  if (!permission.granted) return;

  const calendars = await connectedCalendars(links);
  if (calendars.length === 0) return;

  const start = new Date();
  start.setFullYear(start.getFullYear() - 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setFullYear(end.getFullYear() + 1);
  end.setHours(23, 59, 59, 999);
  const known = new Set([...Object.values(links.events), ...Object.values(links.imported ?? {})]);
  const seen = new Set(existing.map(eventSlot));
  const events = await Calendar.getEventsAsync(
    calendars.map((calendar) => calendar.id),
    start,
    end,
  );
  const incoming: Task[] = [];
  const imported = (links.imported ??= {});

  events.forEach((event, index) => {
    if (!event.id || known.has(event.id)) return;
    const task = eventToTask(event, incoming.length + index);
    const slot = eventSlot(task);
    known.add(event.id);
    if (seen.has(slot)) return;
    seen.add(slot);
    imported[task.id] = event.id;
    incoming.push(task);
  });

  if (incoming.length > 0) await save(incoming);
  await writeLinks(links);
}

export async function syncAllTasks(tasks: Task[]) {
  if (Platform.OS === 'web') return;
  const links = await readLinks();
  if (!links) return;
  const permission = await Calendar.getCalendarPermissionsAsync();
  if (!permission.granted) return;
  for (const task of tasks) {
    await syncTaskToCalendar(task);
  }
}

export function syncTaskToCalendar(task: Task) {
  return enqueue(() => upsertTask(task));
}

export function removeTaskFromCalendar(taskId: string) {
  return enqueue(() => dropTask(taskId));
}

export function clearSyncedEvents() {
  return enqueue(async () => {
    const links = await readLinks();
    if (!links) return;
    for (const [taskId, eventId] of Object.entries(links.events)) {
      if (isImportedTask(taskId)) await deleteOwnedCopy(eventId);
      else await deleteEvent(eventId);
    }
    links.events = {};
    links.imported = {};
    await writeLinks(links);
  });
}

/** Drop Shughuli copies of events that originally came from Google or Outlook. */
export function releaseImportedCopies(taskIds: string[]) {
  return enqueue(async () => {
    const links = await readLinks();
    if (!links) return;
    let changed = false;
    for (const taskId of taskIds) {
      if (!isImportedTask(taskId)) continue;
      const eventId = links.events[taskId];
      if (!eventId) continue;
      await deleteOwnedCopy(eventId);
      delete links.events[taskId];
      changed = true;
    }
    if (changed) await writeLinks(links);
  });
}

/** Ids of repeated calendar imports. The earliest copy of each title and time is kept. */
export function duplicateImportedIds(tasks: Task[]) {
  const seen = new Set<string>();
  const drop: string[] = [];
  const imported = tasks.filter((task) => isImportedTask(task.id)).sort((left, right) => left.id.localeCompare(right.id));
  for (const task of imported) {
    const slot = eventSlot(task);
    if (seen.has(slot)) drop.push(task.id);
    else seen.add(slot);
  }
  return drop;
}

export async function googleEventsOn(date: Date): Promise<GoogleScheduleItem[]> {
  if (Platform.OS === 'web') return [];
  const links = await readLinks();
  if (!links) return [];
  const permission = await Calendar.getCalendarPermissionsAsync();
  if (!permission.granted) return [];

  const calendars = await connectedCalendars(links);
  if (calendars.length === 0) return [];
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
  const mirrored = new Set([...Object.values(links.events), ...Object.values(links.imported ?? {})]);
  const events = await Calendar.getEventsAsync(
    calendars.map((calendar) => calendar.id),
    start,
    end,
  );
  const seen = new Set<string>();
  return events
    .filter((event) => !mirrored.has(event.id))
    .map((event) => ({
      id: `google-${event.id}`,
      title: event.title || getCopy().untitled,
      start: clockFrom(event.startDate),
      end: clockFrom(event.endDate),
    }))
    .filter((item) => {
      const slot = `${item.title.trim().toLowerCase()}|${item.start}`;
      if (seen.has(slot)) return false;
      seen.add(slot);
      return true;
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}

async function upsertTask(task: Task) {
  const links = await readLinks();
  if (!links || Platform.OS === 'web') return;
  // Imported events already live on the phone calendar. Writing them again created the extra copies.
  if (isImportedTask(task.id) || links.imported?.[task.id]) return;
  if (!task.scheduled || task.status === 'done') {
    await dropTask(task.id, links);
    return;
  }

  const range = eventRange(task);
  const details = {
    title: task.title,
    startDate: range.start,
    endDate: range.end,
    notes: task.description.trim() || 'Scheduled in Shughuli',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    allDay: false,
  };
  const existingId = links.events[task.id];
  if (existingId) {
    try {
      await Calendar.updateEventAsync(existingId, details);
      return;
    } catch {
      delete links.events[task.id];
    }
  }

  try {
    const createdId = await Calendar.createEventAsync(links.calendarId, details);
    links.events[task.id] = createdId;
    await writeLinks(links);
  } catch {
    // The phone calendar can reject a write without losing the task in Shughuli.
  }
}

async function dropTask(taskId: string, known?: Links) {
  const links = known ?? (await readLinks());
  if (!links) return;
  const eventId = links.events[taskId];
  const importedId = links.imported?.[taskId];
  if (!eventId && !importedId) return;
  if (eventId) {
    if (isImportedTask(taskId)) await deleteOwnedCopy(eventId);
    else await deleteEvent(eventId);
    delete links.events[taskId];
  }
  if (importedId) delete links.imported?.[taskId];
  await writeLinks(links);
}

async function deleteEvent(eventId: string) {
  try {
    await Calendar.deleteEventAsync(eventId);
  } catch {
    // The event may already have been removed in Google Calendar.
  }
}

async function deleteOwnedCopy(eventId: string) {
  try {
    const event = await Calendar.getEventAsync(eventId);
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    const calendar = calendars.find((item) => item.id === event.calendarId);
    if (calendar?.title !== CALENDAR_TITLE) return;
    await Calendar.deleteEventAsync(eventId);
  } catch {
    // Leave the original Google or Outlook event in place.
  }
}

async function ensureProviderCalendar(match: (calendar: Calendar.Calendar) => boolean, missing: string) {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const hosts = calendars.filter((calendar) => match(calendar) && calendar.allowsModifications);
  if (hosts.length === 0) throw new Error(missing);

  const existing = hosts.find((calendar) => calendar.title === CALENDAR_TITLE);
  if (existing) return existing;

  const host = hosts.find((calendar) => calendar.isPrimary) ?? hosts[0];
  try {
    const id = await Calendar.createCalendarAsync({
      title: CALENDAR_TITLE,
      color: '#5B8DEF',
      entityType: Calendar.EntityTypes.EVENT,
      source: host.source,
      sourceId: host.sourceId,
      name: 'shughuli',
      ownerAccount: host.ownerAccount ?? host.source?.name,
      accessLevel: Calendar.CalendarAccessLevel.OWNER,
    });
    const created = (await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT)).find((calendar) => calendar.id === id);
    return created ?? { ...host, id, title: CALENDAR_TITLE };
  } catch {
    return host;
  }
}

async function connectedCalendars(links: Links) {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const google = links.googleAccount || !links.outlookAccount ? calendars.filter(isGoogle) : [];
  const outlook = links.outlookAccount ? calendars.filter(isOutlook) : [];
  const chosen = [...google, ...outlook];
  return uniqueSources(chosen.length > 0 ? chosen : calendars.filter(isGoogle));
}

function uniqueSources(calendars: Calendar.Calendar[]) {
  const seen = new Set<string>();
  return calendars.filter((calendar) => {
    if (calendar.title === CALENDAR_TITLE) return false;
    const identity = [calendar.source?.type ?? '', calendar.ownerAccount || calendar.source?.name || '', calendar.title]
      .map((part) => part.trim().toLowerCase())
      .join('|');
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

function isImportedTask(taskId: string) {
  return taskId.startsWith('task-g-');
}

export function eventSlot(task: Pick<Task, 'title' | 'date' | 'start'>) {
  const start = task.start === '00:00' ? '09:00' : task.start;
  return `${task.title.trim().toLowerCase()}|${task.date}|${start}`;
}

function isOutlook(calendar: Calendar.Calendar) {
  const type = String(calendar.source?.type ?? '').toLowerCase();
  const account = `${calendar.source?.name ?? ''} ${calendar.ownerAccount ?? ''} ${calendar.title ?? ''}`.toLowerCase();
  return type.includes('exchange') || type.includes('outlook') || account.includes('outlook') || account.includes('@hotmail.') || account.includes('@live.') || account.includes('@office');
}

function isGoogle(calendar: Calendar.Calendar) {
  const type = String(calendar.source?.type ?? '').toLowerCase();
  const account = `${calendar.source?.name ?? ''} ${calendar.ownerAccount ?? ''}`.toLowerCase();
  return type.includes('google') || account.includes('@gmail.') || account.includes('@googlemail.') || account.includes('@google.');
}

function eventToTask(event: Calendar.Event, index: number): Task {
  const start = asDate(event.startDate);
  const end = asDate(event.endDate);
  const sameDay = toDateKey(start) === toDateKey(end);
  let startClock = clockFrom(start);
  let endClock = sameDay ? clockFrom(end) : '23:59';
  if (event.allDay || endClock <= startClock) {
    startClock = '09:00';
    endClock = '10:00';
  }

  return {
    id: `task-g-${Date.now()}-${index}`,
    title: event.title?.trim() || getCopy().untitled,
    description: event.notes?.trim() || '',
    date: toDateKey(start),
    start: startClock,
    end: endClock,
    priority: 'medium',
    status: 'todo',
    category: 'personal',
    project: '',
    tags: [],
    scheduled: true,
    starred: false,
    kind: 'task',
    subtasks: [],
    comments: [],
    sectionId: null,
  };
}

function asDate(value: string | Date | undefined) {
  if (value instanceof Date) return value;
  const date = new Date(value ?? '');
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function eventRange(task: Task) {
  const start = taskMoment(task.date, task.start);
  const end = taskMoment(task.date, task.end);
  if (end.getTime() <= start.getTime()) {
    return { start, end: new Date(start.getTime() + 60 * 60 * 1000) };
  }
  return { start, end };
}

function clockFrom(value: string | Date | undefined) {
  const date = value instanceof Date ? value : new Date(value ?? '');
  if (Number.isNaN(date.getTime())) return '09:00';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function linksFile() {
  return new File(new Directory(Paths.document, 'shughuli'), FILE_NAME);
}

async function readLinks(): Promise<Links | null> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem('shughuli.calendar') : linksFile().exists ? linksFile().textSync() : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Links>;
    if (!parsed.calendarId || !parsed.account) return null;
    return {
      calendarId: parsed.calendarId,
      account: parsed.account,
      events: parsed.events ?? {},
      imported: parsed.imported ?? {},
      googleAccount: typeof parsed.googleAccount === 'string' ? parsed.googleAccount : undefined,
      outlookAccount: typeof parsed.outlookAccount === 'string' ? parsed.outlookAccount : undefined,
      outlookCalendarId: typeof parsed.outlookCalendarId === 'string' ? parsed.outlookCalendarId : undefined,
    };
  } catch {
    return null;
  }
}

async function writeLinks(links: Links) {
  const payload = JSON.stringify(links);
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem('shughuli.calendar', payload);
    return;
  }
  const folder = new Directory(Paths.document, 'shughuli');
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const file = linksFile();
  if (!file.exists) file.create();
  file.writeSync(payload);
}
