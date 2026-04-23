import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { useAuth } from '../../context/AuthContext';

export default function ProfileScreen() {

  const { user, updateProfile, logout } = useAuth();

  const [image, setImage] = useState<string | null>(user?.photo ?? null);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });

    if (!result.canceled && user) {
      const uri = result.assets[0].uri;
      setImage(uri);
      updateProfile(user.name, uri);
    }
  };

  if (!user) return null;

  return (
    <ScrollView style={styles.container}>

      <Text style={styles.title}>Mon Profil</Text>

      <TouchableOpacity onPress={pickImage}>
        <Image
          source={
            image
              ? { uri: image }
              : require('../../assets/images/avatar.jpg')
          }
          style={styles.avatar}
        />
      </TouchableOpacity>

      <Text style={styles.name}>{user.name}</Text>
      <Text>{user.email}</Text>

      <Text style={styles.section}>Mes signalements</Text>

      {user.reports.length === 0 ? (
        <Text>Aucun signalement</Text>
      ) : (
        user.reports.map((r) => (
          <View key={r.id} style={styles.card}>
            <Text style={styles.bold}>{r.category}</Text>
            <Text>{r.description}</Text>
            <Text style={styles.date}>{r.date}</Text>

            {r.image && (
              <Image source={{ uri: r.image }} style={styles.image} />
            )}
          </View>
        ))
      )}

      <TouchableOpacity style={styles.logout} onPress={logout}>
        <Text style={{ color: 'white' }}>Se déconnecter</Text>
      </TouchableOpacity>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },

  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },

  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignSelf: 'center',
    marginBottom: 10,
  },

  name: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
  },

  section: {
    marginTop: 20,
    fontWeight: 'bold',
  },

  card: {
    backgroundColor: '#eee',
    padding: 10,
    borderRadius: 10,
    marginTop: 10,
  },

  bold: { fontWeight: 'bold' },

  date: { fontSize: 12, color: 'gray' },

  image: {
    width: '100%',
    height: 120,
    marginTop: 5,
    borderRadius: 10,
  },

  logout: {
    marginTop: 30,
    backgroundColor: 'red',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
});