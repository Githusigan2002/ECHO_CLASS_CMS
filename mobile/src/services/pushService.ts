import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { ApiError, apiRequest } from '@/api/client';

const deviceKey = 'echo-class-push-device-id';
const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
type Envelope<T> = { success: boolean; data: T };
export type PushState = { enabled: boolean; registeredAt?: string };

async function deviceId(): Promise<string> {
  let value = await SecureStore.getItemAsync(deviceKey);
  if (!value) { value = Crypto.randomUUID(); await SecureStore.setItemAsync(deviceKey, value); }
  return value;
}
function ensureSupported() {
  if (Platform.OS !== 'android' || isRunningInExpoGo() || !Device.isDevice || !projectId) throw new ApiError('Native Android push needs an owned development build and EAS project ID.', 'UNKNOWN');
}
async function channel() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('updates', { name: 'ECHO CLASS updates', importance: AndroidImportance.DEFAULT, showBadge: false });
}
async function register(): Promise<PushState> {
  ensureSupported();
  await channel();
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const response = await apiRequest<Envelope<PushState>>('/communications/push/devices', { authenticated: true, method: 'POST', body: { deviceId: await deviceId(), token, projectId, platform: 'android', consent: true } });
  if (!response.success || !response.data?.enabled) throw new ApiError('Push registration was not confirmed. Check its server state.', 'SERVER_ERROR');
  return response.data;
}

export const pushService = {
  available: () => Platform.OS === 'android' && !isRunningInExpoGo() && Device.isDevice && !!projectId,
  async status(): Promise<PushState> {
    if (!this.available()) return { enabled: false };
    const response = await apiRequest<Envelope<PushState>>('/communications/push/devices/status', { authenticated: true, method: 'POST', body: { deviceId: await deviceId() } });
    if (!response.success || typeof response.data?.enabled !== 'boolean') throw new ApiError('Push device status was invalid.', 'SERVER_ERROR');
    return response.data;
  },
  async enable(): Promise<PushState> {
    ensureSupported(); await channel();
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) throw new ApiError('Notifications are not permitted on this device. You can still use the in-app inbox.', 'FORBIDDEN');
    return register();
  },
  async renew(): Promise<PushState> {
    ensureSupported();
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) {
      await this.disable();
      return { enabled: false };
    }
    return register();
  },
  async disable(): Promise<void> {
    if (!this.available()) return;
    const response = await apiRequest<Envelope<{ removed: boolean }>>('/communications/push/devices', { authenticated: true, method: 'DELETE', body: { deviceId: await deviceId() } });
    if (!response.success || typeof response.data?.removed !== 'boolean') throw new ApiError('Push removal was not confirmed.', 'SERVER_ERROR');
  },
};

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
