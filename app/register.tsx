import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { supabase } from '../lib/supabase'; // On utilise directement supabase ici pour plus de précision sur les metadata

export default function RegisterScreen() {
  const router = useRouter();
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!email || !password || !name) {
      Alert.alert("Erreur", "Tous les champs sont obligatoires");
      return;
    }

    setLoading(true);
    try {
      // Inscription avec ajout du nom dans les metadata
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
          }
        }
      });

      if (error) {
        Alert.alert("Erreur", error.message);
      } else {
        Alert.alert(
          "Vérifiez vos e-mails", 
          "Un lien de confirmation vous a été envoyé. Vous devez valider votre compte avant de vous connecter.",
          [{ text: "Compris", onPress: () => router.replace('/login' as any) }]
        );
      }
    } catch (e) {
      Alert.alert("Erreur", "Une erreur inattendue est survenue");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#386a20" />
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Créer un compte</Text>
          <Text style={styles.subtitle}>Rejoignez la communauté Urban Eye</Text>
        </View>
        
        <View style={styles.form}>
          <TextInput 
            placeholder="Nom complet" 
            placeholderTextColor="#999"
            style={styles.input} 
            value={name} 
            onChangeText={setName} 
          />
          
          <TextInput 
            placeholder="Email" 
            placeholderTextColor="#999"
            style={styles.input} 
            value={email} 
            onChangeText={setEmail} 
            autoCapitalize="none" 
            keyboardType="email-address"
          />
          
          <TextInput 
            placeholder="Mot de passe" 
            placeholderTextColor="#999"
            secureTextEntry 
            style={styles.input} 
            value={password} 
            onChangeText={setPassword} 
          />
          
          <TouchableOpacity 
            style={[styles.button, loading && { opacity: 0.7 }]} 
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.buttonText}>S'INSCRIRE</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push('/login' as any)} style={styles.link}>
            <Text style={styles.linkText}>
              Déjà un compte ? <Text style={{ fontWeight: 'bold' }}>Se connecter</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFDF6' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 25 },
  backButton: { position: 'absolute', top: 50, left: 20, zIndex: 10, padding: 8 },
  header: { marginBottom: 30, marginTop: 40 },
  title: { fontSize: 32, fontWeight: 'bold', color: '#1c1c1c' },
  subtitle: { fontSize: 16, color: '#55624c', marginTop: 5 },
  form: { width: '100%' },
  input: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 14,
    marginBottom: 15,
    fontSize: 15,
    color: '#1c1c1c',
    borderWidth: 1,
    borderColor: '#D0E8C4'
  },
  button: {
    backgroundColor: '#386a20',
    padding: 16,
    borderRadius: 24,
    alignItems: 'center',
    marginTop: 10,
    elevation: 2
  },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16, letterSpacing: 0.5 },
  link: { marginTop: 25, alignItems: 'center' },
  linkText: { color: '#386a20', fontSize: 15 }
});