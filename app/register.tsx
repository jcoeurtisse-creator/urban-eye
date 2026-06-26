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
          <Ionicons name="arrow-back" size={28} color="#2e7d32" />
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Créer un compte</Text>
          <Text style={styles.subtitle}>Rejoignez la communauté Urban Eye</Text>
        </View>
        
        <View style={styles.form}>
          <TextInput 
            placeholder="Nom complet" 
            style={styles.input} 
            value={name} 
            onChangeText={setName} 
          />
          
          <TextInput 
            placeholder="Email" 
            style={styles.input} 
            value={email} 
            onChangeText={setEmail} 
            autoCapitalize="none" 
            keyboardType="email-address"
          />
          
          <TextInput 
            placeholder="Mot de passe" 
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
  container: { flex: 1, backgroundColor: 'white' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 25 },
  backButton: { position: 'absolute', top: 50, left: 20, zIndex: 10 },
  header: { marginBottom: 30, marginTop: 40 },
  title: { fontSize: 32, fontWeight: 'bold', color: '#2c3e50' },
  subtitle: { fontSize: 16, color: '#7f8c8d', marginTop: 5 },
  form: { width: '100%' },
  input: {
    backgroundColor: '#f1f2f6',
    padding: 16,
    borderRadius: 12,
    marginBottom: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#eee'
  },
  button: {
    backgroundColor: '#2e7d32',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 5
  },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 },
  link: { marginTop: 25, alignItems: 'center' },
  linkText: { color: '#2e7d32', fontSize: 15 }
});