import { LocalNotifications } from '@capacitor/local-notifications';

const CHANNEL = 'messages';
const SILENT_CHANNEL = 'messages-silent';
const MAX_ID = 2 ** 31 - 1;

/** The web views have no `Notification`, so the app's own code gets one that shows native notifications */
export async function installNotifications(platform) {
  const shown = new Map();
  let lastId = Date.now() % MAX_ID;
  let permission = 'default';

  class NativeNotification extends EventTarget {
    static get permission() {
      return permission;
    }

    static async requestPermission() {
      const { display } = await LocalNotifications.requestPermissions();
      permission = toWebPermission(display);
      return permission;
    }

    constructor(title, { body, tag, silent } = {}) {
      super();
      lastId = (lastId % MAX_ID) + 1;
      this.id = lastId;
      shown.set(this.id, this);
      void LocalNotifications.schedule({
        notifications: [{
          id: this.id,
          title,
          body: body || '',
          channelId: silent ? SILENT_CHANNEL : CHANNEL,
          threadIdentifier: tag,
          smallIcon: 'ic_notification',
          // Otherwise the plugin first opens the alarm settings of Android, also for a notification to show at once
          isExactNotification: false,
        }],
      }).catch(() => shown.delete(this.id));
    }

    close() {
      shown.delete(this.id);
      void LocalNotifications.removeDeliveredNotifications({
        notifications: [{ id: this.id, title: '', body: '' }],
      }).catch(() => undefined);
    }
  }

  window.Notification = NativeNotification;

  void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    shown.get(notification.id)?.onclick?.();
  });

  if (platform === 'android') {
    await LocalNotifications.createChannel({ id: CHANNEL, name: 'Xabarlar', importance: 4, vibration: true });
    await LocalNotifications.createChannel({ id: SILENT_CHANNEL, name: 'Ovozsiz xabarlar', importance: 2 });
  }
  permission = toWebPermission((await LocalNotifications.checkPermissions()).display);

  return () => {
    shown.clear();
    void LocalNotifications.removeAllDeliveredNotifications().catch(() => undefined);
  };
}

function toWebPermission(state) {
  return state === 'granted' || state === 'denied' ? state : 'default';
}
