import { Audio, ResizeMode, Video } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert, Image, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useReport } from '../../context/ReportContext';

const categories = [
  "🚧 Voirie & Routes", "💡 Éclairage public", "🗑️ Déchets", "🚨 Accident",
  "⚠️ Danger", "🕳️ Nid-de-poule", "🚦 Signalisation", "🚓 Sécurité / Vol",
  "🔥 Incendie", "💧 Fuite d'eau", "🌊 Inondation", "🚗 Stationnement",
  "🏗️ Travaux", "🐕 Animaux errants", "🌳 Environnement", "🚍 Transport",
  "🔊 Nuisance sonore", "Autre"
];

export default function ReportScreen() {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  const [category, setCategory] = useState('🚧 Voirie & Routes');
  const [description, setDescription] = useState('');
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { addReport } = useReport();
  const { isPremium } = useAuth();
  const router = useRouter();

  const handleMediaSelection = () => {
    Alert.alert("Ajouter un média", "Choisissez une source", [
      { text: "📷 Photo", onPress: () => takeMedia('photo') },
      { text: "🎬 Vidéo", onPress: () => takeMedia('video') },
      { text: "🖼️ Galerie", onPress: pickFromLibrary },
      { text: "Annuler", style: "cancel" }
    ]);
  };

  const takeMedia = async (type: 'photo' | 'video') => {
    if (type === 'video' && !isPremium) {
      Alert.alert('Fonctionnalité Premium', 'La vidéo est réservée aux utilisateurs Premium. ⭐');
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') return;
    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: type === 'photo' ? ImagePicker.MediaTypeOptions.Images : ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true, quality: 0.7,
    });
    if (!result.canceled) {
      setMediaUri(result.assets[0].uri);
      setMediaType(result.assets[0].type as any);
    }
  };

  const pickFromLibrary = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsEditing: true, quality: 0.7,
    });
    if (!result.canceled) {
      setMediaUri(result.assets[0].uri);
      setMediaType(result.assets[0].type as any);
    }
  };

  const startRecording = async () => {
    if (!isPremium) {
      Alert.alert('Fonctionnalité Premium', 'Le mémo vocal est réservé aux utilisateurs Premium. ⭐');
      return;
    }
    const { status } = await Audio.requestPermissionsAsync();
    if (status !== 'granted') return;
    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
    const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
    setRecording(recording);
    setIsRecording(true);
  };

  const stopRecording = async () => {
    if (!recording) return;
    setIsRecording(false);
    await recording.stopAndUnloadAsync();
    setRecordedUri(recording.getURI());
    setRecording(null);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!description.trim()) {
      Alert.alert("Champ requis", "Veuillez ajouter une description.");
      return;
    }
    try {
      setIsSubmitting(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert("Permission refusée", "L'accès à la localisation est nécessaire pour envoyer un signalement.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      await addReport({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        category,
        description,
        image: mediaType === 'image' ? mediaUri : null,
        video: mediaType === 'video' ? mediaUri : null,
        audio: recordedUri,
      });
      Alert.alert("✅ Envoyé !", "Merci pour votre signalement.");
      router.replace('/(tabs)/map' as any);
    } catch (e) {
      Alert.alert("Erreur", "L'envoi a échoué. Réessayez.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: '#f0f4f0' }}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>📍</Text>
          </View>
          <Text style={styles.title}>Nouveau Signalement</Text>
          <Text style={styles.subtitle}>Signalez un problème dans votre quartier</Text>
        </View>

        {/* CARD : CATÉGORIE */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>CATÉGORIE</Text>
          <TouchableOpacity
            style={[styles.selector, showCategories && styles.selectorActive]}
            onPress={() => setShowCategories(!showCategories)}
          >
            <Text style={styles.selectorText}>{category}</Text>
            <Text style={styles.selectorArrow}>{showCategories ? '▲' : '▼'}</Text>
          </TouchableOpacity>

          {showCategories && (
            <View style={styles.dropdown}>
              <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                {categories.map(cat => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catItem, cat === category && styles.catItemActive]}
                    onPress={() => { setCategory(cat); setShowCategories(false); }}
                  >
                    <Text style={[styles.catText, cat === category && styles.catTextActive]}>{cat}</Text>
                    {cat === category && <Text style={styles.checkmark}>✓</Text>}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* CARD : DESCRIPTION + AUDIO */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>DESCRIPTION</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Décrivez le problème en détail..."
            placeholderTextColor="#aaa"
            multiline
            numberOfLines={4}
            value={description}
            onChangeText={setDescription}
            textAlignVertical="top"
          />
          <View style={styles.audioRow}>
            <Text style={styles.audioHint}>
              {recordedUri ? "✅ Mémo vocal enregistré" : "Ajouter un mémo vocal (optionnel)"}
            </Text>
            <TouchableOpacity
              style={[styles.micButton, isRecording && styles.micButtonActive]}
              onPress={isRecording ? stopRecording : startRecording}
            >
              <Text style={styles.micIcon}>{isRecording ? '⏹️' : '🎤'}</Text>
            </TouchableOpacity>
          </View>
          {isRecording && (
            <View style={styles.recordingIndicator}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText}>Enregistrement en cours...</Text>
            </View>
          )}
        </View>

        {/* CARD : MÉDIA */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>PHOTO / VIDÉO</Text>
          {!mediaUri ? (
            <TouchableOpacity style={styles.uploadZone} onPress={handleMediaSelection}>
              <Text style={styles.uploadIcon}>📸</Text>
              <Text style={styles.uploadText}>Appuyer pour ajouter un média</Text>
              <Text style={styles.uploadHint}>Photo, vidéo ou galerie</Text>
            </TouchableOpacity>
          ) : (
            <View>
              <View style={styles.previewContainer}>
                {mediaType === 'video' ? (
                  <Video
                    source={{ uri: mediaUri }}
                    style={styles.preview}
                    useNativeControls
                    resizeMode={ResizeMode.COVER}
                  />
                ) : (
                  <Image source={{ uri: mediaUri }} style={styles.preview} resizeMode="cover" />
                )}
              </View>
              <TouchableOpacity style={styles.changeMedia} onPress={handleMediaSelection}>
                <Text style={styles.changeMediaText}>🔄 Changer le média</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* BOUTON ENVOYER */}
        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <Text style={styles.submitText}>⏳ Envoi en cours...</Text>
          ) : (
            <Text style={styles.submitText}>📤 Envoyer le signalement</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelButton} onPress={() => router.back()}>
          <Text style={styles.cancelText}>Annuler</Text>
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 20,
    paddingBottom: 50,
    backgroundColor: '#f0f4f0',
  },

  // HEADER
  header: {
    alignItems: 'center',
    marginBottom: 24,
    paddingTop: 20,
  },
  headerIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#2e7d32',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    elevation: 4,
  },
  headerIconText: { fontSize: 28 },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },

  // CARD
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2e7d32',
    letterSpacing: 1.2,
    marginBottom: 10,
  },

  // SÉLECTEUR CATÉGORIE
  selector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
  },
  selectorActive: {
    borderColor: '#2e7d32',
    backgroundColor: '#f0f9f1',
  },
  selectorText: { fontSize: 15, color: '#1a1a1a' },
  selectorArrow: { fontSize: 12, color: '#666' },

  // DROPDOWN
  dropdown: {
    marginTop: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
  },
  catItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  catItemActive: { backgroundColor: '#f0f9f1' },
  catText: { fontSize: 14, color: '#333' },
  catTextActive: { fontWeight: '600', color: '#2e7d32' },
  checkmark: { color: '#2e7d32', fontWeight: 'bold' },

  // TEXTAREA
  textArea: {
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    padding: 14,
    fontSize: 15,
    color: '#1a1a1a',
    minHeight: 100,
    marginBottom: 12,
  },

  // AUDIO
  audioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  audioHint: { fontSize: 13, color: '#888', flex: 1 },
  micButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#e8f5e9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#2e7d32',
  },
  micButtonActive: {
    backgroundColor: '#ffebee',
    borderColor: '#e74c3c',
  },
  micIcon: { fontSize: 20 },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: '#fff3f3',
    padding: 8,
    borderRadius: 8,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e74c3c',
    marginRight: 8,
  },
  recordingText: { fontSize: 13, color: '#e74c3c' },

  // UPLOAD / PREVIEW
  uploadZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#b0bec5',
    borderRadius: 12,
    padding: 30,
    alignItems: 'center',
    backgroundColor: '#fafafa',
  },
  uploadIcon: { fontSize: 36, marginBottom: 8 },
  uploadText: { fontSize: 15, color: '#555', fontWeight: '500' },
  uploadHint: { fontSize: 12, color: '#aaa', marginTop: 4 },
  previewContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    height: 200,
  },
  preview: { width: '100%', height: '100%' },
  changeMedia: {
    marginTop: 10,
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  changeMediaText: { fontSize: 13, color: '#555' },

  // BOUTONS
  submitButton: {
    backgroundColor: '#2e7d32',
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#2e7d32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    marginBottom: 12,
  },
  submitButtonDisabled: { opacity: 0.65 },
  submitText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.3,
  },
  cancelButton: {
    padding: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  cancelText: { color: '#888', fontSize: 15 },
});
