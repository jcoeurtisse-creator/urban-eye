import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Alert, StyleSheet, Text, TouchableOpacity, View,
  ScrollView, ActivityIndicator, Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withRepeat,
  withSequence, Easing, interpolate, Extrapolation,
} from 'react-native-reanimated';

// ── Types ───────────────────────────────────────────────────────
type DetectionMode = 'photo' | 'video';
type Stage = 'idle' | 'uploading' | 'processing' | 'downloading' | 'done' | 'error';

interface DetectionResult {
  uri: string;
  markdown: string;
}

const BASE_URL = 'https://samdutse-pothole-detector-yolov8.hf.space';

async function detectWithGradio(
  fileUri: string,
  mode: DetectionMode,
  conf: number,
  iou: number,
  onStageChange: (stage: Stage) => void,
): Promise<DetectionResult> {
  onStageChange('uploading');

  // 1. Upload file
  const formData = new FormData();
  const isVideo = fileUri.endsWith('.mp4') || fileUri.endsWith('.mov') || mode === 'video';

  // Convert webp to jpg for server compatibility
  let uploadUri = fileUri;
  let uploadName = isVideo ? 'video.mp4' : 'image.jpg';
  let uploadType = isVideo ? 'video/mp4' : 'image/jpeg';
  if (!isVideo && fileUri.endsWith('.webp')) {
    const jpgPath = `${FileSystem.cacheDirectory}upload_${Date.now()}.jpg`;
    await FileSystem.copyAsync({ from: fileUri, to: jpgPath });
    uploadUri = jpgPath;
  }

  formData.append('image', {
    uri: uploadUri,
    name: uploadName,
    type: uploadType,
  } as any);

  onStageChange('processing');

  const response = await fetch('https://c40f-34-16-221-3.ngrok-free.app/detect', {
    method: 'POST',
    body: formData,
    headers: {
      // ⚠️ Ne PAS définir 'Content-Type' manuellement ici.
      // fetch le génère automatiquement avec le bon "boundary" pour multipart/form-data.
      // Le définir manuellement supprime le boundary et cause un 422 côté FastAPI.
      'ngrok-skip-browser-warning': 'true',
    },
  });

  if (!response.ok) {
    // Log le body complet pour diagnostiquer le 422 FastAPI
    const errorBody = await response.text();
    console.error('FastAPI error body:', errorBody);
    throw new Error(`Detection failed with status ${response.status}: ${errorBody}`);
  }

  onStageChange('downloading');

  let resultUri = '';
  let markdown = '';

  try {
    const json = await response.json();
    console.log('Server response keys:', Object.keys(json));
    resultUri = json.uri || json.image_url || json.url || '';
    if (!resultUri && json.image) {
      resultUri = json.image.startsWith('data:') ? json.image : `data:image/jpeg;base64,${json.image}`;
    }
    markdown = json.markdown || json.text || '';

    // Save any base64 result to disk so expo-video / expo-image can display it
    if (resultUri.startsWith('data:')) {
      const ext = mode === 'video' ? 'mp4' : 'jpg';
      const localPath = `${FileSystem.cacheDirectory}result_${Date.now()}.${ext}`;
      const base64Data = resultUri.split(';base64,').pop();
      if (base64Data) {
        await FileSystem.writeAsStringAsync(localPath, base64Data, { encoding: 'base64' });
        resultUri = localPath;
      }
    }
    console.log('Result URI:', resultUri);
  } catch (e) {
    console.warn('Failed to parse JSON response', e);
  }

  onStageChange('done');
  return { uri: resultUri, markdown };
}

