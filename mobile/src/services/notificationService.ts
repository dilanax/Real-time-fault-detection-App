import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

let initialized = false;

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (window.Notification.permission === 'granted') return true;
      if (window.Notification.permission !== 'denied') {
        const res = await window.Notification.requestPermission();
        return res === 'granted';
      }
    }
    return false;
  }

  if (!initialized) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('fault-alerts', {
        name: 'Engine Fault Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    initialized = true;
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === 'granted') return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
}

export async function sendFaultNotification(code: string, description: string, vehicleLabel: string): Promise<void> {
  const title = `Engine Fault Detected: ${code}`;
  const body = `${vehicleLabel} — ${description}`;

  try {
    const allowed = await ensureNotificationPermissions();
    if (!allowed) return;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        new window.Notification(title, { body });
      }
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { code },
        sound: true,
      },
      trigger: null,
    });
  } catch {
    // Notifications are best-effort and must never interrupt diagnostics
  }
}
