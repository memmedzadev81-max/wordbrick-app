import { getTodayDateString } from './leitner';

export interface ReminderPrefs {
  enabled: boolean;
  timeHHMM: string; // e.g. '20:00'
  lastNotifiedDate?: string;
}

const REMINDER_PREFS_KEY = 'wordbrick_reminder_prefs_v1';

export function getReminderPrefs(): ReminderPrefs {
  try {
    const raw = localStorage.getItem(REMINDER_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReminderPrefs>;
      return {
        enabled: !!parsed.enabled,
        timeHHMM: typeof parsed.timeHHMM === 'string' && /^\d{2}:\d{2}$/.test(parsed.timeHHMM) ? parsed.timeHHMM : '20:00',
        lastNotifiedDate: parsed.lastNotifiedDate,
      };
    }
  } catch {
    // ignore
  }
  return { enabled: false, timeHHMM: '20:00' };
}

export function saveReminderPrefs(next: Partial<ReminderPrefs>): ReminderPrefs {
  const current = getReminderPrefs();
  const updated: ReminderPrefs = {
    enabled: typeof next.enabled === 'boolean' ? next.enabled : current.enabled,
    timeHHMM: next.timeHHMM && /^\d{2}:\d{2}$/.test(next.timeHHMM) ? next.timeHHMM : current.timeHHMM,
    lastNotifiedDate: next.lastNotifiedDate ?? current.lastNotifiedDate,
  };
  try {
    localStorage.setItem(REMINDER_PREFS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestStudyNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendStudyReminderNotification(dueCount: number, streakDays: number, isTest = false): boolean {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }
  const title = isTest
    ? 'WordBrick: Bildirişlər Aktivdir!'
    : `WordBrick: ${dueCount} söz təkrar gözləyir!`;
  const body = isTest
    ? `Hər gün seçdiyiniz saatda təkrar xatırladıcısı alacaqsınız. Hazırda ${dueCount} söz hazırdır.`
    : `${streakDays} günlük zəncirinizi qorumaq üçün 5 dəqiqəlik Avtopilot dərsini başladın.`;

  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: isTest ? 'wordbrick-test' : `wordbrick-daily-${getTodayDateString()}`,
  };

  try {
    try {
      new Notification(title, options);
    } catch {
      // Android Chrome "new Notification" dəstəkləmir — service worker vasitəsilə göstəririk
      if (!('serviceWorker' in navigator)) return false;
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(title, options))
        .catch(() => undefined);
    }
    if (!isTest) {
      saveReminderPrefs({ lastNotifiedDate: getTodayDateString() });
    }
    return true;
  } catch {
    return false;
  }
}

export function checkAndTriggerScheduledReminder(dueCount: number, streakDays: number): boolean {
  if (dueCount <= 0) return false;
  const prefs = getReminderPrefs();
  if (!prefs.enabled) return false;
  const today = getTodayDateString();
  if (prefs.lastNotifiedDate === today) return false;

  const [hh, mm] = prefs.timeHHMM.split(':').map(Number);
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const targetMins = (hh || 20) * 60 + (mm || 0);

  if (currentMins >= targetMins) {
    return sendStudyReminderNotification(dueCount, streakDays, false);
  }
  return false;
}
