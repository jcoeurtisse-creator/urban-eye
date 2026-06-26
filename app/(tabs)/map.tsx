import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Image, Modal, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from 'react-native';
import ClusteredMapView from 'react-native-map-clustering';
import MapView, { Heatmap, Marker, UrlTile } from 'react-native-maps';
import { useAuth } from '../../context/AuthContext';
import { Report, useReport } from '../../context/ReportContext';

const getCategoryWeight = (cat: string): number => {
  if (cat.includes("🚨") || cat.includes("🔥")) return 1.0;
  if (cat.includes("⚠️") || cat.includes("🚓")) return 0.8;
  if (cat.includes("💧") || cat.includes("🌊")) return 0.7;
  if (cat.includes("🚧") || cat.includes("🕳️")) return 0.5;
  return 0.3;
};

const getCategoryColor = (cat: string) => {
  if (cat.includes("🚨") || cat.includes("⚠️")) return "#e74c3c";
  if (cat.includes("🚓")) return "#2980b9";
  if (cat.includes("🗑️")) return "#95a5a6";
  return "#2e7d32";
};

const formatDate = (dateString?: string) => {
  if (!dateString) return "Date inconnue";
  return new Date(dateString).toLocaleString('fr-FR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
};

const spreadOverlappingMarkers = (reports: Report[]) => {
  const seen: Record<string, number> = {};
  return reports.map(report => {
    const key = `${report.latitude.toFixed(5)}_${report.longitude.toFixed(5)}`;
    const count = seen[key] ?? 0;
    seen[key] = count + 1;
    if (count === 0) return report;
    const angle = (count * 137.5 * Math.PI) / 180;
    const radius = 0.00015 * Math.ceil(count / 8);
    return {
      ...report,
      latitude: report.latitude + radius * Math.cos(angle),
      longitude: report.longitude + radius * Math.sin(angle),
    };
  });
};
const [mapStyle, setMapStyle] = useState<'standard' | 'satellite'>('standard');
const TILE_URLS = {
  standard: 'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
};

export default function HomeScreen() {
  const [mapStyle, setMapStyle] = useState<'standard' | 'satellite'>('standard');
  const [selectedFilter, setSelectedFilter] = useState<string | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [location, setLocation] = useState<Location.LocationObjectCoords | null>(null);
  const [votes, setVotes] = useState<{ confirm: number; contest: number; myVote: string | null }>({
    confirm: 0, contest: 0, myVote: null,
  });

  const { reports, getVotes, castVote } = useReport();
  const { user, isLoading: authLoading, isPremium } = useAuth();
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => { soundRef.current?.unloadAsync(); };
  }, []);

  useEffect(() => {
    if (!authLoading && user) getLocation();
  }, [user, authLoading]);

  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const loc = await Location.getCurrentPositionAsync({});
    setLocation(loc.coords);
    mapRef.current?.animateToRegion({
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }, 1000);
  };

  const playReportAudio = async (uri: string) => {
    try {
      if (soundRef.current) await soundRef.current.unloadAsync();
      const { sound: newSound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: true });
      soundRef.current = newSound;
    } catch (error) {
      console.error("Erreur lecture audio", error);
    }
  };

  const toggleHeatmap = () => {
    if (!isPremium) {
      router.push('/premium' as any);
      return;
    }
    setShowHeatmap(prev => !prev);
  };

  const filteredReports = reports.filter(
    (r) => !selectedFilter || r.category === selectedFilter
  );

  const heatmapPoints: { latitude: number; longitude: number; weight: number }[] = filteredReports.map(r => ({
    latitude: r.latitude,
    longitude: r.longitude,
    weight: getCategoryWeight(r.category),
  }));

  return (
    <View style={styles.container}>

      <ScrollView
        horizontal
        style={styles.filterContainer}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingRight: 16 }}
      >
        {["Tous", "🚧 Voirie", "💡 Éclairage", "🚨 Accident", "⚠️ Danger", "🚓 Sécurité", "🗑️ Déchets"].map((type) => (
          <TouchableOpacity
            key={type}
            style={[
              styles.filterButton,
              (selectedFilter === type || (type === "Tous" && !selectedFilter)) && styles.filterButtonActive
            ]}
            onPress={() => setSelectedFilter(type === "Tous" ? null : type)}
          >
            <Text style={{
              color: (selectedFilter === type || (type === "Tous" && !selectedFilter)) ? 'white' : 'black',
              fontSize: 13,
            }}>
              {type}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity
        style={[styles.heatmapToggle, showHeatmap && styles.heatmapToggleActive]}
        onPress={toggleHeatmap}
      >
        <Ionicons name="flame" size={18} color={showHeatmap ? 'white' : '#e74c3c'} />
        <Text style={[styles.heatmapToggleText, showHeatmap && { color: 'white' }]}>
          {isPremium ? (showHeatmap ? 'Heatmap ON' : 'Heatmap') : '🔒 Heatmap'}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
  style={[styles.satelliteToggle, mapStyle === 'satellite' && styles.satelliteToggleActive]}
  onPress={() => setMapStyle(prev => prev === 'standard' ? 'satellite' : 'standard')}
>
  <Ionicons
    name="globe-outline"
    size={18}
    color={mapStyle === 'satellite' ? 'white' : '#2980b9'}
  />
  <Text style={[styles.satelliteToggleText, mapStyle === 'satellite' && { color: 'white' }]}>
    {mapStyle === 'satellite' ? 'Satellite ON' : 'Satellite'}
  </Text>
</TouchableOpacity>

      <ClusteredMapView
        ref={mapRef}
        style={styles.map}
        provider={undefined}
        initialRegion={{
          latitude: 6.3703,
          longitude: 2.3912,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        clusterColor="#2e7d32"
        clusterTextColor="white"
        clusterFontFamily="System"
        radius={30}
        maxZoom={20}
        minPoints={2}
        renderCluster={(cluster: any) => {
          const { id, geometry, properties } = cluster;
          const { point_count } = properties;
          const [longitude, latitude] = geometry.coordinates;

          return (
            <Marker
              key={`cluster-${id}`}
              coordinate={{ latitude, longitude }}
              onPress={() => {
                const allSpread = spreadOverlappingMarkers(filteredReports);
                const clusterReports = allSpread.filter(r => {
                  const dlat = Math.abs(r.latitude - latitude);
                  const dlng = Math.abs(r.longitude - longitude);
                  return dlat < 0.003 && dlng < 0.003;
                });
                if (clusterReports.length === 0) return;

                const lats = clusterReports.map(r => r.latitude);
                const lngs = clusterReports.map(r => r.longitude);
                const minLat = Math.min(...lats);
                const maxLat = Math.max(...lats);
                const minLng = Math.min(...lngs);
                const maxLng = Math.max(...lngs);
                const spanLat = maxLat - minLat;
                const spanLng = maxLng - minLng;
                const ZOOM_MAX = 0.0004;
                const deltaLat = Math.max(spanLat * 3, ZOOM_MAX);
                const deltaLng = Math.max(spanLng * 3, ZOOM_MAX);

                mapRef.current?.animateToRegion({
                  latitude: (minLat + maxLat) / 2,
                  longitude: (minLng + maxLng) / 2,
                  latitudeDelta: deltaLat,
                  longitudeDelta: deltaLng,
                }, 500);
              }}
            >
              <View style={styles.clusterMarker}>
                <Text style={styles.clusterText}>{point_count}</Text>
              </View>
            </Marker>
          );
        }}
      >
       <UrlTile
  urlTemplate={TILE_URLS[mapStyle]}
  maximumZ={19}
  flipY={false}
/>
        {location && (
          <Marker coordinate={{ latitude: location.latitude, longitude: location.longitude }} title="Moi">
            <View style={styles.userLocationDot} />
          </Marker>
        )}

        {showHeatmap && isPremium && heatmapPoints.length > 0 && (
          <Heatmap
            points={heatmapPoints}
            opacity={0.75}
            radius={40}
            gradient={{
              colors: ['#00ff00', '#ffff00', '#ff8800', '#ff0000'],
              startPoints: [0.1, 0.4, 0.7, 1.0],
              colorMapSize: 256,
            }}
          />
        )}

        {!showHeatmap && spreadOverlappingMarkers(filteredReports).map((report) => {
          const markerColor = getCategoryColor(report.category);
          return (
            <Marker
              key={report.id}
              coordinate={{ latitude: report.latitude, longitude: report.longitude }}
              onPress={async () => {
                setSelectedReport(report);
                setDetailModalVisible(true);
                const v = await getVotes(report.id!);
                setVotes(v);
              }}
              tracksViewChanges={true}
            >
              <View style={{
                alignItems: 'center',
                backgroundColor: 'white',
                borderRadius: 22,
                padding: 6,
                borderWidth: 3,
                borderColor: markerColor,
                elevation: 5,
                minWidth: 44,
                justifyContent: 'center',
              }}>
                <Text style={{ fontSize: 22 }}>
                  {report.category.split(' ')[0]}
                </Text>
              </View>
            </Marker>
          );
        })}
      </ClusteredMapView>

      {showHeatmap && isPremium && (
        <View style={styles.heatmapLegend}>
          <Text style={styles.legendTitle}>Densité des incidents</Text>
          <View style={styles.legendBar}>
            <View style={[styles.legendSegment, { backgroundColor: '#00ff00' }]} />
            <View style={[styles.legendSegment, { backgroundColor: '#ffff00' }]} />
            <View style={[styles.legendSegment, { backgroundColor: '#ff8800' }]} />
            <View style={[styles.legendSegment, { backgroundColor: '#ff0000' }]} />
          </View>
          <View style={styles.legendLabels}>
            <Text style={styles.legendLabel}>Faible</Text>
            <Text style={styles.legendLabel}>Élevée</Text>
          </View>
        </View>
      )}

      <Modal visible={detailModalVisible} transparent animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{selectedReport?.category}</Text>
            <Text style={styles.modalDesc}>
              {selectedReport?.description || "Aucune description fournie."}
            </Text>
            <View style={styles.infoBox}>
              <Text style={styles.modalInfo}>🕒 {formatDate(selectedReport?.created_at)}</Text>
              <Text style={styles.modalInfo}>
                📍 Lat: {selectedReport?.latitude.toFixed(5)} | Long: {selectedReport?.longitude.toFixed(5)}
              </Text>
              {selectedReport?.status && (
                <Text style={styles.modalInfo}>📋 Statut : {selectedReport.status}</Text>
              )}
            </View>

            <View style={styles.voteSection}>
              <Text style={styles.voteLabel}>Cet incident existe-t-il toujours ?</Text>
              <View style={styles.voteRow}>
                <TouchableOpacity
                  style={[styles.voteButton, votes.myVote === 'confirm' && styles.voteButtonActiveConfirm]}
                  onPress={async () => {
                    await castVote(selectedReport!.id!, 'confirm');
                    const v = await getVotes(selectedReport!.id!);
                    setVotes(v);
                  }}
                >
                  <Text style={styles.voteIcon}>👍</Text>
                  {isPremium && (
                    <Text style={[styles.voteCount, votes.myVote === 'confirm' && { color: 'white' }]}>
                      {votes.confirm}
                    </Text>
                  )}
                  <Text style={[styles.voteText, votes.myVote === 'confirm' && { color: 'white' }]}>
                    Confirmer
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.voteButton, votes.myVote === 'contest' && styles.voteButtonActiveContest]}
                  onPress={async () => {
                    await castVote(selectedReport!.id!, 'contest');
                    const v = await getVotes(selectedReport!.id!);
                    setVotes(v);
                  }}
                >
                  <Text style={styles.voteIcon}>👎</Text>
                  {isPremium && (
                    <Text style={[styles.voteCount, votes.myVote === 'contest' && { color: 'white' }]}>
                      {votes.contest}
                    </Text>
                  )}
                  <Text style={[styles.voteText, votes.myVote === 'contest' && { color: 'white' }]}>
                    Résolu / Faux
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {selectedReport?.image_url && (
              <Image source={{ uri: selectedReport.image_url }} style={styles.modalImage} resizeMode="cover" />
            )}
            {selectedReport?.audio_url && (
              <TouchableOpacity style={styles.audioButton} onPress={() => playReportAudio(selectedReport.audio_url!)}>
                <Text style={{ color: 'white', fontWeight: 'bold' }}>🎵 Écouter le vocal</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => {
                soundRef.current?.stopAsync();
                setDetailModalVisible(false);
              }}
            >
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={styles.locateButton} onPress={getLocation}>
        <Ionicons name="locate" size={28} color="#2e7d32" />
      </TouchableOpacity>

      <TouchableOpacity style={styles.fab} onPress={() => router.push('/(tabs)/report' as any)}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  filterContainer: { position: 'absolute', top: 50, zIndex: 10, paddingLeft: 10 },
  filterButton: {
    backgroundColor: 'white', paddingHorizontal: 15, paddingVertical: 8,
    borderRadius: 20, marginRight: 8, elevation: 4,
  },
  filterButtonActive: { backgroundColor: '#2e7d32' },
  heatmapToggle: {
    position: 'absolute', top: 100, right: 12, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'white', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, elevation: 4, borderWidth: 1.5, borderColor: '#e74c3c',
  },
  heatmapToggleActive: { backgroundColor: '#e74c3c', borderColor: '#e74c3c' },
  heatmapToggleText: { fontSize: 12, fontWeight: '600', color: '#e74c3c' },
  heatmapLegend: {
    position: 'absolute', bottom: 160, left: 12,
    backgroundColor: 'white', borderRadius: 12,
    padding: 10, elevation: 4, minWidth: 140,
  },
  satelliteToggle: {
  position: 'absolute', top: 145, right: 12, zIndex: 10,
  flexDirection: 'row', alignItems: 'center', gap: 6,
  backgroundColor: 'white', paddingHorizontal: 12, paddingVertical: 8,
  borderRadius: 20, elevation: 4, borderWidth: 1.5, borderColor: '#2980b9',
},
satelliteToggleActive: { backgroundColor: '#2980b9', borderColor: '#2980b9' },
satelliteToggleText: { fontSize: 12, fontWeight: '600', color: '#2980b9' },
  legendTitle: { fontSize: 11, fontWeight: '600', color: '#333', marginBottom: 6 },
  legendBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 4 },
  legendSegment: { flex: 1 },
  legendLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  legendLabel: { fontSize: 10, color: '#888' },
  markerWrapper: { alignItems: 'center' },
  markerBubble: {
    backgroundColor: 'white', borderRadius: 22, padding: 4,
    borderWidth: 3, elevation: 5, minWidth: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  markerEmoji: { fontSize: 24 },
  markerArrow: {
    width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6,
    borderTopWidth: 10, borderLeftColor: 'transparent',
    borderRightColor: 'transparent', marginTop: -2,
  },
  userLocationDot: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#4285F4', borderWidth: 3, borderColor: 'white', elevation: 5,
  },
  fab: {
    position: 'absolute', bottom: 20, right: 20, backgroundColor: '#2e7d32',
    width: 60, height: 60, borderRadius: 30, justifyContent: 'center',
    alignItems: 'center', elevation: 8,
  },
  fabText: { color: 'white', fontSize: 35 },
  locateButton: {
    position: 'absolute', bottom: 95, right: 25, backgroundColor: 'white',
    width: 50, height: 50, borderRadius: 25, justifyContent: 'center',
    alignItems: 'center', elevation: 6,
  },
  modalContainer: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: {
    backgroundColor: 'white', padding: 20,
    borderTopLeftRadius: 30, borderTopRightRadius: 30, minHeight: 300,
  },
  modalHandle: {
    width: 40, height: 5, backgroundColor: '#ddd',
    borderRadius: 10, alignSelf: 'center', marginBottom: 15,
  },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 5 },
  modalDesc: { fontSize: 16, color: '#34495e', marginBottom: 10 },
  infoBox: { marginBottom: 10 },
  modalInfo: { fontSize: 13, color: '#7f8c8d', marginBottom: 2 },
  modalImage: { width: '100%', height: 220, borderRadius: 15, marginTop: 10 },
  audioButton: {
    backgroundColor: '#3498db', padding: 15,
    borderRadius: 12, alignItems: 'center', marginTop: 15,
  },
  closeButton: {
    backgroundColor: '#2e7d32', padding: 15,
    borderRadius: 12, alignItems: 'center', marginTop: 10,
  },
  clusterMarker: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#2e7d32', justifyContent: 'center',
    alignItems: 'center', elevation: 6,
    borderWidth: 3, borderColor: 'white',
  },
  clusterText: { color: 'white', fontWeight: '700', fontSize: 15 },
  voteSection: { marginTop: 15, marginBottom: 10 },
  voteLabel: { fontSize: 13, color: '#666', marginBottom: 10, fontWeight: '600' },
  voteRow: { flexDirection: 'row', gap: 10 },
  voteButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, backgroundColor: '#f5f5f5', borderRadius: 12, paddingVertical: 12,
    borderWidth: 1.5, borderColor: '#e0e0e0',
  },
  voteButtonActiveConfirm: { backgroundColor: '#2e7d32', borderColor: '#2e7d32' },
  voteButtonActiveContest: { backgroundColor: '#e74c3c', borderColor: '#e74c3c' },
  voteIcon: { fontSize: 18 },
  voteCount: { fontSize: 15, fontWeight: '700', color: '#333' },
  voteText: { fontSize: 13, color: '#333', fontWeight: '500' },
});
