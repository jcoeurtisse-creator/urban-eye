import { useRouter } from 'expo-router';
import {
  Alert, ScrollView, StyleSheet, Text,
  TouchableOpacity, View
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useReport } from '../../context/ReportContext';

const ROLE_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  admin:   { label: '⚙️ Administrateur', color: '#7c3aed', bg: '#f3e8ff' },
  premium: { label: '⭐ Premium',         color: '#b45309', bg: '#fef3c7' },
  simple:  { label: '👤 Utilisateur',     color: '#1f6b3a', bg: '#d1fae5' },
};

export default function ProfileScreen() {
  const { user, role, isAdmin, isPremium, signOut } = useAuth();
  const { reports } = useReport();
  const router = useRouter();

  const myReportsCount = reports.filter(r => r.user_id === user?.id).length;
  const roleInfo = ROLE_LABELS[role ?? 'simple'];

  const handleSignOut = () => {
    Alert.alert("Déconnexion", "Voulez-vous vraiment vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Déconnexion", style: "destructive", onPress: async () => {
        await signOut();
        router.replace('/login');
      }},
    ]);
  };

  const FEATURES = [
    { label: 'Voir la carte',                  allowed: true },
    { label: 'Soumettre un signalement',        allowed: true },
    { label: 'Joindre photo, vidéo et vocal',   allowed: true },
    { label: 'Voter sur les incidents',         allowed: true },
    { label: 'Voir le statut de ses rapports',  allowed: true },
    { label: 'Voir le nombre de votes',         allowed: isPremium },
    { label: 'Heatmap des zones',               allowed: isPremium },
    { label: 'Dashboard & statistiques',        allowed: isPremium },
    { label: 'Export PDF / Rapport',            allowed: isPremium },
    { label: 'Modifier statut des rapports',    allowed: isAdmin },
   
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* AVATAR */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user?.user_metadata?.full_name?.charAt(0)?.toUpperCase() ?? '?'}
          </Text>
        </View>
        <Text style={styles.name}>{user?.user_metadata?.full_name ?? 'Utilisateur'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={[styles.roleBadge, { backgroundColor: roleInfo.bg }]}>
          <Text style={[styles.roleText, { color: roleInfo.color }]}>{roleInfo.label}</Text>
        </View>
      </View>

      {/* STATS */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{myReportsCount}</Text>
          <Text style={styles.statLabel}>Signalements</Text>
        </View>
        
      </View>

      {/* ACCÈS */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Vos accès</Text>
        {FEATURES.map(({ label, allowed }) => (
          <View key={label} style={styles.featureRow}>
            <Text style={[styles.featureIcon, { color: allowed ? '#2e7d32' : '#ccc' }]}>
              {allowed ? '✓' : '✗'}
            </Text>
            <Text style={[styles.featureLabel, !allowed && styles.featureLocked]}>{label}</Text>
            {!allowed && <Text style={styles.lockIcon}>🔒</Text>}
          </View>
        ))}
      </View>

      {/* UPGRADE — simple uniquement */}
      {role === 'simple' && (
        <TouchableOpacity
          style={styles.upgradeButton}
          onPress={() => router.push('/premium' as any)}
        >
          <Text style={styles.upgradeText}>⭐ Passer à Premium</Text>
          <Text style={styles.upgradeSubText}>Débloquez toutes les fonctionnalités</Text>
        </TouchableOpacity>
      )}

      {/* DASHBOARD — premium + admin */}
      {isPremium && (
        <TouchableOpacity
          style={styles.dashboardButton}
          onPress={() => router.push('/admin/dashboard' as any)}
        >
          <Text style={styles.dashboardButtonText}>
            {isAdmin ? '⚙️ Dashboard Admin' : '📊 Dashboard & Statistiques'}
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Se déconnecter</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#f0f4f0', paddingBottom: 50 },
  avatarSection: { alignItems: 'center', paddingVertical: 28 },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#2e7d32', justifyContent: 'center', alignItems: 'center',
    marginBottom: 12, elevation: 4,
  },
  avatarText: { fontSize: 32, color: 'white', fontWeight: '700' },
  name: { fontSize: 20, fontWeight: '700', color: '#1a1a1a', marginBottom: 2 },
  email: { fontSize: 14, color: '#666', marginBottom: 10 },
  roleBadge: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20 },
  roleText: { fontSize: 13, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  statCard: {
    flex: 1, backgroundColor: 'white', borderRadius: 12,
    padding: 16, alignItems: 'center', elevation: 2,
  },
  statNumber: { fontSize: 28, fontWeight: '700', color: '#2e7d32' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 2 },
  card: {
    backgroundColor: 'white', borderRadius: 16, padding: 16,
    marginBottom: 16, elevation: 2,
  },
  cardTitle: {
    fontSize: 11, fontWeight: '700', color: '#2e7d32',
    letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase',
  },
  featureRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#f0f0f0',
  },
  featureIcon: { fontSize: 14, fontWeight: '700', width: 22 },
  featureLabel: { flex: 1, fontSize: 14, color: '#333' },
  featureLocked: { color: '#bbb' },
  lockIcon: { fontSize: 13 },
  upgradeButton: {
    backgroundColor: '#2e7d32', borderRadius: 14, padding: 18,
    alignItems: 'center', marginBottom: 12, elevation: 4,
  },
  upgradeText: { color: 'white', fontSize: 16, fontWeight: '700' },
  upgradeSubText: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 3 },
  dashboardButton: {
    backgroundColor: '#f3e8ff', borderRadius: 14, padding: 16,
    alignItems: 'center', marginBottom: 12,
    borderWidth: 1, borderColor: '#d8b4fe',
  },
  dashboardButtonText: { color: '#7c3aed', fontSize: 15, fontWeight: '600' },
  signOutButton: { padding: 16, alignItems: 'center' },
  signOutText: { color: '#e74c3c', fontSize: 15 },
});
