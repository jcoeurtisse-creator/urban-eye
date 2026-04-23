import { useAuth } from '../../context/AuthContext';

import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useReport } from '../../context/ReportContext';

export default function HomeScreen() {
  
  const { reports, addReport } = useReport();

  const [location, setLocation] = useState<Location.LocationObjectCoords | null>(null);
  const [selectedReport, setSelectedReport] = useState<any>(null);

  const [formModalVisible, setFormModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const router = useRouter();        
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    getLocation();
  }, []);
  

  // 📍 Récupérer position utilisateur
  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
      alert("Permission refusée !");
      return;
    }

    const loc = await Location.getCurrentPositionAsync({});
    setLocation(loc.coords);
  };

  // 📷 Choisir image
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  // 🎯 Icône selon type
  const getMarkerIcon = (type: string) => {
    switch (type) {
      case "Accident":
        return require('../../assets/images/accident.jpg');
      case "Danger":
        return require('../../assets/images/danger.jpg');
      case "Vol":
        return require('../../assets/images/vol.jpg');
      default:
        return require('../../assets/images/marker.jpg');
    }
  };

  // ➕ Ajouter signalement
  const handleAddReport = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
      alert("Permission refusée !");
      return;
    }

    const loc = await Location.getCurrentPositionAsync({});
const handleAddReport = async () => {
  const { status } = await Location.requestForegroundPermissionsAsync();

  if (status !== 'granted') {
    alert("Permission refusée !");
    return;
  }

  const loc = await Location.getCurrentPositionAsync({});

  // 🔥 Récupérer adresse
  const addressData = await Location.reverseGeocodeAsync({
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
  });
  const { user } = useAuth();
const router = useRouter();

useEffect(() => {
  if (!user) {
    router.replace('/login');
  }
}, [user]);
  

  let address = "Adresse inconnue";

  if (addressData.length > 0) {
    const place = addressData[0];

    address = `${place.street || ''}, ${place.city || ''}`;
  }

  const newReport = {
    id: Date.now(),
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
    category: selectedType || "Autre",
    description: "Signalement utilisateur",
    image,
    address, // ✅ AJOUT
  };

  addReport(newReport);

  setFormModalVisible(false);
  setImage(null);
  setSelectedType(null);
};

    

    // Reset
    setFormModalVisible(false);
    setImage(null);
    setSelectedType(null);
  };

  return (
    <View style={styles.container}>

      <MapView
        style={styles.map}
        region={{
          latitude: location?.latitude ?? 6.3703,
          longitude: location?.longitude ?? 2.3912,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
      >

        {/* 📍 Position utilisateur */}
        {location && (
          <Marker
            coordinate={{
              latitude: location.latitude,
              longitude: location.longitude,
            }}
            title="Vous êtes ici"
          />
        )}

        {/* 📍 Signalements */}
        {reports.map((report) => (
          <Marker
            key={report.id}
            coordinate={{
              latitude: report.latitude,
              longitude: report.longitude,
            }}
            onPress={() => {
              setSelectedReport(report);
              setDetailModalVisible(true);
            }}
          >
            <Image
              source={getMarkerIcon(report.category || "Autre")}
              style={{ width: 40, height: 40 }}
            />
          </Marker>
        ))}

      </MapView>

      {/* 🔍 MODAL DÉTAIL */}
      <Modal visible={detailModalVisible} transparent animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>

            <Text style={styles.modalTitle}>
              {selectedReport?.category}
            </Text>

            <Text>{selectedReport?.description}</Text>

<Text style={{ marginTop: 5, color: 'gray' }}>
  📍 {selectedReport?.address}
</Text>

            {selectedReport?.image && (
              <Image
                source={{ uri: selectedReport.image }}
                style={styles.modalImage}
              />
            )}

            <TouchableOpacity
              style={styles.submit}
              onPress={() => setDetailModalVisible(false)}
            >
              <Text style={{ color: 'white' }}>Fermer</Text>
            </TouchableOpacity>

          </View>
        </View>
      </Modal>

      {/* ➕ Bouton */}
      <TouchableOpacity
        style={styles.button}
        onPress={() => router.push('/(tabs)/report')}
      >
        <Text style={styles.buttonText}>+</Text>
      </TouchableOpacity>

      {/* 📝 MODAL FORMULAIRE */}
      <Modal visible={formModalVisible} transparent animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>

            <Text style={{ fontSize: 18, fontWeight: 'bold' }}>
              Nouveau signalement
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {["Accident", "Danger", "Vol", "Autre"].map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.typeItem,
                    selectedType === type && styles.selectedType
                  ]}
                  onPress={() => setSelectedType(type)}
                >
                  <Text>{type}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.upload} onPress={pickImage}>
              <Text>📷 Ajouter image</Text>
            </TouchableOpacity>

            {image && (
              <Image source={{ uri: image }} style={styles.imagePreview} />
            )}

            <TouchableOpacity
              style={styles.submit}
              onPress={handleAddReport}
            >
              <Text style={{ color: 'white' }}>Envoyer</Text>
            </TouchableOpacity>

          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  map: { flex: 1 },

  button: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    backgroundColor: 'green',
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },

  buttonText: {
    color: 'white',
    fontSize: 30,
  },

  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },

  modalContent: {
    backgroundColor: 'white',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },

  modalImage: {
    width: '100%',
    height: 150,
    borderRadius: 10,
    marginTop: 10,
  },

  typeItem: {
    padding: 10,
    backgroundColor: '#eee',
    borderRadius: 20,
    marginRight: 10,
    marginTop: 10,
  },

  selectedType: {
    backgroundColor: 'green',
  },

  upload: {
    marginTop: 15,
    padding: 15,
    borderWidth: 1,
    borderStyle: 'dashed',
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
    marginTop: 15,
    backgroundColor: 'green',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
});