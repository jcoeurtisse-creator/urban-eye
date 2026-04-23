import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const { register } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleRegister = () => {
    if (!email || !password) {
      alert("Tous les champs sont obligatoires");
      return;
    }

    if (password.length < 4) {
      alert("Mot de passe trop court");
      return;
    }

    const success = register(email, password, name);

    if (!success) {
      alert("Compte déjà existant");
      return;
    }

    router.replace('/(tabs)/map');
  };

  return (
    <View style={styles.container}>

      <Text style={styles.title}>Créer un compte</Text>

      <TextInput
        placeholder="Email"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        placeholder="Mot de passe"
        secureTextEntry
        style={styles.input}
        value={password}
        onChangeText={setPassword}
      />

      <TextInput
        placeholder="Nom"
        style={styles.input}
        value={name}
        onChangeText={setName}
/>

      <TouchableOpacity style={styles.button} onPress={handleRegister}>
        <Text style={{ color: 'white' }}>Créer un compte</Text>
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 20 },

  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },

  input: {
    backgroundColor: '#eee',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },

  button: {
    backgroundColor: 'green',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
});