// Tägliche Erinnerung um 19 Uhr mit der Frage des Tages, lokal auf dem Gerät.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { dailyCard } from './engine.js';

const DAYS = 30; // iOS erlaubt höchstens 64 geplante Mitteilungen
const HOUR = 19;
export const canRemind = Capacitor.isNativePlatform();

const ids = Array.from({ length: DAYS }, (_, i) => ({ id: i + 1 }));

/** Plant die nächsten 30 Tage neu. Läuft bei jedem App-Start, damit die Kette nicht abreißt. */
export async function scheduleReminders() {
  const now = new Date();
  await LocalNotifications.cancel({ notifications: ids });
  const notifications = ids.flatMap(({ id }) => {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + id - 1, HOUR);
    if (at <= now) return [];
    return [{
      id, title: 'Frage des Tages', body: dailyCard(at).q,
      schedule: { at, allowWhileIdle: true }, isExactNotification: false,
    }];
  });
  await LocalNotifications.schedule({ notifications });
}

/** Liefert, ob Erinnerungen danach wirklich aktiv sind. */
export async function setReminder(on) {
  if (!on) {
    await LocalNotifications.cancel({ notifications: ids });
    return false;
  }
  const { display } = await LocalNotifications.requestPermissions();
  if (display !== 'granted') return false;
  await scheduleReminders();
  return true;
}
