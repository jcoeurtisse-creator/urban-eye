import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { LogBox } from 'react-native';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ReportProvider } from '../context/ReportContext';
LogBox.ignoreLogs(['expo-notifications: Android Push notifications']);

function RootLayoutNav() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const firstSegment = segments[0] as string | undefined;
    if (!user && firstSegment === '(tabs)') {
      router.replace('/login');
    } else if (user && firstSegment === 'login') {
      router.replace('/(tabs)/map' as any);
    }
  }, [user, isLoading, segments]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="admin/dashboard" options={{ headerShown: false }} />
      <Stack.Screen name="premium" options={{ headerShown: false }} />
      <Stack.Screen name="stats-pdf" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ReportProvider>
        <RootLayoutNav />
      </ReportProvider>
    </AuthProvider>
  );
}
