import { Session, User } from '@supabase/supabase-js';
import type * as NotificationsType from 'expo-notifications';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { registerForPushNotifications } from '../lib/notifications';
import { supabase } from '../lib/supabase';

// Require dynamique pour éviter les crashs sur Expo Go (SDK 53)
let Notifications: typeof NotificationsType | undefined;
try {
  Notifications = require('expo-notifications');
} catch (e) {
  console.warn("expo-notifications n'est pas supporté sur cet environnement Expo Go.");
}

export type UserRole = 'simple' | 'premium' | 'admin';

type AuthContextType = {
  user: User | null;
  session: Session | null;
  role: UserRole | null;
  isLoading: boolean;
  isAdmin: boolean;
  isPremium: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null, session: null, role: null,
  isLoading: true, isAdmin: false, isPremium: false,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const notificationListener = useRef<any>(null);
  const responseListener = useRef<any>(null);

  const fetchRole = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();
    if (!error && data) setRole(data.role as UserRole);
  };

  const setupNotifications = async (userId: string) => {
  try {
    if (!Notifications) {
      console.warn('Notifications module not loaded, skipping setup.');
      return;
    }
    await registerForPushNotifications(userId);

    notificationListener.current = Notifications.addNotificationReceivedListener((notification: any) => {
      console.log('Notif reçue :', notification);
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener((response: any) => {
      const data = response.notification.request.content.data;
      console.log('Notif cliquée :', data);
    });
  } catch (error) {
    // Ne pas crasher si les notifications échouent
    console.warn('Notifications non disponibles:', error);
  }
};

 useEffect(() => {
  const init = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchRole(session.user.id);
        setupNotifications(session.user.id).catch(e => 
          console.warn('Notif error:', e)
        );
      }
    } catch (e) {
      console.error('AuthContext init error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  init();

  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    async (_event, session) => {
      try {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          await fetchRole(session.user.id);
          setupNotifications(session.user.id).catch(e =>
            console.warn('Notif error:', e)
          );
        } else {
          setRole(null);
        }
      } catch (e) {
        console.error('AuthStateChange error:', e);
      }
    }
  );

  return () => {
    subscription.unsubscribe();
    notificationListener.current?.remove();
    responseListener.current?.remove();
  };
}, []);
  const signOut = async () => {
    await supabase.auth.signOut();
    setRole(null);
  };

  return (
    <AuthContext.Provider value={{
      user, session, role, isLoading,
      isAdmin: role === 'admin',
      isPremium: role === 'premium' || role === 'admin',
      signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
