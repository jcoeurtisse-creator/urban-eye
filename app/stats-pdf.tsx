import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert, ScrollView, Share, StyleSheet,
  Text, TouchableOpacity, View
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useReport } from '../context/ReportContext';
import { supabase } from '../lib/supabase';

export default function StatsPdfScreen() {
  const { isPremium } = useAuth();
  const { reports } = useReport();
  const router = useRouter();
  const [votesTotal, setVotesTotal] = useState({ confirm: 0, contest: 0 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isPremium) { router.replace('/(tabs)/map' as any); return; }
    fetchVotesTotal();
  }, [isPremium]);

  const fetchVotesTotal = async () => {
    const { data } = await supabase.from('votes').select('vote');
    if (data) {
      setVotesTotal({
        confirm: data.filter(v => v.vote === 'confirm').length,
        contest: data.filter(v => v.vote === 'contest').length,
      });
    }
  };

  const total = reports.length;
  const resolved = reports.filter(r => r.status === 'Résolu').length;
  const pending = reports.filter(r => r.status === 'En attente').length;
  const inProgress = reports.filter(r => r.status === 'En cours').length;
  const rejected = reports.filter(r => r.status === 'Rejeté').length;

  const byCategory = reports.reduce((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const topCategories = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const generateTextReport = () => {
    const date = new Date().toLocaleDateString('fr-FR', {
      day: 'numeric', month: 'long', year: 'numeric'
    });

    let text = `RAPPORT STATISTIQUE URBANEYE\n`;
    text += `Généré le ${date}\n`;
    text += `${'='.repeat(40)}\n\n`;

    text += `RÉSUMÉ GÉNÉRAL\n${'-'.repeat(30)}\n`;
    text += `Total signalements : ${total}\n`;
    text += `Taux de résolution : ${resolutionRate}%\n`;
    text += `Votes de confirmation : ${votesTotal.confirm}\n`;
    text += `Votes de contestation : ${votesTotal.contest}\n\n`;

    text += `RÉPARTITION PAR STATUT\n${'-'.repeat(30)}\n`;
    text += `En attente  : ${pending}\n`;
    text += `En cours    : ${inProgress}\n`;
    text += `Résolu      : ${resolved}\n`;
    text += `Rejeté      : ${rejected}\n\n`;

    text += `TOP CATÉGORIES\n${'-'.repeat(30)}\n`;
    topCategories.forEach(([cat, count]) => {
      const pct = Math.round((count / total) * 100);
      text += `${cat} : ${count} (${pct}%)\n`;
    });

    text += `\n${'='.repeat(40)}\n`;
    text += `UrbanEye — Signaler • Suivre • Améliorer la ville\n`;

    return text;
  };

  const handleShare = async () => {
    setLoading(true);
    try {
      const reportText = generateTextReport();
      await Share.share({
        message: reportText,
        title: 'Rapport UrbanEye',
      });
    } catch (err) {
      Alert.alert('Erreur', 'Impossible de partager le rapport.');
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ label, value, color }: { label: string; value: string | number; color: string }) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Rapport & Statistiques</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.content}>
        {/* DATE */}
        <Text style={styles.dateText}>
          Généré le {new Date().toLocaleDateString('fr-FR', {
            day: 'numeric', month: 'long', year: 'numeric'
          })}
        </Text>

        {/* RÉSUMÉ */}
        <Text style={styles.sectionTitle}>RÉSUMÉ GÉNÉRAL</Text>
        <View style={styles.statsGrid}>
          <StatCard label="Total signalements" value={total} color="#2e7d32" />
          <StatCard label="Taux de résolution" value={`${resolutionRate}%`} color="#1d4ed8" />
          <StatCard label="Confirmations 👍" value={votesTotal.confirm} color="#15803d" />
          <StatCard label="Contestations 👎" value={votesTotal.contest} color="#b91c1c" />
        </View>

        {/* PAR STATUT */}
        <Text style={styles.sectionTitle}>PAR STATUT</Text>
        <View style={styles.card}>
          {[
            { label: 'En attente', value: pending, color: '#b45309', bg: '#fef3c7' },
            { label: 'En cours', value: inProgress, color: '#1d4ed8', bg: '#dbeafe' },
            { label: 'Résolu', value: resolved, color: '#15803d', bg: '#dcfce7' },
            { label: 'Rejeté', value: rejected, color: '#b91c1c', bg: '#fee2e2' },
          ].map(({ label, value, color, bg }) => (
            <View key={label} style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: color }]} />
              <Text style={styles.statusLabel}>{label}</Text>
              <View style={styles.statusBarWrap}>
                <View style={[styles.statusBar, {
                  backgroundColor: bg,
                  width: total > 0 ? `${Math.round((value / total) * 100)}%` as any : '0%',
                }]} />
              </View>
              <Text style={[styles.statusCount, { color }]}>{value}</Text>
            </View>
          ))}
        </View>

        {/* TOP CATÉGORIES */}
        <Text style={styles.sectionTitle}>TOP CATÉGORIES</Text>
        <View style={styles.card}>
          {topCategories.map(([cat, count]) => (
            <View key={cat} style={styles.catRow}>
              <Text style={styles.catName} numberOfLines={1}>{cat}</Text>
              <View style={styles.barContainer}>
                <View style={[styles.bar, {
                  width: total > 0 ? `${Math.round((count / total) * 100)}%` as any : '0%'
                }]} />
              </View>
              <Text style={styles.catCount}>{count}</Text>
            </View>
          ))}
          {topCategories.length === 0 && (
            <Text style={styles.empty}>Aucun signalement</Text>
          )}
        </View>

        {/* BOUTON PARTAGER */}
        <TouchableOpacity
          style={[styles.shareBtn, loading && { opacity: 0.7 }]}
          onPress={handleShare}
          disabled={loading}
        >
          <Text style={styles.shareBtnText}>
            {loading ? '⏳ Génération...' : '📤 Partager / Exporter le rapport'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.note}>
          Le rapport sera partagé en format texte. Vous pouvez l'envoyer par email, WhatsApp ou le copier.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#f0f4f0', paddingBottom: 50 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#2e7d32', paddingTop: 52, paddingBottom: 16, paddingHorizontal: 20,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  backText: { color: 'white', fontSize: 22 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: 'white' },
  content: { padding: 16 },
  dateText: { fontSize: 12, color: '#888', marginBottom: 16, textAlign: 'center' },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: '#2e7d32',
    letterSpacing: 1, marginBottom: 10, marginTop: 16, textTransform: 'uppercase',
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 4 },
  statCard: {
    flex: 1, minWidth: '45%', backgroundColor: 'white',
    borderRadius: 12, padding: 14, borderLeftWidth: 4, elevation: 2,
  },
  statValue: { fontSize: 26, fontWeight: '700', marginBottom: 4 },
  statLabel: { fontSize: 12, color: '#666' },
  card: { backgroundColor: 'white', borderRadius: 14, padding: 16, elevation: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  statusDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  statusLabel: { width: 80, fontSize: 12, color: '#333' },
  statusBarWrap: { flex: 1, height: 8, backgroundColor: '#f0f0f0', borderRadius: 4, overflow: 'hidden', marginHorizontal: 8 },
  statusBar: { height: '100%', borderRadius: 4 },
  statusCount: { fontSize: 13, fontWeight: '700', width: 28, textAlign: 'right' },
  catRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  catName: { width: 120, fontSize: 12, color: '#333' },
  barContainer: { flex: 1, height: 8, backgroundColor: '#f0f0f0', borderRadius: 4, overflow: 'hidden', marginHorizontal: 8 },
  bar: { height: '100%', backgroundColor: '#2e7d32', borderRadius: 4 },
  catCount: { fontSize: 12, fontWeight: '600', color: '#2e7d32', width: 24, textAlign: 'right' },
  shareBtn: {
    backgroundColor: '#2e7d32', borderRadius: 14,
    padding: 18, alignItems: 'center', marginTop: 20, elevation: 4,
  },
  shareBtnText: { color: 'white', fontWeight: '700', fontSize: 15 },
  note: { fontSize: 11, color: '#aaa', textAlign: 'center', marginTop: 12, lineHeight: 16 },
  empty: { textAlign: 'center', color: '#aaa', fontSize: 14 },
});
