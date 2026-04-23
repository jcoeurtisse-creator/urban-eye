import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  return (
    <View style={styles.container}>

      {/* 🖼️ ILLUSTRATION */}
      <Image
        source={require('../assets/images/city.jpg')}
        style={styles.illustration}
      />

      {/* 👁️ LOGO */}                                           
      <Image
        source={require('../assets/images/logo.png')}
        style={styles.logo}
      />

      {/* 📝 TEXTE */}
      <Text style={styles.title}>
        Signalez. Suivez.{'\n'}Améliorez votre ville.
      </Text>

      {/* 🔘 BOUTON */}
      <TouchableOpacity
        style={styles.button}
        onPress={() => {
  if (!user) {
    router.push('/login');
  } else {
    router.push('/(tabs)/map');
  }
}}
      >
        <Text style={styles.buttonText}>Signaler un Problème</Text>
      </TouchableOpacity>

      {/* 🔗 LIEN */}
      <TouchableOpacity onPress={() => router.push('/login')}>
        <Text style={styles.link}>Se Connecter</Text>
      </TouchableOpacity>

    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },

  illustration: {
    width: '100%',
    height: 250,
    resizeMode: 'contain',
  },

  logo: {
    width: 120,
    height: 60,
    resizeMode: 'contain',
    marginVertical: 20,
  },

  title: {
    fontSize: 20,
    textAlign: 'center',
    color: '#2c3e50',
    marginBottom: 30,
  },

  button: {
    backgroundColor: '#2e7d32', // vert pro
    padding: 15,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },

  buttonText: {
    color: 'white',
    fontWeight: 'bold',
  },

  link: {
    marginTop: 15,
    color: '#2e7d32',
    textDecorationLine: 'underline',
  },
});