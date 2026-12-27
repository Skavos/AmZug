/**
 * The saved game in the own Nextcloud. The game never talks to a server itself: a hidden page of Klarheit
 * (`/klarheit/sichern.html`) reads it, uploads it and leaves a note in the shared storage, as for the other apps.
 * It only goes that way. Nothing is ever loaded back on its own, so an old game can never replace a newer one.
 */
export const CLOUD_KEY = 'nextcloud-sicherung';
const APP = 'amzug';

export interface CloudNote {
  /** Klarheit is connected to Nextcloud. */
  on: boolean;
  /** When everything was last known to be in Nextcloud. */
  at?: number;
  /** Why the last try failed, as a sentence. */
  trouble?: string;
}
export interface CloudState extends CloudNote { saving: boolean; online: boolean }

export function readNote(raw: string | null): CloudNote {
  try {
    const n = JSON.parse(raw ?? '') as { v?: number; on?: unknown; apps?: Record<string, { at?: unknown }>; tries?: Record<string, { message?: unknown }> } | null;
    if (n?.v !== 1) return { on: false };
    const at = n.apps?.[APP]?.at, trouble = n.tries?.[APP]?.message;
    return { on: n.on === true, ...(typeof at === 'number' ? { at } : {}), ...(typeof trouble === 'string' && trouble ? { trouble } : {}) };
  } catch { return { on: false }; }
}

const day = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function when(at: number, now = new Date()): string {
  const d = new Date(at), ago = Math.round((day(now) - day(d)) / 864e5), time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return ago <= 0 ? `heute um ${time}` : ago === 1 ? `gestern um ${time}` : `am ${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })}`;
}

/** For the settings. */
export function cloudText({ on, at, trouble }: CloudNote, now = new Date()): string {
  const saved = at === undefined ? 'Liegt nur auf diesem Gerät.' : `In Nextcloud gesichert: ${when(at, now)}.`;
  if (on) return `${saved} ${trouble ?? (at === undefined ? 'Nach den ersten Aufgaben kommt der Stand von selbst in deine Nextcloud.' : 'Das geht von selbst.')}`;
  return `${saved} ${at === undefined ? 'Verbinde Klarheit mit Nextcloud, dann kommt der Stand von selbst dorthin.' : 'Klarheit ist nicht mehr mit Nextcloud verbunden.'}`;
}

/** The sign at the top of the start page. None: nothing to say. */
export function cloudSign({ on, at, trouble, saving, online }: CloudState, now = new Date()): { shape: 'sync' | 'ok' | 'off'; label: string } | null {
  if (!on) return null;
  const saved = at === undefined ? 'Noch nicht in Nextcloud gesichert' : `In Nextcloud gesichert: ${when(at, now)}`;
  if (saving) return { shape: 'sync', label: 'Sichert in Nextcloud' };
  if (!online) return { shape: 'off', label: `Offline. ${saved}` };
  if (trouble) return { shape: 'off', label: `${saved}. ${trouble}` };
  return at === undefined ? null : { shape: 'ok', label: saved };
}
