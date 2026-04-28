import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useReport } from '../../context/ReportContext';


const categories = [
  "🚧 Voirie & Routes",
  "💡 Éclairage public",
  "🗑️ Déchets",
  "🚨 Accident",
  "⚠️ Danger",
  "🕳️ Nid-de-poule",
  "🚦 Signalisation",
  "🚓 Sécurité / Vol",
  "🔥 Incendie",
  "💧 Fuite d'eau",
  "🌊 Inondation",
  "🚗 Stationnement",
  "🏗️ Travaux",
  "🐕 Animaux errants",
  "🌳 Environnement",
  "🚍 Transport",
  "🔊 Nuisance sonore",
  "Autre"
];
export default function ReportScreen() {
  const [showCategories, setShowCategories] = useState(false);

  const { addUserReport } = useAuth();
  const { addReport } = useReport();
  const router = useRouter();

  const [category, setCategory] = useState('🚧 Voirie & Routes');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [image, setImage] = useState<string | null>(null);

  // 📍 GPS
  const getCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
      alert("Permission refusée");
      return;
    }

    const loc = await Location.getCurrentPositionAsync({});

    const address = await Location.reverseGeocodeAsync({
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
    });

    if (address.length > 0) {
      const place = address[0];
      setLocation(`${place.street || ''}, ${place.city || ''}`);
    }
  };

  // 📷 Image
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });

    if (!result.canceled && result.assets?.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  // ✅ Submit
  const handleSubmit = async () => {
    const loc = await Location.getCurrentPositionAsync({});

    const newReport = {
      id: Date.now(),
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      category,
      description,
      image,
      date: new Date().toLocaleString(),
    };

    addReport(newReport);

    alert("Signalement ajouté !");

    setDescription('');
    setLocation('');
    setImage(null);

    router.back();
  };

  return (
    <TouchableOpacity
      style={{ flex: 1 }}
      activeOpacity={1}
      onPress={() => setShowCategories(false)} // 🔥 clique extérieur ferme
    >
      <View style={styles.container}>

        <Text style={styles.title}>Nouveau Signalement</Text>

        {/* 📂 Catégorie */}
        <Text style={styles.label}>Catégorie</Text>

        <TouchableOpacity
          style={styles.input}
          onPress={() => setShowCategories(!showCategories)}
        >
          <Text>{category}</Text>
        </TouchableOpacity>

        {showCategories && (
          <View style={styles.dropdown}>
            <ScrollView nestedScrollEnabled>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryItem,
                    category === cat && styles.selectedCategory
                  ]}
                  onPress={() => {
                    setCategory(cat);
                    setShowCategories(false);
                  }}
                >
                  <Text
                    style={{
                      color: category === cat ? 'white' : 'black'
                    }}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 📝 Description */}
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, { height: 80 }]}
          placeholder="Décrivez le problème..."
          multiline
          value={description}
          onChangeText={setDescription}
        />

        {/* 📍 Localisation */}
        <Text style={styles.label}>Localisation</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Rue, quartier..."
            value={location}
            onChangeText={setLocation}
          />

          <TouchableOpacity
            style={styles.locateButton}
            onPress={getCurrentLocation}
          >
            <Text style={{ color: 'white' }}>Localiser</Text>
          </TouchableOpacity>
        </View>

        {/* 📷 Image */}
        <TouchableOpacity style={styles.upload} onPress={pickImage}>
          <Text>📷 Ajouter Photo</Text>
        </TouchableOpacity>

        {image && (
          <Image source={{ uri: image }} style={styles.imagePreview} />
        )}

        {/* ✅ Submit */}
        <TouchableOpacity style={styles.submit} onPress={handleSubmit}>
          <Text style={{ color: 'white', fontWeight: 'bold' }}>
            Soumettre
          </Text>
        </TouchableOpacity>

      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f6fa',
    padding: 20,
  },

  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
  },

  label: {
    marginTop: 10,
    marginBottom: 5,
    fontWeight: '600',
  },

  input: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  locateButton: {
    backgroundColor: '#2e7d32',
    padding: 12,
    borderRadius: 10,
    marginLeft: 10,
  },

  upload: {
    marginTop: 10,
    padding: 15,
    backgroundColor: '#ddd',
    borderRadius: 10,
    alignItems: 'center',
  },

  imagePreview: {
    width: '100%',
    height: 150,
    marginTop: 10,
    borderRadius: 10,
  },

  submit: {
    marginTop: 20,
    backgroundColor: '#2e7d32',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  dropdown: {
  maxHeight: 200,
  backgroundColor: 'white',
  borderRadius: 10,
  marginBottom: 10,
  elevation: 5,
},

categoryItem: {
  padding: 12,
  borderBottomWidth: 1,
  borderBottomColor: '#eee',
},

selectedCategory: {
  backgroundColor: '#2e7d32',
},


});