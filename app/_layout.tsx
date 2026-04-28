import { Stack } from 'expo-router';
import { AuthProvider } from '../context/AuthContext';
import { ReportProvider } from '../context/ReportContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <ReportProvider>
        <Stack
          screenOptions={{
            headerShown: true,
          }}
        />
      </ReportProvider>
    </AuthProvider>
  );
}
