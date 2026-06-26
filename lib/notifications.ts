import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Config : afficher la notif même si l'app est au premier plan
// Config : afficher la notif même si l'app est au premier plan
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true, // ✅ Ajouté pour corriger l'erreur
    shouldShowList: true,   // ✅ Ajouté pour corriger l'erreur
  }),
});

export async function registerForPushNotifications(userId: string): Promise<string | null> {
  // Désactiver sur Expo Go SDK 53+
  const isExpoGo = Constants.appOwnership === 'expo';
  if (isExpoGo) {
    console.log('Push notifications désactivées sur Expo Go');
    return null;
  }

  if (!Device.isDevice) {
    console.warn('Les notifications push ne fonctionnent que sur un vrai appareil.');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('Permission notifications refusée.');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'UrbanEye',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#2e7d32',
    });
  }

  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
  });

  const token = tokenData.data;

  await supabase
    .from('profiles')
    .update({ push_token: token })
    .eq('id', userId);

  return token;
}

export async function sendPushNotification(
  pushToken: string,
  title: string,
  body: string,
  data?: Record<string, any>
) {
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: pushToken,
      title,
      body,
      data: data ?? {},
      sound: 'default',
      priority: 'high',
    }),
  });
}

export async function notifyUser(
  userId: string,
  title: string,
  body: string,
  type: string,
  reportId?: number,
  data?: Record<string, any>
) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', userId)
    .single();

  await supabase.from('notifications').insert({
    user_id: userId,
    title,
    body,
    type,
    report_id: reportId ?? null,
  });

  if (profile?.push_token) {
    await sendPushNotification(profile.push_token, title, body, data);
  }
}

export async function notifyNearbyUsers(
  reportId: number,
  category: string,
  latitude: number,
  longitude: number,
  radiusKm: number = 2,
  excludeUserId?: string
) {
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, push_token')
    .not('push_token', 'is', null);

  if (!profiles) return;

  const toRad = (v: number) => (v * Math.PI) / 180;
  const distanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const { data: userLocations } = await supabase
    .from('reports')
    .select('user_id, latitude, longitude')
    .order('created_at', { ascending: false });

  if (!userLocations) return;

  const lastPos: Record<string, { lat: number; lon: number }> = {};
  for (const loc of userLocations) {
    if (!lastPos[loc.user_id]) {
      lastPos[loc.user_id] = { lat: loc.latitude, lon: loc.longitude };
    }
  }

  const title = `🚨 Incident à proximité`;
  const body = `${category} signalé près de vous`;

  for (const profile of profiles) {
    if (profile.id === excludeUserId) continue;
    const pos = lastPos[profile.id];
    if (!pos) continue;
    const dist = distanceKm(latitude, longitude, pos.lat, pos.lon);
    if (dist <= radiusKm) {
      await supabase.from('notifications').insert({
        user_id: profile.id,
        title,
        body,
        type: 'nearby',
        report_id: reportId,
      });
      await sendPushNotification(profile.push_token, title, body, { reportId });
    }
  }
}