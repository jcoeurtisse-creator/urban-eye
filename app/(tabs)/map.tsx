import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { getCategoryInfo } from '../../utils/categoryHelper';
import BottomSheet, { BottomSheetBackdrop, BottomSheetScrollView, BottomSheetFlatList } from '@gorhom/bottom-sheet';
import { Audio } from 'expo-av';
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Image, ScrollView, Share, StyleSheet,
  Text, TouchableOpacity, View, useWindowDimensions,
  Platform, Linking
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ClusteredMapView from 'react-native-map-clustering';
import MapView, { Heatmap, Marker, UrlTile, Polyline } from 'react-native-maps';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

const TILE_URLS = {
  standard: 'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
};

export default function HomeScreen() {
  const [mapStyle, setMapStyle] = useState<'standard' | 'satellite'>('standard');
  const [selectedFilter, setSelectedFilter] = useState<string | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [location, setLocation] = useState<Location.LocationObjectCoords | null>(null);
  const [showSheetMenu, setShowSheetMenu] = useState(false);
  const [activeSheetTab, setActiveSheetTab] = useState<'description' | 'avis'>('description');
  const [votes, setVotes] = useState<{ confirm: number; contest: number; myVote: string | null }>({
    confirm: 0, contest: 0, myVote: null,
  });
  const [gravityVotes, setGravityVotes] = useState<{ average: number; count: number; myRating: number }>({
    average: 0, count: 0, myRating: 0,
  });
  const [isRouting, setIsRouting] = useState(false);
  const [selectedRouteMode, setSelectedRouteMode] = useState<'car' | 'moto' | 'transit' | 'walk'>('car');
  const [fabOpen, setFabOpen] = useState(false);
  const fabProgress = useSharedValue(0);

  const { reports, getVotes, castVote, getGravityVotes, castGravityVote, deleteReport } = useReport();
  const insets = useSafeAreaInsets();
  const { user, isLoading: authLoading, isPremium } = useAuth();
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  // ── Calcul temps de trajet ─────────────────────────────────────
  const travelDistance = useMemo(() => {
    if (!location || !selectedReport) return 0;
    const dLat = selectedReport.latitude - location.latitude;
    const dLon = selectedReport.longitude - location.longitude;
    const distance = Math.sqrt(dLat * dLat + dLon * dLon) * 111; // km
    return parseFloat(distance.toFixed(1));
  }, [location, selectedReport]);

  const travelTimes = useMemo(() => {
    if (!location || !selectedReport) return { walk: '--', moto: '--', car: '--', transit: '--' };
    const dist = travelDistance;
    const carTime = Math.max(1, Math.round(dist * 2.4));
    const motoTime = Math.max(1, Math.round(dist * 1.8));
    const walkTime = Math.max(1, Math.round(dist * 12));
    const transitTime = Math.max(1, Math.round(dist * 8.5));
    return {
      car: carTime < 1 ? '< 1 min' : `${carTime} min`,
      moto: motoTime < 1 ? '< 1 min' : `${motoTime} min`,
      walk: walkTime < 1 ? '< 1 min' : `${walkTime} min`,
      transit: transitTime < 1 ? '< 1 min' : `${transitTime} min`,
    };
  }, [location, selectedReport, travelDistance]);

  const [routeCoordinates, setRouteCoordinates] = useState<{latitude: number; longitude: number}[]>([]);

  const routeBadgeCoordinate = useMemo(() => {
    if (routeCoordinates.length < 2) return null;
    return routeCoordinates[Math.floor(routeCoordinates.length / 2)]; // midpoint of real route
  }, [routeCoordinates]);

  // ── Bottom Sheet ──────────────────────────────────────────────
  const bottomSheetRef = useRef<BottomSheet>(null);
  const animatedIndex = useSharedValue(-1);
  const { height: SCREEN_HEIGHT } = useWindowDimensions();
  const TAB_BAR_HEIGHT = 65;
  // En px : le bas du sheet colle pile sur la tab bar
  const snapPoints = useMemo(
    () => [SCREEN_HEIGHT * 0.45 - TAB_BAR_HEIGHT, SCREEN_HEIGHT - TAB_BAR_HEIGHT - 20],
    [SCREEN_HEIGHT]
  );

  // Fermer le sheet quand on appuie ailleurs
  const handleSheetClose = useCallback(() => {
    bottomSheetRef.current?.close();
    soundRef.current?.stopAsync();
    setSelectedReport(null);
    setIsRouting(false);
  }, []);

  // ─────────────────────────────────────────────────────────────

  const openReportSheet = async (report: Report) => {
    setSelectedReport(report);
    setIsRouting(false);
    setShowSheetMenu(false);
    setActiveSheetTab('description');
    bottomSheetRef.current?.snapToIndex(0);
    const v = await getVotes(report.id!);
    setVotes(v);
    const gv = await getGravityVotes(report.id!);
    setGravityVotes(gv);
  };

  useEffect(() => {
    if (isRouting && location && selectedReport) {
      // Map OSRM profile from selectedRouteMode
      const osrmProfile = selectedRouteMode === 'walk' ? 'foot'
        : selectedRouteMode === 'moto' ? 'bike'
        : 'car'; // car & transit both use driving

      const fetchOSRMRoute = async (
        from: { latitude: number; longitude: number },
        to: { latitude: number; longitude: number }
      ): Promise<{ latitude: number; longitude: number }[]> => {
        try {
          const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson`;
          const res = await fetch(url);
          const json = await res.json();
          if (json.code !== 'Ok') return [from, to]; // fallback straight line
          return json.routes[0].geometry.coordinates.map(([lng, lat]: number[]) => ({
            latitude: lat,
            longitude: lng,
          }));
        } catch {
          return [from, to]; // fallback straight line on network error
        }
      };

      fetchOSRMRoute(
        { latitude: location.latitude, longitude: location.longitude },
        { latitude: selectedReport.latitude, longitude: selectedReport.longitude }
      ).then((coords) => {
        setRouteCoordinates(coords);
        setTimeout(() => {
          mapRef.current?.fitToCoordinates(coords, {
            edgePadding: { top: 180, right: 50, bottom: 320, left: 50 },
            animated: true,
          });
        }, 300);
      });
    } else if (!isRouting) {
      setRouteCoordinates([]);
    }
  }, [isRouting, location, selectedReport, selectedRouteMode]);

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
    if (!isPremium) { router.push('/premium' as any); return; }
    setShowHeatmap(prev => !prev);
  };

  const handleOpenNavigation = (latitude: number, longitude: number, title: string) => {
    const latLng = `${latitude},${longitude}`;
    const label = encodeURIComponent(title || "Signalement");

    const url = Platform.select({
      ios: `maps://maps.apple.com/?daddr=${latLng}&q=${label}`,
      android: `geo:0,0?q=${latLng}(${label})`,
    });
    const fallback = `https://www.google.com/maps/dir/?api=1&destination=${latLng}`;

    if (url) {
      Linking.canOpenURL(url)
        .then((supported) => Linking.openURL(supported ? url : fallback))
        .catch(() => Linking.openURL(fallback));
    }
  };

  const filteredReports = reports.filter(
    (r) => !selectedFilter || r.category.includes(selectedFilter)
  );

  const heatmapPoints = filteredReports.map(r => ({
    latitude: r.latitude,
    longitude: r.longitude,
    weight: getCategoryWeight(r.category),
  }));

  const filterList = [
    { key: null, label: "Tous", icon: "apps", iconType: "Ionicons" },
    { key: "Voirie", label: "Voirie", icon: "construction", iconType: "MaterialIcons" },
    { key: "Éclairage", label: "Éclairage", icon: "lightbulb-outline", iconType: "MaterialCommunityIcons" },
    { key: "Accident", label: "Accident", icon: "car-emergency", iconType: "MaterialCommunityIcons" },
    { key: "Danger", label: "Danger", icon: "warning-outline", iconType: "Ionicons" },
    { key: "Sécurité", label: "Sécurité", icon: "shield-alert-outline", iconType: "MaterialCommunityIcons" },
    { key: "Déchets", label: "Déchets", icon: "delete-outline", iconType: "MaterialCommunityIcons" },
  ];

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>

        {/* Filtres — masqués si on est en mode itinéraire */}
        {!isRouting && <ScrollView
          horizontal
          style={styles.filterContainer}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingRight: 16, height: 40, alignItems: 'center' }}
        >
          {filterList.map((item) => {
            const isActive = selectedFilter === item.key;
            return (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.filterButton,
                  isActive && styles.filterButtonActive
                ]}
                onPress={() => setSelectedFilter(item.key)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {item.iconType === 'Ionicons' && (
                    <Ionicons name={item.icon as any} size={14} color={isActive ? 'white' : '#555'} />
                  )}
                  {item.iconType === 'MaterialCommunityIcons' && (
                    <MaterialCommunityIcons name={item.icon as any} size={14} color={isActive ? 'white' : '#555'} />
                  )}
                  {item.iconType === 'MaterialIcons' && (
                    <MaterialIcons name={item.icon as any} size={14} color={isActive ? 'white' : '#555'} />
                  )}
                  <Text style={{
                    color: isActive ? 'white' : '#333',
                    fontSize: 13,
                    fontWeight: '600',
                  }}>
                    {item.label}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>}

        {/* Toggle Heatmap — masqué si on est en mode itinéraire */}
        {!isRouting && (
          <TouchableOpacity
            style={[styles.heatmapToggle, showHeatmap && styles.heatmapToggleActive]}
            onPress={toggleHeatmap}
          >
            <Ionicons name="flame" size={18} color={showHeatmap ? 'white' : '#e74c3c'} />
            <Text style={[styles.heatmapToggleText, showHeatmap && { color: 'white' }]}>
              {isPremium ? (showHeatmap ? 'Heatmap ON' : 'Heatmap') : '🔒 Heatmap'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Toggle Satellite — masqué si on est en mode itinéraire */}
        {!isRouting && (
          <TouchableOpacity
            style={[styles.satelliteToggle, mapStyle === 'satellite' && styles.satelliteToggleActive]}
            onPress={() => setMapStyle(prev => prev === 'standard' ? 'satellite' : 'standard')}
          >
            <Ionicons name="globe-outline" size={18} color={mapStyle === 'satellite' ? 'white' : '#2980b9'} />
            <Text style={[styles.satelliteToggleText, mapStyle === 'satellite' && { color: 'white' }]}>
              {mapStyle === 'satellite' ? 'Satellite ON' : 'Satellite'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Carte */}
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
          onPress={handleSheetClose}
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
                  const minLat = Math.min(...lats); const maxLat = Math.max(...lats);
                  const minLng = Math.min(...lngs); const maxLng = Math.max(...lngs);
                  const spanLat = maxLat - minLat; const spanLng = maxLng - minLng;
                  const ZOOM_MAX = 0.0004;
                  mapRef.current?.animateToRegion({
                    latitude: (minLat + maxLat) / 2,
                    longitude: (minLng + maxLng) / 2,
                    latitudeDelta: Math.max(spanLat * 3, ZOOM_MAX),
                    longitudeDelta: Math.max(spanLng * 3, ZOOM_MAX),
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
          <UrlTile urlTemplate={TILE_URLS[mapStyle]} maximumZ={19} flipY={false} />

          {location && (
            <Marker coordinate={{ latitude: location.latitude, longitude: location.longitude }} title="Moi">
              <View style={styles.userLocationDot} />
            </Marker>
          )}

          {isRouting && routeCoordinates.length > 0 && (
            <Polyline
              coordinates={routeCoordinates}
              strokeColor="#4b0082"
              strokeWidth={5}
            />
          )}

          {isRouting && routeBadgeCoordinate && (
            <Marker coordinate={routeBadgeCoordinate}>
              <View style={styles.routeTimeBadge}>
                <Ionicons name="navigate" size={12} color="white" style={{ marginRight: 2 }} />
                <Text style={styles.routeTimeBadgeText}>
                  {selectedRouteMode === 'car' ? travelTimes.car :
                   selectedRouteMode === 'moto' ? travelTimes.moto :
                   selectedRouteMode === 'transit' ? travelTimes.transit :
                   travelTimes.walk}
                </Text>
              </View>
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
            const catInfo = getCategoryInfo(report.category);
            return (
              <Marker
                key={report.id}
                coordinate={{ latitude: report.latitude, longitude: report.longitude }}
                onPress={() => openReportSheet(report)}
                tracksViewChanges={true}
              >
                <View style={{
                  alignItems: 'center', backgroundColor: 'white', borderRadius: 20,
                  padding: 6, borderWidth: 2.5, borderColor: catInfo.color,
                  elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3,
                  width: 38, height: 38, justifyContent: 'center',
                }}>
                  {catInfo.type === 'Ionicons' && (
                    <Ionicons name={catInfo.icon as any} size={18} color={catInfo.color} />
                  )}
                  {catInfo.type === 'MaterialCommunityIcons' && (
                    <MaterialCommunityIcons name={catInfo.icon as any} size={18} color={catInfo.color} />
                  )}
                  {catInfo.type === 'MaterialIcons' && (
                    <MaterialIcons name={catInfo.icon as any} size={18} color={catInfo.color} />
                  )}
                </View>
              </Marker>
            );
          })}
        </ClusteredMapView>

        {/* Légende heatmap */}
        {showHeatmap && isPremium && (
          <View style={styles.heatmapLegend}>
            <Text style={styles.legendTitle}>Densité des incidents</Text>
            <View style={styles.legendBar}>
              {['#00ff00', '#ffff00', '#ff8800', '#ff0000'].map(c => (
                <View key={c} style={[styles.legendSegment, { backgroundColor: c }]} />
              ))}
            </View>
            <View style={styles.legendLabels}>
              <Text style={styles.legendLabel}>Faible</Text>
              <Text style={styles.legendLabel}>Élevée</Text>
            </View>
          </View>
        )}

        {/* Top Routing Box — Google Maps style */}
        {isRouting && selectedReport && (
          <View style={styles.topRoutingBox}>
            <View style={styles.routingFieldsContainer}>
              <View style={styles.routingInputRow}>
                <Ionicons name="radio-button-on" size={18} color="#4285F4" style={styles.routingFieldIcon} />
                <Text style={styles.routingFieldText} numberOfLines={1}>Votre position</Text>
              </View>
              
              <View style={styles.routingLineDivider} />

              <View style={styles.routingInputRow}>
                <Ionicons name="location" size={18} color="#EA4335" style={styles.routingFieldIcon} />
                <Text style={styles.routingFieldText} numberOfLines={1}>
                  {selectedReport.title || selectedReport.category}
                </Text>
              </View>
              
              <View style={styles.verticalDottedLine} />
            </View>
            
            <View style={styles.routingExchangeBtn}>
              <Ionicons name="swap-vertical" size={20} color="#5f6368" />
            </View>
          </View>
        )}

        {/* Bouton localisation */}
        <TouchableOpacity style={styles.locateButton} onPress={getLocation}>
          <Ionicons name="locate" size={28} color="#2e7d32" />
        </TouchableOpacity>

        {/* FAB expandable */}
        {fabOpen && (
          <TouchableOpacity
            style={styles.fabOverlay}
            activeOpacity={1}
            onPress={() => {
              setFabOpen(false);
              fabProgress.value = withTiming(0, { duration: 250, easing: Easing.bezier(0.2, 0, 0, 1) });
            }}
          />
        )}

        {/* FAB sub-action 2 — Camera / Detect */}
        <Animated.View
          style={[
            styles.fabSubAction,
            useAnimatedStyle(() => ({
              transform: [
                { translateY: interpolate(fabProgress.value, [0, 1], [0, -150], Extrapolation.CLAMP) },
                { scale: interpolate(fabProgress.value, [0, 1], [0.4, 1], Extrapolation.CLAMP) },
              ],
              opacity: fabProgress.value,
            })),
          ]}
          pointerEvents={fabOpen ? 'auto' : 'none'}
        >
          <TouchableOpacity
            style={[styles.fabSubBtn, { backgroundColor: '#386a20' }]}
            onPress={() => {
              setFabOpen(false);
              fabProgress.value = withTiming(0, { duration: 200, easing: Easing.bezier(0.2, 0, 0, 1) });
              router.push('/(tabs)/detect' as any);
            }}
          >
            <Ionicons name="camera" size={22} color="white" />
          </TouchableOpacity>
          <Animated.View
            style={[
              styles.fabSubLabel,
              useAnimatedStyle(() => ({
                opacity: fabProgress.value,
              })),
            ]}
          >
            <Text style={styles.fabSubLabelText}>Scanner</Text>
          </Animated.View>
        </Animated.View>

        {/* FAB sub-action 1 — Pen / Report */}
        <Animated.View
          style={[
            styles.fabSubAction,
            useAnimatedStyle(() => ({
              transform: [
                { translateY: interpolate(fabProgress.value, [0, 1], [0, -80], Extrapolation.CLAMP) },
                { scale: interpolate(fabProgress.value, [0, 1], [0.4, 1], Extrapolation.CLAMP) },
              ],
              opacity: fabProgress.value,
            })),
          ]}
          pointerEvents={fabOpen ? 'auto' : 'none'}
        >
          <TouchableOpacity
            style={styles.fabSubBtn}
            onPress={() => {
              setFabOpen(false);
              fabProgress.value = withTiming(0, { duration: 200, easing: Easing.bezier(0.2, 0, 0, 1) });
              router.push('/(tabs)/report' as any);
            }}
          >
            <Ionicons name="pencil" size={22} color="white" />
          </TouchableOpacity>
          <Animated.View
            style={[
              styles.fabSubLabel,
              useAnimatedStyle(() => ({
                opacity: fabProgress.value,
              })),
            ]}
          >
            <Text style={styles.fabSubLabelText}>Signaler</Text>
          </Animated.View>
        </Animated.View>

        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          onPress={() => {
            const willOpen = !fabOpen;
            setFabOpen(willOpen);
            fabProgress.value = willOpen
              ? withTiming(1, { duration: 250, easing: Easing.bezier(0.2, 0, 0, 1) })
              : withTiming(0, { duration: 250, easing: Easing.bezier(0.2, 0, 0, 1) });
          }}
        >
          <Animated.View
            style={useAnimatedStyle(() => ({
              transform: [{ rotate: `${interpolate(fabProgress.value, [0, 1], [0, 45], Extrapolation.CLAMP)}deg` }],
            }))}
          >
            <Ionicons name="add" size={32} color="white" />
          </Animated.View>
        </TouchableOpacity>

        {/* ── BOTTOM SHEET ── */}
        <BottomSheet
          style={{ zIndex: 1000, elevation: 100 }}
          ref={bottomSheetRef}
          index={-1}
          snapPoints={snapPoints}
          enablePanDownToClose
          animatedIndex={animatedIndex}
          backdropComponent={(props) => (
            <BottomSheetBackdrop
              {...props}
              appearsOnIndex={0}
              disappearsOnIndex={-1}
              pressBehavior="close"
            />
          )}
          
          keyboardBehavior="extend"
          android_keyboardInputMode="adjustResize"
          onClose={() => {
            soundRef.current?.stopAsync();
            setSelectedReport(null);
            setIsRouting(false);
          }}
          backgroundStyle={styles.sheetBg}
          handleIndicatorStyle={styles.sheetHandle}
        >
          <BottomSheetScrollView contentContainerStyle={styles.sheetContent}>
            {isRouting ? (
              // ITINERARY MODE INTERFACE
              <View style={styles.routingSheetContainer}>
                {/* Header */}
                <View style={styles.routingSheetHeader}>
                  <Text style={styles.routingSheetTitle}>
                    {selectedRouteMode === 'car' ? 'Voiture' :
                     selectedRouteMode === 'moto' ? 'Deux-roues' :
                     selectedRouteMode === 'transit' ? 'Transports' : 'À pied'}
                  </Text>
                  <View style={styles.routingSheetHeaderActions}>
                    <TouchableOpacity style={styles.routingSheetActionBtn}>
                      <Ionicons name="options-outline" size={20} color="#5f6368" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.routingSheetActionBtn}>
                      <Ionicons name="share-social-outline" size={20} color="#5f6368" />
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.routingSheetActionBtn, styles.routingSheetCloseBtn]}
                      onPress={() => setIsRouting(false)}
                    >
                      <Ionicons name="close" size={20} color="#1a1a1a" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Tabs */}
                <View style={styles.routingModeTabs}>
                  <TouchableOpacity
                    style={[styles.routingModeTab, selectedRouteMode === 'car' && styles.routingModeTabActive]}
                    onPress={() => setSelectedRouteMode('car')}
                  >
                    <Ionicons name="car" size={20} color={selectedRouteMode === 'car' ? '#007b83' : '#5f6368'} />
                    <Text style={[styles.routingModeTabText, selectedRouteMode === 'car' && styles.routingModeTabTextActive]}>
                      {travelTimes.car}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.routingModeTab, selectedRouteMode === 'moto' && styles.routingModeTabActive]}
                    onPress={() => setSelectedRouteMode('moto')}
                  >
                    <Ionicons name="bicycle" size={20} color={selectedRouteMode === 'moto' ? '#007b83' : '#5f6368'} />
                    <Text style={[styles.routingModeTabText, selectedRouteMode === 'moto' && styles.routingModeTabTextActive]}>
                      {travelTimes.moto}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.routingModeTab, selectedRouteMode === 'transit' && styles.routingModeTabActive]}
                    onPress={() => setSelectedRouteMode('transit')}
                  >
                    <Ionicons name="train" size={20} color={selectedRouteMode === 'transit' ? '#007b83' : '#5f6368'} />
                    <Text style={[styles.routingModeTabText, selectedRouteMode === 'transit' && styles.routingModeTabTextActive]}>
                      {travelTimes.transit}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.routingModeTab, selectedRouteMode === 'walk' && styles.routingModeTabActive]}
                    onPress={() => setSelectedRouteMode('walk')}
                  >
                    <Ionicons name="walk" size={20} color={selectedRouteMode === 'walk' ? '#007b83' : '#5f6368'} />
                    <Text style={[styles.routingModeTabText, selectedRouteMode === 'walk' && styles.routingModeTabTextActive]}>
                      {travelTimes.walk}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Detailed route stats */}
                <View style={styles.routingStatsContainer}>
                  <Text style={styles.routingMainTime}>
                    <Text style={styles.routingTimeHighlight}>
                      {selectedRouteMode === 'car' ? travelTimes.car :
                       selectedRouteMode === 'moto' ? travelTimes.moto :
                       selectedRouteMode === 'transit' ? travelTimes.transit :
                       travelTimes.walk}
                    </Text>
                    {' '}({travelDistance.toString().replace('.', ',')} km)
                  </Text>
                  <Text style={styles.routingSubtext}>
                    Itinéraire le plus rapide actuellement en raison des conditions de circulation
                  </Text>
                </View>

                {/* Action Buttons */}
                <View style={styles.routingActionRow}>
                  <TouchableOpacity
                    style={styles.routingStartBtn}
                    onPress={() => {
                      if (selectedReport) {
                        handleOpenNavigation(
                          selectedReport.latitude,
                          selectedReport.longitude,
                          selectedReport.title || selectedReport.category
                        );
                      }
                    }}
                  >
                    <Ionicons name="navigate" size={18} color="white" />
                    <Text style={styles.routingStartBtnText}>Démarrer</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.routingStepsBtn}
                    onPress={() => Alert.alert("Étapes", "Fonctionnalité à venir")}
                  >
                    <Ionicons name="add" size={18} color="#137333" />
                    <Text style={styles.routingStepsBtnText}>Ajouter des étapes</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View>
                {/* 1. Titre + boutons actions (Partager + 3 points) */}
                <View style={styles.sheetTitleRow}>
                  <Text style={styles.sheetTitle} numberOfLines={2}>
                    {selectedReport?.title || selectedReport?.category}
                  </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {/* Bouton Partager */}
                <TouchableOpacity
                  style={styles.circleHeaderBtn}
                  onPress={() => {
                    if (selectedReport) {
                      Share.share({
                        title: selectedReport.title || selectedReport.category,
                        message: `Signalement Urban Eye : ${selectedReport.title || selectedReport.category}\n${selectedReport.description}`,
                      });
                    }
                  }}
                >
                  <Ionicons name="share-social-outline" size={18} color="#333" />
                </TouchableOpacity>

                {/* Menu 3 points compact */}
                <View style={{ position: 'relative' }}>
                  <TouchableOpacity onPress={() => setShowSheetMenu(v => !v)} style={styles.circleHeaderBtn}>
                    <Ionicons name="ellipsis-vertical" size={18} color="#333" />
                  </TouchableOpacity>
                  {showSheetMenu && (
                    <View style={styles.sheetDropdown}>
                      <TouchableOpacity style={styles.sheetDropdownItem} onPress={() => {
                        setShowSheetMenu(false);
                        Alert.alert('Modifier', 'Fonctionnalité à venir.');
                      }}>
                        <Ionicons name="create-outline" size={14} color="#2e7d32" />
                        <Text style={styles.sheetDropdownText}>Modifier</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.sheetDropdownItem} onPress={async () => {
                        await Clipboard.setStringAsync(selectedReport?.description || '');
                        Alert.alert('✅ Copié', 'Description copiée.');
                        setShowSheetMenu(false);
                      }}>
                        <Ionicons name="copy-outline" size={14} color="#3498db" />
                        <Text style={styles.sheetDropdownText}>Copier</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.sheetDropdownItem, { borderBottomWidth: 0 }]} onPress={() => {
                        const reportId = selectedReport?.id;
                        if (!reportId || selectedReport?.user_id !== user?.id) {
                          Alert.alert("Non autorisé", "Vous ne pouvez supprimer que vos propres signalements.");
                          setShowSheetMenu(false);
                          return;
                        }
                        Alert.alert('Supprimer', 'Confirmer la suppression ?', [
                          { text: 'Annuler', style: 'cancel' },
                          { text: 'Supprimer', style: 'destructive', onPress: async () => {
                            try {
                              await deleteReport(reportId);
                              handleSheetClose();
                            } catch (e) {
                              Alert.alert('Erreur', 'Impossible de supprimer.');
                            }
                          }},
                        ]);
                        setShowSheetMenu(false);
                      }}>
                        <Ionicons name="trash-outline" size={14} color="#e74c3c" />
                        <Text style={[styles.sheetDropdownText, { color: '#e74c3c' }]}>Supprimer</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            </View>

            {/* 2. Étoiles de gravité + Compteur d'avis */}
            <View style={styles.sheetGravityRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFilled = star <= Math.round(gravityVotes.average);
                  return (
                    <Ionicons
                      key={star}
                      name={isFilled ? "star" : "star-outline"}
                      size={16}
                      color={isFilled ? "#f39c12" : "#bdc3c7"}
                    />
                  );
                })}
              </View>
              <Text style={styles.gravityCountText}>({gravityVotes.count})</Text>
            </View>

            {/* 3. Bouton Itinéraire */}
            <View style={{ marginTop: 8, marginBottom: 10 }}>
              <TouchableOpacity
                style={styles.itineraryBtn}
                onPress={() => {
                  setIsRouting(true);
                  bottomSheetRef.current?.snapToIndex(0); // collapse en mode mini comme Google Maps
                }}
              >
                <Ionicons name="navigate" size={16} color="#005b60" />
                <Text style={styles.itineraryBtnText}>Itinéraire</Text>
              </TouchableOpacity>
            </View>

            {/* 4. Carrousel d'images — ligne horizontale unique, défilement horizontal */}
            {(() => {
              const allUris: string[] = selectedReport?.image_urls?.length
                ? selectedReport.image_urls
                : selectedReport?.image_url
                  ? [selectedReport.image_url]
                  : [];
              if (allUris.length === 0) return null;
              return (
                <BottomSheetFlatList
                  data={allUris}
                  keyExtractor={(_, index) => String(index)}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  decelerationRate="fast"
                  contentContainerStyle={styles.carouselContainer}
                  style={{ marginVertical: 6 }}
                  renderItem={({ item: uri, index }) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.imageCard}
                      onPress={() => Alert.alert('Image', 'Visualiser en plein écran – à venir.')}
                    >
                      <Image source={{ uri }} style={styles.cardImage} />
                    </TouchableOpacity>
                  )}
                />
              );
            })()}

            {/* 5. Onglets : Description & Avis */}
            <View style={styles.tabsHeaderContainer}>
              <TouchableOpacity
                style={styles.tabHeaderBtn}
                onPress={() => setActiveSheetTab('description')}
              >
                <Text style={[styles.tabHeaderText, activeSheetTab === 'description' && styles.tabHeaderTextActive]}>
                  Description
                </Text>
                {activeSheetTab === 'description' && <View style={styles.activeTabIndicator} />}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.tabHeaderBtn}
                onPress={() => setActiveSheetTab('avis')}
              >
                <Text style={[styles.tabHeaderText, activeSheetTab === 'avis' && styles.tabHeaderTextActive]}>
                  Avis
                </Text>
                {activeSheetTab === 'avis' && <View style={styles.activeTabIndicator} />}
              </TouchableOpacity>
            </View>

            {/* 6. Contenu de l'onglet actif */}
            {activeSheetTab === 'description' ? (
              <View style={styles.tabContentContainer}>
                {selectedReport?.title && (
                  <Text style={styles.categorySubText}>{selectedReport.category}</Text>
                )}
                <Text style={styles.descriptionText}>
                  {selectedReport?.description || "Aucune description fournie."}
                </Text>

                {/* Infos date + GPS */}
                <View style={styles.infoBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Ionicons name="time-outline" size={14} color="#7f8c8d" />
                    <Text style={styles.infoText}>{formatDate(selectedReport?.created_at)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="location-outline" size={14} color="#7f8c8d" />
                    <Text style={styles.infoText}>
                      {selectedReport?.latitude.toFixed(5)}, {selectedReport?.longitude.toFixed(5)}
                    </Text>
                  </View>
                </View>

                {/* Audio */}
                {selectedReport?.audio_url && (
                  <TouchableOpacity
                    style={styles.audioButton}
                    onPress={() => playReportAudio(selectedReport.audio_url!)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                      <Ionicons name="volume-medium-outline" size={20} color="white" />
                      <Text style={{ color: 'white', fontWeight: 'bold' }}>Écouter le vocal</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.tabContentContainer}>
                {/* Évaluation de la gravité */}
                <Text style={styles.avisSectionTitle}>Donnez votre avis sur la gravité :</Text>
                <View style={styles.gravityVotingContainer}>
                  {[
                    { stars: 1, label: "Très basse" },
                    { stars: 2, label: "Basse" },
                    { stars: 3, label: "Moyenne" },
                    { stars: 4, label: "Élevée" },
                    { stars: 5, label: "Critique" },
                  ].map((item) => {
                    const isMyRating = gravityVotes.myRating === item.stars;
                    return (
                      <TouchableOpacity
                        key={item.stars}
                        style={[styles.gravityVoteCard, isMyRating && styles.gravityVoteCardActive]}
                        onPress={async () => {
                          if (selectedReport?.id) {
                            await castGravityVote(selectedReport.id, item.stars);
                            const gv = await getGravityVotes(selectedReport.id);
                            setGravityVotes(gv);
                          }
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                          {[...Array(item.stars)].map((_, i) => (
                            <Ionicons key={i} name="star" size={14} color={isMyRating ? "white" : "#f39c12"} />
                          ))}
                        </View>
                        <Text style={[styles.gravityVoteLabel, isMyRating && { color: 'white', fontWeight: 'bold' }]}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Confirmation d'existence */}
                <View style={[styles.voteSection, { marginTop: 16 }]}>
                  <Text style={styles.voteLabel}>Cet incident existe-t-il toujours ?</Text>
                  <View style={styles.voteRow}>
                    <TouchableOpacity
                      style={[styles.voteButton, votes.myVote === 'confirm' && styles.voteConfirm]}
                      onPress={async () => {
                        await castVote(selectedReport!.id!, 'confirm');
                        const v = await getVotes(selectedReport!.id!);
                        setVotes(v);
                      }}
                    >
                      <Ionicons
                        name={votes.myVote === 'confirm' ? "thumbs-up" : "thumbs-up-outline"}
                        size={16}
                        color={votes.myVote === 'confirm' ? 'white' : '#386a20'}
                      />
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
                      style={[styles.voteButton, votes.myVote === 'contest' && styles.voteContest]}
                      onPress={async () => {
                        await castVote(selectedReport!.id!, 'contest');
                        const v = await getVotes(selectedReport!.id!);
                        setVotes(v);
                      }}
                    >
                      <Ionicons
                        name={votes.myVote === 'contest' ? "thumbs-down" : "thumbs-down-outline"}
                        size={16}
                        color={votes.myVote === 'contest' ? 'white' : '#ba1a1a'}
                      />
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
              </View>
            )}
            </View>
            )}

            {/* paddingBottom de sécurité pour le scroll */}
            <View style={{ height: 24 }} />

          </BottomSheetScrollView>
        </BottomSheet>

      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },

  // Filtres
  filterContainer: { position: 'absolute', top: 50, zIndex: 10, paddingLeft: 10 },
  filterButton: {
    backgroundColor: '#FAFDF6', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 8, marginRight: 8, borderWidth: 1, borderColor: '#D0E8C4',
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  filterButtonActive: { backgroundColor: '#386a20', borderColor: '#386a20' },

  // Toggles
  heatmapToggle: {
    position: 'absolute', top: 100, right: 12, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'white', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, elevation: 2, borderWidth: 1.5, borderColor: '#e74c3c',
  },
  heatmapToggleActive: { backgroundColor: '#e74c3c', borderColor: '#e74c3c' },
  heatmapToggleText: { fontSize: 12, fontWeight: '600', color: '#e74c3c' },
  satelliteToggle: {
    position: 'absolute', top: 145, right: 12, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'white', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, elevation: 2, borderWidth: 1.5, borderColor: '#2980b9',
  },
  satelliteToggleActive: { backgroundColor: '#2980b9', borderColor: '#2980b9' },
  satelliteToggleText: { fontSize: 12, fontWeight: '600', color: '#2980b9' },

  // Heatmap legend
  heatmapLegend: {
    position: 'absolute', bottom: 160, left: 12,
    backgroundColor: 'white', borderRadius: 12, padding: 10, elevation: 4, minWidth: 140,
  },
  legendTitle: { fontSize: 11, fontWeight: '600', color: '#333', marginBottom: 6 },
  legendBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 4 },
  legendSegment: { flex: 1 },
  legendLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  legendLabel: { fontSize: 10, color: '#888' },

  // Markers
  userLocationDot: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#4285F4', borderWidth: 3, borderColor: 'white', elevation: 5,
  },
  clusterMarker: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#2e7d32', justifyContent: 'center', alignItems: 'center',
    elevation: 6, borderWidth: 3, borderColor: 'white',
  },
  clusterText: { color: 'white', fontWeight: '700', fontSize: 15 },

  // FAB / Locate
  fab: {
    position: 'absolute', bottom: 20, right: 20, backgroundColor: '#2e7d32',
    width: 60, height: 60, borderRadius: 30, justifyContent: 'center',
    alignItems: 'center', elevation: 10, zIndex: 110,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 6,
  },
  fabOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
    zIndex: 100,
  },
  fabSubAction: {
    position: 'absolute', bottom: 20, right: 20,
    alignItems: 'center', zIndex: 105,
    flexDirection: 'row-reverse', gap: 10,
  },
  fabSubBtn: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#1b5e20', justifyContent: 'center',
    alignItems: 'center', elevation: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25, shadowRadius: 4,
  },
  fabSubLabel: {
    backgroundColor: '#333', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 3, elevation: 4,
  },
  fabSubLabelText: {
    color: 'white', fontSize: 13, fontWeight: '600',
  },
  locateButton: {
    position: 'absolute', bottom: 95, right: 25, backgroundColor: 'white',
    width: 50, height: 50, borderRadius: 25, justifyContent: 'center',
    alignItems: 'center', elevation: 6,
  },

  // Bottom Sheet
  sheetBg: { backgroundColor: 'white', borderRadius: 24 },
  sheetHandle: { backgroundColor: '#ddd', width: 40, marginTop: 4 },

  sheetContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24 },

  sheetTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: '#1a1a1a', flex: 1, marginRight: 8 },
  circleHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f2f4f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetGravityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  gravityCountText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  itineraryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#d3f4f4',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    alignSelf: 'flex-start',
  },
  itineraryBtnText: {
    color: '#005b60',
    fontSize: 14,
    fontWeight: '700',
  },
  tabsHeaderContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    marginTop: 12,
    marginBottom: 16,
  },
  tabHeaderBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  tabHeaderText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#777',
  },
  tabHeaderTextActive: {
    color: '#005b60',
    fontWeight: '700',
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#005b60',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  tabContentContainer: {
    paddingBottom: 12,
  },
  categorySubText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#386a20',
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
    marginBottom: 16,
  },
  avisSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
  },
  gravityVotingContainer: {
    flexDirection: 'column',
    gap: 8,
    marginBottom: 16,
  },
  gravityVoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justify: 'space-between',
    backgroundColor: '#f9fbf9',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8e2',
  },
  gravityVoteCardActive: {
    backgroundColor: '#386a20',
    borderColor: '#386a20',
  },
  gravityVoteLabel: {
    fontSize: 13,
    color: '#444',
    fontWeight: '600',
  },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { color: 'white', fontSize: 11, fontWeight: '700' },

  infoBox: { marginBottom: 12 },
  infoText: { fontSize: 13, color: '#7f8c8d', marginBottom: 3 },

  description: { fontSize: 15, color: '#34495e', lineHeight: 22, marginBottom: 20 },

  menuDotsBtn: { padding: 4 },
  sheetDropdown: {
    position: 'absolute', top: 38, right: 0,
    backgroundColor: 'white', borderRadius: 10,
    borderWidth: 1, borderColor: '#e0e0e0',
    elevation: 10, shadowColor: '#000',
    shadowOpacity: 0.15, shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    zIndex: 999, width: 130, overflow: 'hidden',
  },
  sheetDropdownItem: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 10, paddingHorizontal: 12,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  sheetDropdownText: { fontSize: 13, color: '#333' },
  routingContainer: {
    backgroundColor: '#f0f7f1', borderRadius: 14,
    padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: '#c8e6c9',
  },
  routingTitle: {
    fontSize: 11, fontWeight: '700', color: '#2e7d32',
    letterSpacing: 0.5, marginBottom: 10, textTransform: 'uppercase',
  },
  modesRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
  },
  modeTab: {
    flex: 1, flexDirection: 'column', alignItems: 'center', gap: 4,
    backgroundColor: 'white', paddingVertical: 10, borderRadius: 12,
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 2,
  },
  modeEmoji: { fontSize: 19 },
  modeTime: { fontSize: 13, fontWeight: '700', color: '#1a1a1a' },
  modeSeparator: { width: 8 },

  // Vote
  voteSection: { marginBottom: 20 },
  voteLabel: { fontSize: 13, color: '#444', marginBottom: 10, fontWeight: '700' },
  voteRow: { flexDirection: 'row', gap: 10 },
  voteButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, backgroundColor: '#FAFDF6', borderRadius: 20, paddingVertical: 10,
    borderWidth: 1, borderColor: '#D0E8C4',
  },
  voteConfirm: { backgroundColor: '#386a20', borderColor: '#386a20' },
  voteContest: { backgroundColor: '#ba1a1a', borderColor: '#ba1a1a' },
  voteIcon: { fontSize: 18 },
  voteCount: { fontSize: 14, fontWeight: '700', color: '#444' },
  voteText: { fontSize: 13, color: '#444', fontWeight: '600' },

  // Média
  sheetImage: { width: '100%', height: 220, borderRadius: 15, marginBottom: 14 },
  carouselSection: {
    marginVertical: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  carouselContainer: {
    paddingHorizontal: 0,
    paddingBottom: 4,
  },
  imageCard: {
    width: 120,
    height: 150,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#e0e0e0',
    marginRight: 10,
    position: 'relative',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardMenuButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderRadius: 14,
    width: 26,
    height: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioButton: {
    backgroundColor: '#00639b', padding: 12, borderRadius: 20,
    alignItems: 'center', marginBottom: 10,
  },

  // Grille d'images (2 colonnes, défilement vertical natif dans BottomSheetScrollView)
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    marginBottom: 10,
  },
  imageGridItem: {
    width: '48.5%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#e0e0e0',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  imageGridImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },

  // Routing UI styles
  topRoutingBox: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 999,
  },
  routingFieldsContainer: {
    flex: 1,
    paddingRight: 12,
    position: 'relative',
  },
  routingInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
  },
  routingFieldIcon: {
    marginRight: 10,
    width: 20,
    textAlign: 'center',
  },
  routingFieldText: {
    fontSize: 14,
    color: '#3c4043',
    fontWeight: '500',
    flex: 1,
  },
  routingLineDivider: {
    height: 1,
    backgroundColor: '#dadce0',
    marginLeft: 30,
    marginVertical: 2,
  },
  verticalDottedLine: {
    position: 'absolute',
    left: 9,
    top: 24,
    bottom: 24,
    width: 2,
    borderWidth: 1,
    borderColor: '#dadce0',
    borderStyle: 'dashed',
  },
  routingExchangeBtn: {
    padding: 8,
    borderLeftWidth: 1,
    borderLeftColor: '#dadce0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  routeTimeBadge: {
    backgroundColor: '#007b83',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'white',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 3,
  },
  routeTimeBadgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  routingSheetContainer: {
    paddingBottom: 16,
  },
  routingSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  routingSheetTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  routingSheetHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routingSheetActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f3f4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  routingSheetCloseBtn: {
    backgroundColor: '#e8eaed',
  },
  routingModeTabs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f4',
    paddingBottom: 12,
    marginBottom: 16,
  },
  routingModeTab: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 12,
  },
  routingModeTabActive: {
    backgroundColor: '#e8f0fe',
  },
  routingModeTabText: {
    fontSize: 12,
    color: '#5f6368',
    fontWeight: '600',
  },
  routingModeTabTextActive: {
    color: '#007b83',
    fontWeight: '700',
  },
  routingStatsContainer: {
    marginBottom: 20,
  },
  routingMainTime: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  routingTimeHighlight: {
    color: '#137333',
  },
  routingSubtext: {
    fontSize: 13,
    color: '#5f6368',
    marginTop: 4,
    lineHeight: 18,
  },
  routingActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  routingStartBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#007b83',
    paddingVertical: 12,
    borderRadius: 24,
  },
  routingStartBtnText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },
  routingStepsBtn: {
    flex: 1.8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#e6f4ea',
    paddingVertical: 12,
    borderRadius: 24,
  },
  routingStepsBtnText: {
    color: '#137333',
    fontSize: 14,
    fontWeight: '700',
  },
});