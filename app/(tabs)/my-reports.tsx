import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, FlatList, Image, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Report, useReport } from '../../context/ReportContext';
import { getCategoryInfo } from '../../utils/categoryHelper';

export default function MyReportsScreen() {
  const { myReports, refreshReports, deleteReport } = useReport();
  const [refreshing, setRefreshing] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const router = useRouter();

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshReports();
    setRefreshing(false);
  };

  const handleCopy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('✅ Copié', 'Description copiée.');
    setActiveMenu(null);
  };

  const handleDelete = (reportId: string) => {
    Alert.alert('Supprimer', 'Voulez-vous vraiment supprimer ce signalement ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try {
          await deleteReport(parseInt(reportId, 10));
          Alert.alert('Supprimé', 'Signalement supprimé.');
        } catch (e) {
          Alert.alert('Erreur', 'Impossible de supprimer ce signalement.');
        }
        setActiveMenu(null);
      }},
    ]);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  };

  const renderItem = ({ item }: { item: Report }) => {
    const itemId = item.id?.toString() ?? '';
    const isMenuOpen = activeMenu === itemId;
    return (
      <View style={[styles.card, { zIndex: isMenuOpen ? 10 : 1 }]}>
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} style={styles.image} />
        ) : (
          <View style={styles.placeholderImage}>
            {(() => {
              const catInfo = getCategoryInfo(item.category);
              return (
                <>
                  {catInfo.type === 'Ionicons' && (
                    <Ionicons name={catInfo.icon as any} size={32} color="#888" />
                  )}
                  {catInfo.type === 'MaterialCommunityIcons' && (
                    <MaterialCommunityIcons name={catInfo.icon as any} size={32} color="#888" />
                  )}
                  {catInfo.type === 'MaterialIcons' && (
                    <MaterialIcons name={catInfo.icon as any} size={32} color="#888" />
                  )}
                </>
              );
            })()}
          </View>
        )}

        <View style={[styles.content, { overflow: 'visible' }]}>
          <View style={styles.headerRow}>
            <Text style={styles.category} numberOfLines={1}>
              {item.title || getCategoryInfo(item.category).label}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.statusBadge,
                { backgroundColor: item.status === 'Terminé' ? '#2ecc71' :
                                   item.status === 'En cours' ? '#f1c40f' : '#95a5a6' }
              ]}>
                <Text style={styles.statusText}>{item.status || 'En attente'}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setActiveMenu(isMenuOpen ? null : itemId)}
                style={{ padding: 4 }}
              >
                <Ionicons name="ellipsis-vertical" size={18} color="#777" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Dropdown menu */}
          {isMenuOpen && (
            <View style={styles.dropdown}>
              <TouchableOpacity style={styles.dropdownItem} onPress={() => {
                setActiveMenu(null);
                Alert.alert('Modifier', 'Fonctionnalité à venir.');
              }}>
                <Ionicons name="create-outline" size={15} color="#386a20" />
                <Text style={styles.dropdownText}>Modifier</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dropdownItem} onPress={() => handleCopy(item.description || '')}>
                <Ionicons name="copy-outline" size={15} color="#3498db" />
                <Text style={styles.dropdownText}>Copier</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.dropdownItem, { borderBottomWidth: 0 }]} onPress={() => handleDelete(itemId)}>
                <Ionicons name="trash-outline" size={15} color="#e74c3c" />
                <Text style={[styles.dropdownText, { color: '#e74c3c' }]}>Supprimer</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginVertical: 4 }}>
            <Ionicons name="time-outline" size={13} color="#7f8c8d" />
            <Text style={styles.date}>{formatDate(item.created_at)}</Text>
          </View>
          <Text numberOfLines={2} style={styles.description}>{item.description || 'Aucune description'}</Text>

          <View style={styles.footer}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="location-outline" size={12} color="#bdc3c7" />
              <Text style={styles.location}>{item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}</Text>
            </View>
            {item.audio_url && (
              <View style={styles.audioBadge}>
                <Ionicons name="volume-medium-outline" size={12} color="white" style={{ marginRight: 2 }} />
                <Text style={{ color: 'white', fontSize: 10, fontWeight: '600' }}>Audio</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mes Signalements</Text>
      
      {myReports.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Vous n'avez pas encore fait de signalement personnel.</Text>
          <TouchableOpacity style={styles.btn} onPress={() => router.push('/(tabs)/report')}>
            <Text style={{ color: 'white', fontWeight: 'bold' }}>Signaler un problème</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={myReports}
          keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 15 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh} 
              colors={['#386a20']} 
              tintColor={'#386a20'}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFDF6', paddingTop: 50 },
  title: { fontSize: 26, fontWeight: 'bold', marginLeft: 20, marginBottom: 15, color: '#1c1c1c' },
  card: { 
    backgroundColor: 'white', 
    borderRadius: 16, 
    marginBottom: 15, 
    flexDirection: 'row', 
    elevation: 2, 
    shadowColor: '#000', 
    shadowOpacity: 0.06, 
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1.5 },
    borderWidth: 1,
    borderColor: '#E1E4DC'
  },
  image: { width: 110, height: 110, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 },
  placeholderImage: { width: 110, height: 110, backgroundColor: '#E1E4DC', justifyContent: 'center', alignItems: 'center', borderTopLeftRadius: 16, borderBottomLeftRadius: 16 },
  content: { flex: 1, padding: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  category: { fontSize: 15, fontWeight: 'bold', color: '#386a20', flex: 1, marginRight: 5 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase' },
  date: { fontSize: 12, color: '#666', marginVertical: 3 },
  description: { fontSize: 13, color: '#444', lineHeight: 18 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, alignItems: 'center' },
  location: { fontSize: 10, color: '#bdc3c7' },
  audioBadge: { backgroundColor: '#d0e4ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, flexDirection: 'row', alignItems: 'center' },
  dropdown: {
    position: 'absolute', top: 28, right: 0,
    backgroundColor: 'white', borderRadius: 12,
    borderWidth: 1, borderColor: '#D0E8C4',
    elevation: 4, shadowColor: '#000',
    shadowOpacity: 0.08, shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    zIndex: 999, width: 140, overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 11, paddingHorizontal: 12,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  dropdownText: { fontSize: 13, color: '#333' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { textAlign: 'center', color: '#7f8c8d', marginBottom: 25, fontSize: 16 },
  btn: { backgroundColor: '#386a20', paddingHorizontal: 25, paddingVertical: 15, borderRadius: 24, elevation: 2 }
});