// ── Component ──────────────────────────────────────────────────
export default function DetectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<DetectionMode>('photo');
  const [sourceUri, setSourceUri] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [conf, setConf] = useState(0.25);
  const [iou, setIou] = useState(0.45);

  // ── Video players (expo-video) ──────────────────────────────
  const sourcePlayer = useVideoPlayer(sourceUri ?? '', p => {
    p.loop = true;
    p.muted = true;
    if (sourceUri) p.play();
  });
  const resultPlayer = useVideoPlayer(result?.uri ?? '', p => {
    p.loop = true;
    p.muted = true;
    if (result?.uri) p.play();
  });

  // Sync players when URIs change
  useEffect(() => {
    if (sourceUri && mode === 'video') { sourcePlayer.replace(sourceUri); sourcePlayer.play(); }
  }, [sourceUri]);
  useEffect(() => {
    if (result?.uri && mode === 'video') { resultPlayer.replace(result.uri); resultPlayer.play(); }
  }, [result?.uri]);

  // ── Animations ─────────────────────────────────────────────
  const spinValue = useSharedValue(0);
  const uploadProgress = useSharedValue(0);
  const downloadProgress = useSharedValue(0);

  useEffect(() => {
    if (stage === 'uploading') {
      uploadProgress.value = withTiming(0.9, { duration: 8000, easing: Easing.out(Easing.quad) });
    } else if (stage === 'processing') {
      uploadProgress.value = withTiming(1, { duration: 400 });
      spinValue.value = withRepeat(withTiming(360, { duration: 800, easing: Easing.linear }), -1, false);
    } else if (stage === 'downloading') {
      spinValue.value = 0;
      downloadProgress.value = withTiming(0.85, { duration: 3000, easing: Easing.out(Easing.quad) });
    } else if (stage === 'done') {
      downloadProgress.value = withTiming(1, { duration: 300 });
    } else if (stage === 'idle') {
      uploadProgress.value = 0;
      downloadProgress.value = 0;
      spinValue.value = 0;
    }
  }, [stage]);

  const uploadBarStyle = useAnimatedStyle(() => ({
    width: `${uploadProgress.value * 100}%`,
  }));

  const downloadBarStyle = useAnimatedStyle(() => ({
    width: `${downloadProgress.value * 100}%`,
  }));

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinValue.value}deg` }],
  }));

  // ── Pickers ────────────────────────────────────────────────
  const pickMedia = useCallback(async () => {
    const permRes = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permRes.granted) {
      Alert.alert('Permission requise', 'Autorisez l\'accès à la galerie pour continuer.');
      return;
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: mode === 'photo' ? ['images'] : ['videos'],
      quality: 0.8,
      allowsEditing: false,
    });

    if (!pickerResult.canceled && pickerResult.assets[0]) {
      console.log('Asset URI (gallery):', pickerResult.assets[0].uri);
      setSourceUri(pickerResult.assets[0].uri);
      setResult(null);
      setStage('idle');
      setErrorMsg('');
    }
  }, [mode]);

  const takePhoto = useCallback(async () => {
    const permRes = await ImagePicker.requestCameraPermissionsAsync();
    if (!permRes.granted) {
      Alert.alert('Permission requise', 'Autorisez l\'accès à la caméra pour continuer.');
      return;
    }

    const pickerResult = await ImagePicker.launchCameraAsync({
      mediaTypes: mode === 'photo' ? ['images'] : ['videos'],
      quality: 0.8,
    });

    if (!pickerResult.canceled && pickerResult.assets[0]) {
      console.log('Asset URI (camera):', pickerResult.assets[0].uri);
      setSourceUri(pickerResult.assets[0].uri);
      setResult(null);
      setStage('idle');
      setErrorMsg('');
    }
  }, [mode]);

  // ── Run detection ──────────────────────────────────────────
  const runDetection = useCallback(async () => {
    if (!sourceUri) return;
    setResult(null);
    setErrorMsg('');

    try {
      const res = await detectWithGradio(sourceUri, mode, conf, iou, setStage);
      setResult(res);
    } catch (err: any) {
      console.error('Detection error:', err);
      setStage('error');
      setErrorMsg(err?.message || 'Erreur de détection. Réessayez.');
    }
  }, [sourceUri, mode, conf, iou]);

  // ── Save result ────────────────────────────────────────────
  const saveResult = useCallback(async () => {
    if (!result?.uri) return;
    try {
      let finalUri = result.uri;
      // If it's already a local file path, use it directly
      if (!result.uri.startsWith('file://') && !result.uri.startsWith('/data')) {
        // Remote URL – download it first
        const ext = mode === 'photo' ? 'jpg' : 'mp4';
        const localPath = `${FileSystem.cacheDirectory}share_${Date.now()}.${ext}`;
        const dl = await FileSystem.downloadAsync(result.uri, localPath);
        finalUri = dl.uri;
      }
      await Sharing.shareAsync(finalUri, {
        mimeType: mode === 'photo' ? 'image/jpeg' : 'video/mp4',
        dialogTitle: mode === 'photo' ? "Enregistrer l'image" : "Enregistrer la vidéo",
      });
    } catch (e) {
      console.error('saveResult error:', e);
      Alert.alert('Erreur', 'Impossible de partager le fichier.');
    }
  }, [result, mode]);

  const reset = () => {
    setSourceUri(null);
    setResult(null);
    setStage('idle');
    setErrorMsg('');
    uploadProgress.value = 0;
    downloadProgress.value = 0;
    spinValue.value = 0;
  };

  // ── Helpers ────────────────────────────────────────────────
  const stageIsActive = (s: Stage) => {
    const order: Stage[] = ['idle', 'uploading', 'processing', 'downloading', 'done'];
    return order.indexOf(stage) >= order.indexOf(s);
  };

  // ── Render ─────────────────────────────────────────────────
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#1a1a1a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scanner de chaussée</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Mode Tabs */}
        <View style={styles.modeTabs}>
          <TouchableOpacity
            style={[styles.modeTab, mode === 'photo' && styles.modeTabActive]}
            onPress={() => { setMode('photo'); reset(); }}
          >
            <Ionicons name="image-outline" size={18} color={mode === 'photo' ? '#fff' : '#386a20'} />
            <Text style={[styles.modeTabText, mode === 'photo' && styles.modeTabTextActive]}>Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeTab, mode === 'video' && styles.modeTabActive]}
            onPress={() => { setMode('video'); reset(); }}
          >
            <Ionicons name="videocam-outline" size={18} color={mode === 'video' ? '#fff' : '#386a20'} />
            <Text style={[styles.modeTabText, mode === 'video' && styles.modeTabTextActive]}>Vidéo</Text>
          </TouchableOpacity>
        </View>

        {/* Media preview / picker */}
        {!sourceUri ? (
          <View style={styles.pickerArea}>
            <View style={styles.pickerIconCircle}>
              <MaterialCommunityIcons
                name={mode === 'photo' ? 'image-search-outline' : 'video-check-outline'}
                size={48}
                color="#386a20"
              />
            </View>
            <Text style={styles.pickerTitle}>
              {mode === 'photo' ? 'Sélectionnez une image' : 'Sélectionnez une vidéo'}
            </Text>
            <Text style={styles.pickerSubtitle}>de route à analyser</Text>

            <View style={styles.pickerBtns}>
              <TouchableOpacity style={styles.pickerBtn} onPress={pickMedia}>
                <Ionicons name="folder-open-outline" size={20} color="#386a20" />
                <Text style={styles.pickerBtnText}>Galerie</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pickerBtn} onPress={takePhoto}>
                <Ionicons name="camera-outline" size={20} color="#386a20" />
                <Text style={styles.pickerBtnText}>Caméra</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.previewContainer}>
            {mode === 'photo' ? (
              <Image
                source={{ uri: sourceUri }}
                style={styles.previewImage}
                contentFit="contain"
                cachePolicy="none"
              />
            ) : (
              <VideoView
                player={sourcePlayer}
                style={styles.previewImage}
                contentFit="contain"
                nativeControls
              />
            )}
            <TouchableOpacity style={styles.changeMediaBtn} onPress={pickMedia}>
              <Ionicons name="swap-horizontal" size={16} color="#386a20" />
              <Text style={styles.changeMediaText}>Changer</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Confidence / IoU Sliders */}
        {sourceUri && stage === 'idle' && (
          <View style={styles.paramsCard}>
            <Text style={styles.paramLabel}>Confidence: {conf.toFixed(2)}</Text>
            <View style={styles.paramSlider}>
              {[0.1, 0.25, 0.5, 0.75].map(v => (
                <TouchableOpacity
                  key={v}
                  style={[styles.paramChip, conf === v && styles.paramChipActive]}
                  onPress={() => setConf(v)}
                >
                  <Text style={[styles.paramChipText, conf === v && styles.paramChipTextActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.paramLabel, { marginTop: 12 }]}>IoU: {iou.toFixed(2)}</Text>
            <View style={styles.paramSlider}>
              {[0.3, 0.45, 0.6, 0.8].map(v => (
                <TouchableOpacity
                  key={v}
                  style={[styles.paramChip, iou === v && styles.paramChipActive]}
                  onPress={() => setIou(v)}
                >
                  <Text style={[styles.paramChipText, iou === v && styles.paramChipTextActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Launch button */}
        {sourceUri && stage === 'idle' && (
          <TouchableOpacity style={styles.launchBtn} onPress={runDetection}>
            <MaterialCommunityIcons name="radar" size={20} color="#fff" />
            <Text style={styles.launchBtnText}>Scanner la route</Text>
          </TouchableOpacity>
        )}

        {/* ── Progress stages ─────────────────────────────────── */}
        {stage !== 'idle' && stage !== 'error' && (
          <View style={styles.progressCard}>
            {/* Stage 1: Upload */}
            <View style={[styles.stageRow, { opacity: stageIsActive('uploading') ? 1 : 0.35 }]}>
              <View style={styles.stageHeader}>
                <Text style={styles.stageLabel}>Envoi {mode === 'photo' ? 'de l\'image' : 'de la vidéo'}</Text>
                {stage === 'uploading' && <ActivityIndicator size="small" color="#386a20" />}
                {stageIsActive('processing') && <Ionicons name="checkmark-circle" size={18} color="#2e7d32" />}
              </View>
              <View style={styles.progressTrack}>
                <Animated.View style={[styles.progressFill, uploadBarStyle]} />
              </View>
            </View>

            {/* Stage 2: Processing */}
            <View style={[styles.stageRow, { opacity: stageIsActive('processing') ? 1 : 0.35 }]}>
              <View style={styles.stageHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {stage === 'processing' && (
                    <Animated.View style={spinnerStyle}>
                      <MaterialCommunityIcons name="cog" size={16} color="#386a20" />
                    </Animated.View>
                  )}
                  <Text style={styles.stageLabel}>Analyse des nids-de-poule</Text>
                </View>
                {stageIsActive('downloading') && <Ionicons name="checkmark-circle" size={18} color="#2e7d32" />}
              </View>
              <Text style={styles.stageSub}>
                {stage === 'processing' ? 'Analyse de la route en cours…'
                  : stageIsActive('downloading') ? 'Analyse terminée'
                  : 'En attente de l\'envoi'}
              </Text>
            </View>

            {/* Stage 3: Download */}
            <View style={[styles.stageRow, { opacity: stageIsActive('downloading') ? 1 : 0.35 }]}>
              <View style={styles.stageHeader}>
                <Text style={styles.stageLabel}>Réception du résultat</Text>
                {/* Loader actif pendant l'attente du fichier final */}
                {stage === 'downloading' && <ActivityIndicator size="small" color="#386a20" />}
                {stage === 'done' && <Ionicons name="checkmark-circle" size={18} color="#2e7d32" />}
              </View>
              
              {/* Sous-texte dynamique pour montrer que l'application attend activement */}
              <Text style={[styles.stageSub, { marginBottom: 6 }]}>
                {stage === 'downloading' ? 'Le serveur prépare votre rendu annoté…'
                  : stage === 'done' ? 'Fichier reçu et prêt !'
                  : 'En attente de la fin de l\'analyse'}
              </Text>

              <View style={styles.progressTrack}>
                <Animated.View style={[styles.progressFill, downloadBarStyle]} />
              </View>
            </View>

            {/* Done banner */}
            {stage === 'done' && (
              <View style={styles.doneBanner}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Ionicons name="checkmark-circle" size={22} color="#2e7d32" />
                  <Text style={styles.doneText}>
                    {mode === 'photo' ? 'Image annotée prête' : 'Vidéo annotée prête'}
                  </Text>
                </View>
                <TouchableOpacity style={styles.downloadBtn} onPress={saveResult}>
                  <Ionicons name="download-outline" size={20} color="#386a20" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Error */}
        {stage === 'error' && (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle" size={24} color="#d32f2f" />
            <Text style={styles.errorText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={runDetection}>
              <Text style={styles.retryBtnText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Result preview */}
        {result && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Résultat</Text>
            {mode === 'photo' ? (
              <Image
                source={{ uri: result.uri }}
                style={styles.resultImage}
                contentFit="contain"
                cachePolicy="none"
              />
            ) : (
              <VideoView
                player={resultPlayer}
                style={styles.resultImage}
                contentFit="contain"
                nativeControls
              />
            )}
            {result.markdown ? (
              <View style={styles.markdownCard}>
                <Text style={styles.markdownText}>{result.markdown}</Text>
              </View>
            ) : null}
          </View>
        )}

        {/* Restart */}
        {stage === 'done' && (
          <TouchableOpacity style={styles.restartBtn} onPress={reset}>
            <Ionicons name="refresh" size={18} color="#386a20" />
            <Text style={styles.restartBtnText}>Relancer la démo</Text>
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6faf2' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#e4e9df',
    backgroundColor: '#FAFDF6',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#eef3e8', justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },

  scrollContent: { padding: 16 },

  // Mode tabs
  modeTabs: {
    flexDirection: 'row', backgroundColor: '#eef3e8', borderRadius: 14,
    padding: 4, marginBottom: 20,
  },
  modeTab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 12,
  },
  modeTabActive: { backgroundColor: '#386a20' },
  modeTabText: { fontSize: 14, fontWeight: '600', color: '#386a20' },
  modeTabTextActive: { color: '#fff' },

  // Picker area
  pickerArea: {
    backgroundColor: '#fff', borderRadius: 20, padding: 32,
    alignItems: 'center', borderWidth: 2, borderColor: '#d4e8c6',
    borderStyle: 'dashed',
  },
  pickerIconCircle: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: '#eef3e8', justifyContent: 'center', alignItems: 'center',
    marginBottom: 16,
  },
  pickerTitle: { fontSize: 17, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  pickerSubtitle: { fontSize: 13, color: '#777', marginBottom: 20 },
  pickerBtns: { flexDirection: 'row', gap: 12 },
  pickerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#eef3e8', paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: 12,
  },
  pickerBtnText: { fontSize: 14, fontWeight: '600', color: '#386a20' },

  // Preview
  previewContainer: {
    width: '100%',
    height: 240,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
    marginBottom: 16,
  },
  previewImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  changeMediaBtn: {
    position: 'absolute', top: 12, right: 12, flexDirection: 'row',
    alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
  },
  changeMediaText: { fontSize: 12, fontWeight: '600', color: '#386a20' },

  // Params
  paramsCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    marginBottom: 16, elevation: 1,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  paramLabel: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 8 },
  paramSlider: { flexDirection: 'row', gap: 8 },
  paramChip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10,
    backgroundColor: '#eef3e8',
  },
  paramChipActive: { backgroundColor: '#386a20' },
  paramChipText: { fontSize: 13, fontWeight: '600', color: '#386a20' },
  paramChipTextActive: { color: '#fff' },

  // Launch
  launchBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: '#386a20', paddingVertical: 14,
    borderRadius: 14, marginBottom: 16, elevation: 3,
    shadowColor: '#386a20', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
  },
  launchBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  // Progress
  progressCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    marginBottom: 16, elevation: 1,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  stageRow: { marginBottom: 18 },
  stageHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 6,
  },
  stageLabel: { fontSize: 14, fontWeight: '600', color: '#1a1a1a' },
  stageSub: { fontSize: 13, color: '#888', marginLeft: 24 },
  progressTrack: {
    height: 6, backgroundColor: '#eef3e8', borderRadius: 99, overflow: 'hidden',
  },
  progressFill: {
    height: '100%', backgroundColor: '#386a20', borderRadius: 99,
  },
  doneBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#eef3e8', padding: 14, borderRadius: 12, marginTop: 4,
  },
  doneText: { fontSize: 14, fontWeight: '600', color: '#1a1a1a' },
  downloadBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#d4e8c6', justifyContent: 'center', alignItems: 'center',
  },

  // Error
  errorCard: {
    backgroundColor: '#fef2f2', borderRadius: 16, padding: 20,
    alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#fecaca',
  },
  errorText: { fontSize: 13, color: '#d32f2f', marginVertical: 8, textAlign: 'center' },
  retryBtn: {
    backgroundColor: '#d32f2f', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 10,
  },
  retryBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  // Result
  resultCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    width: '100%',
  },
  resultTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a1a', marginBottom: 12 },
  resultImage: { width: '100%', height: 280, borderRadius: 12, backgroundColor: '#eaeaea' },
  markdownCard: {
    marginTop: 12, backgroundColor: '#f6faf2', borderRadius: 10, padding: 12,
  },
  markdownText: { fontSize: 13, color: '#333', lineHeight: 20 },

  // Restart
  restartBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderWidth: 2, borderColor: '#386a20', paddingVertical: 12,
    borderRadius: 14,
  },
  restartBtnText: { fontSize: 15, fontWeight: '600', color: '#386a20' },
});
