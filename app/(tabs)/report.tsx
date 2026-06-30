import { Audio, ResizeMode, Video } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert, FlatList, Image, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { getCategoryInfo } from '../../utils/categoryHelper';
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
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('🚧 Voirie & Routes');
  const [description, setDescription] = useState('');
  const [mediaFiles, setMediaFiles] = useState<{ uri: string; type: 'image' | 'video' }[]>([]);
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
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: type === 'photo' ? ImagePicker.MediaTypeOptions.Images : ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true, quality: 0.7,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      setMediaFiles(prev => [...prev, { uri: asset.uri, type: asset.type as 'image' | 'video' }]);
    }
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsMultipleSelection: true,
      quality: 0.7,
    });
    if (!result.canceled) {
      const newFiles = result.assets.map(a => ({ uri: a.uri, type: a.type as 'image' | 'video' }));
      setMediaFiles(prev => [...prev, ...newFiles]);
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
      const images = mediaFiles.filter(f => f.type === 'image').map(f => f.uri);
      const firstVideo = mediaFiles.find(f => f.type === 'video')?.uri ?? null;
      await addReport({
        title: title.trim() || null,
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        category,
        description,
        images,
        video: firstVideo,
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
            <Ionicons name="location" size={24} color="#386a20" />
          </View>
          <Text style={styles.title}>Nouveau Signalement</Text>
          <Text style={styles.subtitle}>Signalez un problème dans votre quartier</Text>
        </View>

        {/* CARD : TITRE DU SIGNALEMENT */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>TITRE DU SIGNALEMENT</Text>
          <TextInput
            style={styles.textInput}
            placeholder="ex: Café Pierre Bleue, Nid-de-poule..."
            placeholderTextColor="#aaa"
            value={title}
            onChangeText={setTitle}
          />
        </View>

        {/* CARD : CATÉGORIE */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>CATÉGORIE</Text>
          <TouchableOpacity
            style={[styles.selector, showCategories && styles.selectorActive]}
            onPress={() => setShowCategories(!showCategories)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {(() => {
                const catInfo = getCategoryInfo(category);
                return (
                  <>
                    {catInfo.type === 'Ionicons' && (
                      <Ionicons name={catInfo.icon as any} size={20} color={catInfo.color} />
                    )}
                    {catInfo.type === 'MaterialCommunityIcons' && (
                      <MaterialCommunityIcons name={catInfo.icon as any} size={20} color={catInfo.color} />
                    )}
                    {catInfo.type === 'MaterialIcons' && (
                      <MaterialIcons name={catInfo.icon as any} size={20} color={catInfo.color} />
                    )}
                    <Text style={styles.selectorText}>{catInfo.label}</Text>
                  </>
                );
              })()}
            </View>
            <Ionicons name={showCategories ? "chevron-up" : "chevron-down"} size={20} color="#555" />
          </TouchableOpacity>

          {showCategories && (
            <View style={styles.dropdown}>
              <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                {categories.map(cat => {
                  const catInfo = getCategoryInfo(cat);
                  const isSelected = cat === category;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catItem, isSelected && styles.catItemActive]}
                      onPress={() => { setCategory(cat); setShowCategories(false); }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        {catInfo.type === 'Ionicons' && (
                          <Ionicons name={catInfo.icon as any} size={18} color={isSelected ? '#386a20' : '#555'} />
                        )}
                        {catInfo.type === 'MaterialCommunityIcons' && (
                          <MaterialCommunityIcons name={catInfo.icon as any} size={18} color={isSelected ? '#386a20' : '#555'} />
                        )}
                        {catInfo.type === 'MaterialIcons' && (
                          <MaterialIcons name={catInfo.icon as any} size={18} color={isSelected ? '#386a20' : '#555'} />
                        )}
                        <Text style={[styles.catText, isSelected && styles.catTextActive]}>
                          {catInfo.label}
                        </Text>
                      </View>
                      {isSelected && <Ionicons name="checkmark" size={18} color="#386a20" />}
                    </TouchableOpacity>
                  );
                })}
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Ionicons
                name={recordedUri ? "checkmark-circle-outline" : "mic-outline"}
                size={18}
                color={recordedUri ? "#386a20" : "#777"}
              />
              <Text style={styles.audioHint}>
                {recordedUri ? "Mémo vocal enregistré" : "Ajouter un mémo vocal (optionnel)"}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.micButton, isRecording && styles.micButtonActive]}
              onPress={isRecording ? stopRecording : startRecording}
            >
              <Ionicons name={isRecording ? 'square' : 'mic'} size={20} color="white" />
            </TouchableOpacity>
          </View>
          {isRecording && (
            <View style={styles.recordingIndicator}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText}>Enregistrement en cours...</Text>
            </View>
          )}
        </View>

        {/* CARD : MÉDIAS (multiple) */}
        <View style={styles.card}>
          <View style={styles.mediaHeader}>
            <Text style={styles.cardLabel}>PHOTOS / VIDÉOS</Text>
            {mediaFiles.length > 0 && (
              <Text style={styles.mediaCount}>{mediaFiles.length} fichier{mediaFiles.length > 1 ? 's' : ''}</Text>
            )}
          </View>

          {/* Grille de prévisualisations */}
          {mediaFiles.length > 0 && (
            <FlatList
              data={mediaFiles}
              keyExtractor={(_, i) => i.toString()}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 12 }}
              renderItem={({ item, index }) => (
                <View style={styles.thumbContainer}>
                  {item.type === 'video' ? (
                    <Video
                      source={{ uri: item.uri }}
                      style={styles.thumb}
                      resizeMode={ResizeMode.COVER}
                      isMuted
                    />
                  ) : (
                    <Image source={{ uri: item.uri }} style={styles.thumb} resizeMode="cover" />
                  )}
                  {item.type === 'video' && (
                    <View style={styles.videoTag}>
                      <Ionicons name="play" size={10} color="white" style={{ marginRight: 2 }} />
                      <Text style={styles.videoTagText}>Vidéo</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() => setMediaFiles(prev => prev.filter((_, i2) => i2 !== index))}
                  >
                    <Ionicons name="close" size={12} color="white" />
                  </TouchableOpacity>
                </View>
              )}
            />
          )}

          <TouchableOpacity style={styles.uploadZone} onPress={handleMediaSelection}>
            <Ionicons
              name={mediaFiles.length > 0 ? "add" : "camera"}
              size={32}
              color="#386a20"
              style={{ marginBottom: 6 }}
            />
            <Text style={styles.uploadText}>
              {mediaFiles.length > 0 ? "Ajouter d'autres fichiers" : 'Appuyer pour ajouter un média'}
            </Text>
            <Text style={styles.uploadHint}>Photo, vidéo ou galerie (multiple)</Text>
          </TouchableOpacity>
        </View>

        {/* BOUTON ENVOYER */}
        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
            <Ionicons
              name={isSubmitting ? "hourglass-outline" : "paper-plane"}
              size={18}
              color="white"
            />
            <Text style={styles.submitText}>
              {isSubmitting ? "Envoi en cours..." : "Envoyer le signalement"}
            </Text>
          </View>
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
    backgroundColor: '#FAFDF6',
  },

  // HEADER
  header: {
    alignItems: 'center',
    marginBottom: 24,
    paddingTop: 20,
  },
  headerIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#D0E8C4',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    elevation: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1c1c1c',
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
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    borderWidth: 1,
    borderColor: '#E1E4DC',
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#386a20',
    letterSpacing: 1.2,
    marginBottom: 10,
  },

  // SÉLECTEUR CATÉGORIE
  selector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FAFDF6',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0E8C4',
  },
  selectorActive: {
    borderColor: '#386a20',
    backgroundColor: '#E8F5E9',
  },
  selectorText: { fontSize: 15, color: '#1c1c1c', fontWeight: '500' },
  selectorArrow: { fontSize: 12, color: '#666' },

  // DROPDOWN
  dropdown: {
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0E8C4',
    overflow: 'hidden',
    backgroundColor: 'white',
  },
  catItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#FAFDF6',
  },
  catItemActive: { backgroundColor: '#E8F5E9' },
  catText: { fontSize: 14, color: '#333' },
  catTextActive: { fontWeight: '600', color: '#386a20' },
  checkmark: { color: '#386a20', fontWeight: 'bold' },

  // INPUT TEXT & TEXTAREA
  textInput: {
    backgroundColor: '#FAFDF6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0E8C4',
    padding: 14,
    fontSize: 15,
    color: '#1c1c1c',
  },
  textArea: {
    backgroundColor: '#FAFDF6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0E8C4',
    padding: 14,
    fontSize: 15,
    color: '#1c1c1c',
    minHeight: 100,
    marginBottom: 12,
  },

  // AUDIO
  audioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  audioHint: { fontSize: 13, color: '#666', flex: 1 },
  micButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#386a20',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
  micButtonActive: {
    backgroundColor: '#ba1a1a',
  },
  micIcon: { fontSize: 20 },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: '#ffdad6',
    padding: 8,
    borderRadius: 8,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ba1a1a',
    marginRight: 8,
  },
  recordingText: { fontSize: 13, color: '#410002', fontWeight: '500' },

  // UPLOAD / PREVIEW
  uploadZone: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#386a20',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#FAFDF6',
  },
  uploadIcon: { fontSize: 36, marginBottom: 8 },
  uploadText: { fontSize: 14, color: '#386a20', fontWeight: '600' },
  uploadHint: { fontSize: 12, color: '#666', marginTop: 4 },
  mediaHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  mediaCount: { fontSize: 12, color: '#386a20', fontWeight: '700', backgroundColor: '#D0E8C4', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  thumbContainer: { width: 100, height: 100, marginRight: 10, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  thumb: { width: '100%', height: '100%' },
  videoTag: { position: 'absolute', bottom: 4, left: 4, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2, flexDirection: 'row', alignItems: 'center' },
  videoTagText: { color: 'white', fontSize: 9, fontWeight: '700' },
  removeBtn: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 10, width: 20, height: 20, justifyContent: 'center', alignItems: 'center' },
  removeBtnText: { color: 'white', fontSize: 10, fontWeight: '700' },

  // BOUTONS
  submitButton: {
    backgroundColor: '#386a20',
    padding: 16,
    borderRadius: 24,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#386a20',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    marginBottom: 12,
  },
  submitButtonDisabled: { opacity: 0.6 },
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
  cancelText: { color: '#55624c', fontSize: 15, fontWeight: '600' },
});
