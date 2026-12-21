import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

type SessionStatus = 'restoring' | 'signedIn' | 'signedOut';

export function useInboxNotification(status: SessionStatus, userId: string | undefined) {
  const [inboxAccount, setInboxAccount] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    const handle = (response: Notifications.NotificationResponse) => {
      // Leave the response available until we know which account was restored.
      if (!active || status === 'restoring') return;
      Notifications.clearLastNotificationResponse();
      const data = response.notification.request.content.data;
      if (status === 'signedIn' && userId && response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER
        && data?.source === 'echo-class' && data?.screen === 'inbox') {
        setInboxAccount(userId);
      }
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    void Promise.resolve().then(() => {
      if (!active) return;
      if (status === 'signedOut') setInboxAccount(null);
      const response = Notifications.getLastNotificationResponse();
      if (response) handle(response);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [status, userId]);

  return {
    openInbox: status === 'signedIn' && !!userId && inboxAccount === userId,
    dismissInbox: () => setInboxAccount(null),
  };
}
