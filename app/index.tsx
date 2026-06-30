import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  // 🔐 Si déjà connecté → direction les onglets principaux (la carte s'ouvrira seule)
  // Dans app/index.tsx
useEffect(() => {
  if (!isLoading && user) {
    router.replace('/(tabs)/map' as any); // 🎯 On cible directement l'écran map !
  }
}, [user, isLoading]);

  return (
    <View style={styles.container}>
      {/* 🏷️ Logo texte */}
      <Image
        source={require('../assets/images/logo.png')}
        style={styles.logo}
      />

      {/* 🖼️ Illustration ville */}
      <Image
        source={require('../assets/images/city.jpg')}
        style={styles.city}
      />

      <Text style={styles.subtitle}>
        Signalez les incidents autour de vous
      </Text>

      {/* 🔐 Connexion */}
      <TouchableOpacity
        style={styles.button}
        onPress={() => router.push('/login')}
      >
        <Text style={styles.buttonText}>Se connecter</Text>
      </TouchableOpacity>

      {/* 🆕 Créer compte */}
      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() => router.push({ pathname: '/login', params: { mode: 'signup' } })}
      >
        <Text style={styles.secondaryButtonText}>
          Créer un compte
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f6fa', padding: 20 },
  logo: { width: 280, height: 130, resizeMode: 'contain', marginBottom: 12 },
  city: { width: 350, height: 350, resizeMode: 'contain', marginBottom: 15 },
  subtitle: { marginTop: 10, fontSize: 16, color: 'gray', textAlign: 'center', marginBottom: 40 },
  button: { width: '100%', backgroundColor: '#2e7d32', padding: 15, borderRadius: 12, alignItems: 'center', marginBottom: 15 },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  secondaryButton: { width: '100%', borderWidth: 1, borderColor: '#2e7d32', padding: 15, borderRadius: 12, alignItems: 'center' },
  secondaryButtonText: { color: '#2e7d32', fontWeight: 'bold', fontSize: 16 },
});