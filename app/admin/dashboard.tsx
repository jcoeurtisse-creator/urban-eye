import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert, FlatList, RefreshControl, ScrollView,
  StyleSheet, Text, TouchableOpacity, View
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Report, useReport } from '../../context/ReportContext';
import { supabase } from '../../lib/supabase';

const STATUS_OPTIONS = ['En attente', 'En cours', 'Résolu', 'Rejeté'];

const STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  'En attente': { color: '#b45309', bg: '#fef3c7' },
  'En cours':   { color: '#1d4ed8', bg: '#dbeafe' },
  'Résolu':     { color: '#15803d', bg: '#dcfce7' },
  'Rejeté':     { color: '#b91c1c', bg: '#fee2e2' },
};

export default function AdminDashboard() {
  const { isAdmin, isPremium, role } = useAuth();
  const { reports, refreshReports, updateReportStatus } = useReport();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [usersCount, setUsersCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'overview' | 'reports'>('overview');

  useEffect(() => {
    if (!isPremium) { router.replace('/(tabs)/map' as any); return; }
    if (isAdmin) fetchUsersCount();
  }, [isPremium]);

  const fetchUsersCount = async () => {
    const { count } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true });
    if (count !== null) setUsersCount(count);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshReports();
    if (isAdmin) await fetchUsersCount();
    setRefreshing(false);
  };

  const updateStatus = async (report: Report, newStatus: string) => {
    try {
      await updateReportStatus(report.id!, newStatus, report.user_id);
    } catch {
      Alert.alert('Erreur', 'Mise à jour échouée');
    }
  };

  const deleteReport = (report: Report) => {
    if (!isAdmin) {
      Alert.alert('Accès refusé', 'Seul un administrateur peut supprimer un signalement.');
      return;
    }
    Alert.alert('Supprimer', `Supprimer ce signalement "${report.category}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('reports').delete().eq('id', report.id);
        if (error) Alert.alert('Erreur', 'Suppression échouée');
        else await refreshReports();
      }},
    ]);
  };

  const changeStatus = (report: Report) => {
    if (!isAdmin) {
      Alert.alert('Accès refusé', 'Seul un administrateur peut modifier le statut.');
      return;
    }
    Alert.alert('Changer le statut', 'Choisissez un nouveau statut', [
      ...STATUS_OPTIONS.map(s => ({ text: s, onPress: () => updateStatus(report, s) })),
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const total = reports.length;
  const byStatus = STATUS_OPTIONS.reduce((acc, s) => {
    acc[s] = reports.filter(r => r.status === s).length;
    return acc;
  }, {} as Record<string, number>);

  const byCategory = reports.reduce((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const topCategories = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const renderReport = ({ item }: { item: Report }) => {
    const st = STATUS_STYLE[item.status] ?? STATUS_STYLE['En attente'];
    return (
      <View style={styles.reportCard}>
        <View style={styles.reportHeader}>
          <Text style={styles.reportCategory}>{item.category}</Text>
          <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
            <Text style={[styles.statusText, { color: st.color }]}>{item.status}</Text>
          </View>
        </View>
        <Text style={styles.reportDesc} numberOfLines={2}>
          {item.description || 'Aucune description'}
        </Text>
        <Text style={styles.reportDate}>
          {item.created_at ? new Date(item.created_at).toLocaleString('fr-FR', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
          }) : '—'}
        </Text>
        {/* Actions réservées admin */}
        {isAdmin && (
          <View style={styles.reportActions}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#dbeafe' }]}
              onPress={() => changeStatus(item)}
            >
              <Text style={[styles.actionText, { color: '#1d4ed8' }]}>📋 Statut</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#fee2e2' }]}
              onPress={() => deleteReport(item)}
            >
              <Text style={[styles.actionText, { color: '#b91c1c' }]}>🗑️ Supprimer</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isAdmin ? 'Dashboard Admin' : 'Dashboard Premium'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Bouton PDF — Premium + Admin */}
      <TouchableOpacity
        style={styles.pdfBtn}
        onPress={() => router.push('/stats-pdf' as any)}
      >
        <Text style={styles.pdfBtnText}>📄 Rapport PDF / Statistiques</Text>
      </TouchableOpacity>

      <View style={styles.tabs}>
        {(['overview', 'reports'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'overview' ? '📊 Vue d\'ensemble' : `📋 Signalements (${total})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'overview' ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{total}</Text>
              <Text style={styles.statLabel}>Total signalements</Text>
            </View>
            {isAdmin && (
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{usersCount}</Text>
                <Text style={styles.statLabel}>Utilisateurs</Text>
              </View>
            )}
          </View>

          <Text style={styles.sectionTitle}>PAR STATUT</Text>
          <View style={styles.statusGrid}>
            {STATUS_OPTIONS.map(s => {
              const st = STATUS_STYLE[s];
              return (
                <View key={s} style={[styles.statusCard, { backgroundColor: st.bg }]}>
                  <Text style={[styles.statusCardNum, { color: st.color }]}>{byStatus[s] ?? 0}</Text>
                  <Text style={[styles.statusCardLabel, { color: st.color }]}>{s}</Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.sectionTitle}>TOP CATÉGORIES</Text>
          <View style={styles.card}>
            {topCategories.map(([cat, count]) => (
              <View key={cat} style={styles.catRow}>
                <Text style={styles.catName}>{cat}</Text>
                <View style={styles.barContainer}>
                  <View style={[styles.bar, { width: `${Math.round((count / total) * 100)}%` as any }]} />
                </View>
                <Text style={styles.catCount}>{count}</Text>
              </View>
            ))}
            {topCategories.length === 0 && (
              <Text style={styles.empty}>Aucun signalement</Text>
            )}
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={reports}
          keyExtractor={item => String(item.id)}
          renderItem={renderReport}
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<Text style={styles.empty}>Aucun signalement</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f0f4f0' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#2e7d32', paddingTop: 52, paddingBottom: 16, paddingHorizontal: 20,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  backText: { color: 'white', fontSize: 22 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: 'white' },
  pdfBtn: {
    backgroundColor: 'white', margin: 12, padding: 14,
    borderRadius: 12, alignItems: 'center', elevation: 2,
    borderWidth: 1, borderColor: '#2e7d32',
  },
  pdfBtnText: { color: '#2e7d32', fontWeight: '700', fontSize: 14 },
  tabs: { flexDirection: 'row', backgroundColor: 'white', borderBottomWidth: 0.5, borderBottomColor: '#e0e0e0' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#2e7d32' },
  tabText: { fontSize: 13, color: '#888' },
  tabTextActive: { fontWeight: '700', color: '#2e7d32' },
  scroll: { padding: 16, paddingBottom: 40 },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: '#2e7d32',
    letterSpacing: 1, marginBottom: 10, marginTop: 20, textTransform: 'uppercase',
  },
  statsGrid: { flexDirection: 'row', gap: 12, marginBottom: 4 },
  statCard: {
    flex: 1, backgroundColor: 'white', borderRadius: 14,
    padding: 16, alignItems: 'center', elevation: 2,
  },
  statNumber: { fontSize: 32, fontWeight: '700', color: '#2e7d32' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 2 },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 4 },
  statusCard: { flex: 1, minWidth: '45%', borderRadius: 12, padding: 14, alignItems: 'center' },
  statusCardNum: { fontSize: 26, fontWeight: '700' },
  statusCardLabel: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  card: { backgroundColor: 'white', borderRadius: 14, padding: 16, elevation: 2 },
  catRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  catName: { width: 130, fontSize: 12, color: '#333' },
  barContainer: { flex: 1, height: 8, backgroundColor: '#f0f0f0', borderRadius: 4, overflow: 'hidden', marginHorizontal: 8 },
  bar: { height: '100%', backgroundColor: '#2e7d32', borderRadius: 4 },
  catCount: { fontSize: 12, fontWeight: '600', color: '#2e7d32', width: 24, textAlign: 'right' },
  reportCard: { backgroundColor: 'white', borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2 },
  reportHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  reportCategory: { fontSize: 14, fontWeight: '700', color: '#1a1a1a', flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '600' },
  reportDesc: { fontSize: 13, color: '#555', marginBottom: 6, lineHeight: 18 },
  reportDate: { fontSize: 11, color: '#aaa', marginBottom: 10 },
  reportActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  actionText: { fontSize: 13, fontWeight: '600' },
  empty: { textAlign: 'center', color: '#aaa', marginTop: 40, fontSize: 14 },
});
