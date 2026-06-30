import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  Alert, ScrollView, StyleSheet, Text,
  TouchableOpacity, View
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useReport } from '../../context/ReportContext';

const ROLE_LABELS: Record<string, { label: string; icon: keyof typeof Ionicons.prototype.props.name | string; color: string; bg: string }> = {
  admin:   { label: 'Administrateur', icon: 'settings-outline', color: '#6750a4', bg: '#eaddff' },
  premium: { label: 'Premium',        icon: 'star-outline',     color: '#7d5260', bg: '#ffd8e4' },
  simple:  { label: 'Utilisateur',    icon: 'person-outline',   color: '#386a20', bg: '#D0E8C4' },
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
          <Ionicons name={roleInfo.icon as any} size={14} color={roleInfo.color} style={{ marginRight: 6 }} />
          <Text style={[styles.roleText, { color: roleInfo.color }]}>{roleInfo.label}</Text>
        </View>
      </View>

      {/* STATS */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{myReportsCount}</Text>
          <Text style={styles.statLabel}>Signalements envoyés</Text>
        </View>
      </View>

      {/* ACCÈS */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>VOS ACCÈS</Text>
        {FEATURES.map(({ label, allowed }) => (
          <View key={label} style={styles.featureRow}>
            <Ionicons
              name={allowed ? "checkmark-circle" : "close-circle-outline"}
              size={18}
              color={allowed ? '#386a20' : '#b0bec5'}
              style={{ marginRight: 10 }}
            />
            <Text style={[styles.featureLabel, !allowed && styles.featureLocked]}>{label}</Text>
            {!allowed && <Ionicons name="lock-closed-outline" size={14} color="#90a4ae" />}
          </View>
        ))}
      </View>

      {/* UPGRADE — simple uniquement */}
      {role === 'simple' && (
        <TouchableOpacity
          style={styles.upgradeButton}
          onPress={() => router.push('/premium' as any)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
            <Ionicons name="star" size={20} color="#ffe082" />
            <Text style={styles.upgradeText}>Passer à Premium</Text>
          </View>
          <Text style={styles.upgradeSubText}>Débloquez toutes les fonctionnalités d'UrbanEye</Text>
        </TouchableOpacity>
      )}

      {/* DASHBOARD — premium + admin */}
      {isPremium && (
        <TouchableOpacity
          style={styles.dashboardButton}
          onPress={() => router.push('/admin/dashboard' as any)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
            <Ionicons name={isAdmin ? "settings-outline" : "stats-chart-outline"} size={18} color="#6750a4" />
            <Text style={styles.dashboardButtonText}>
              {isAdmin ? 'Dashboard Admin' : 'Dashboard & Statistiques'}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
          <Ionicons name="log-out-outline" size={18} color="#ba1a1a" />
          <Text style={styles.signOutText}>Se déconnecter</Text>
        </View>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#FAFDF6', paddingBottom: 50 },
  avatarSection: { alignItems: 'center', paddingVertical: 28 },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#386a20', justifyContent: 'center', alignItems: 'center',
    marginBottom: 12, elevation: 2, shadowColor: '#386a20', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4,
  },
  avatarText: { fontSize: 32, color: 'white', fontWeight: '700' },
  name: { fontSize: 22, fontWeight: '700', color: '#1c1c1c', marginBottom: 2, letterSpacing: 0.2 },
  email: { fontSize: 14, color: '#666', marginBottom: 10 },
  roleBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  roleText: { fontSize: 13, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  statCard: {
    flex: 1, backgroundColor: 'white', borderRadius: 16,
    padding: 16, alignItems: 'center', elevation: 1.5, borderWidth: 1, borderColor: '#E1E4DC',
  },
  statNumber: { fontSize: 28, fontWeight: '700', color: '#386a20' },
  statLabel: { fontSize: 12, color: '#666', marginTop: 2, fontWeight: '500' },
  card: {
    backgroundColor: 'white', borderRadius: 16, padding: 16,
    marginBottom: 16, elevation: 1.5, borderWidth: 1, borderColor: '#E1E4DC',
  },
  cardTitle: {
    fontSize: 11, fontWeight: '700', color: '#386a20',
    letterSpacing: 1.2, marginBottom: 12, textTransform: 'uppercase',
  },
  featureRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#FAFDF6',
  },
  featureLabel: { flex: 1, fontSize: 14, color: '#333' },
  featureLocked: { color: '#90a4ae' },
  upgradeButton: {
    backgroundColor: '#386a20', borderRadius: 24, padding: 16,
    alignItems: 'center', marginBottom: 12, elevation: 3,
  },
  upgradeText: { color: 'white', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  upgradeSubText: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 3 },
  dashboardButton: {
    backgroundColor: '#eaddff', borderRadius: 24, padding: 16,
    alignItems: 'center', marginBottom: 12,
    borderWidth: 1, borderColor: '#d0bcff',
  },
  dashboardButtonText: { color: '#21005d', fontSize: 15, fontWeight: '700' },
  signOutButton: { padding: 14, alignItems: 'center', marginTop: 8 },
  signOutText: { color: '#ba1a1a', fontSize: 15, fontWeight: '600' },
});
