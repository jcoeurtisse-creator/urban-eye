import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Image, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Report, useReport } from '../../context/ReportContext';

export default function MyReportsScreen() {
  const { myReports, refreshReports } = useReport();
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshReports();
    setRefreshing(false);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  };

  const renderItem = ({ item }: { item: Report }) => (
    <View style={styles.card}>
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.image} />
      ) : (
        <View style={styles.placeholderImage}>
          <Text style={{ fontSize: 30 }}>{item.category.split(' ')[0]}</Text>
        </View>
      )}
      
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.category}>{item.category}</Text>
          <View style={[styles.statusBadge, 
            { backgroundColor: item.status === 'Terminé' ? '#2ecc71' : 
                               item.status === 'En cours' ? '#f1c40f' : '#95a5a6' }
          ]}>
            <Text style={styles.statusText}>{item.status || 'En attente'}</Text>
          </View>
        </View>

        <Text style={styles.date}>🕒 {formatDate(item.created_at)}</Text>
        <Text numberOfLines={2} style={styles.description}>{item.description || "Aucune description"}</Text>
        
        <View style={styles.footer}>
          <Text style={styles.location}>📍 {item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}</Text>
          {item.audio_url && (
            <View style={styles.audioBadge}>
              <Text style={{ color: 'white', fontSize: 10 }}>🎤 Audio</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );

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
              colors={['#2e7d32']} 
              tintColor={'#2e7d32'}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa', paddingTop: 50 },
  title: { fontSize: 26, fontWeight: 'bold', marginLeft: 20, marginBottom: 15, color: '#2c3e50' },
  card: { backgroundColor: 'white', borderRadius: 15, marginBottom: 15, flexDirection: 'row', overflow: 'hidden', elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5 },
  image: { width: 110, height: 110 },
  placeholderImage: { width: 110, height: 110, backgroundColor: '#ecf0f1', justifyContent: 'center', alignItems: 'center' },
  content: { flex: 1, padding: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  category: { fontSize: 15, fontWeight: 'bold', color: '#2e7d32', flex: 1, marginRight: 5 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  statusText: { color: 'white', fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase' },
  date: { fontSize: 12, color: '#7f8c8d', marginVertical: 3 },
  description: { fontSize: 13, color: '#34495e', lineHeight: 18 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, alignItems: 'center' },
  location: { fontSize: 10, color: '#bdc3c7' },
  audioBadge: { backgroundColor: '#3498db', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { textAlign: 'center', color: '#7f8c8d', marginBottom: 25, fontSize: 16 },
  btn: { backgroundColor: '#2e7d32', paddingHorizontal: 25, paddingVertical: 15, borderRadius: 12, elevation: 2 }
});