import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert, Linking, ScrollView,
  StyleSheet, Text, TouchableOpacity, View
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const PLANS = [
  {
    id: 'monthly',
    label: 'Mensuel',
    price: '10 000 FCFA',
    period: '/ mois',
    desc: 'Résiliable à tout moment',
    highlight: false,
  },
  {
    id: 'yearly',
    label: 'Annuel',
    price: '100 000 FCFA',
    period: '/ an',
    desc: 'Économisez 2 mois gratuits',
    highlight: true,
  },
];

const PAYMENT_METHODS = [
  {
    id: 'fedapay',
    label: 'Mobile Money',
    desc: 'MTN MoMo, Moov Money',
    icon: '📱',
    recommended: true,
  },
  {
    id: 'stripe',
    label: 'Carte bancaire',
    desc: 'Visa, MasterCard internationale',
    icon: '💳',
    recommended: false,
  },
];

const FEATURES = [
  '✅ Voir la carte et les incidents',
  '✅ Soumettre des signalements',
  '✅ Joindre photo, audio et vidéo',
  '✅ Voir le statut de vos rapports',
  '✅ Notifications push en temps réel',
  '✅ Heatmap des zones à problèmes',
  '✅ Historique complet',
];

export default function PremiumScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedMethod, setSelectedMethod] = useState<'fedapay' | 'stripe'>('fedapay');
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (selectedMethod === 'fedapay') {
        const { data, error } = await supabase.functions.invoke('fedapay-checkout', {
          body: {
            plan: selectedPlan,
            userId: user.id,
            email: user.email,
            fullName: user.user_metadata?.full_name ?? '',
          },
        });
        if (error) throw error;
        if (data?.url) await Linking.openURL(data.url);

      } else {
        const { data, error } = await supabase.functions.invoke('create-checkout', {
          body: {
            plan: selectedPlan,
            userId: user.id,
            email: user.email,
          },
        });
        if (error) throw error;
        if (data?.url) await Linking.openURL(data.url);
      }
    } catch (err: any) {
      Alert.alert('Erreur', err.message ?? 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>

      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>← Retour</Text>
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.headerEmoji}>⭐</Text>
        <Text style={styles.headerTitle}>Passer à Premium</Text>
        <Text style={styles.headerSub}>Débloquez toutes les fonctionnalités d'UrbanEye</Text>
      </View>

      {/* FONCTIONNALITÉS */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>CE QUE VOUS OBTENEZ</Text>
        {FEATURES.map(f => (
          <Text key={f} style={styles.feature}>{f}</Text>
        ))}
      </View>

      {/* CHOIX DU PLAN */}
      <Text style={styles.sectionLabel}>CHOISISSEZ VOTRE PLAN</Text>
      <View style={styles.plansRow}>
        {PLANS.map(plan => (
          <TouchableOpacity
            key={plan.id}
            style={[
              styles.planCard,
              selectedPlan === plan.id && styles.planCardActive,
              plan.highlight && styles.planCardHighlight,
            ]}
            onPress={() => setSelectedPlan(plan.id as any)}
          >
            {plan.highlight && (
              <View style={styles.popularBadge}>
                <Text style={styles.popularText}>POPULAIRE</Text>
              </View>
            )}
            <Text style={styles.planLabel}>{plan.label}</Text>
            <Text style={styles.planPrice}>{plan.price}</Text>
            <Text style={styles.planPeriod}>{plan.period}</Text>
            <Text style={styles.planDesc}>{plan.desc}</Text>
            <View style={[styles.planCheck, selectedPlan === plan.id && styles.planCheckActive]}>
              {selectedPlan === plan.id && <Text style={styles.planCheckIcon}>✓</Text>}
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* MÉTHODE DE PAIEMENT */}
      <Text style={styles.sectionLabel}>MÉTHODE DE PAIEMENT</Text>
      <View style={styles.methodsColumn}>
        {PAYMENT_METHODS.map(method => (
          <TouchableOpacity
            key={method.id}
            style={[
              styles.methodCard,
              selectedMethod === method.id && styles.methodCardActive,
            ]}
            onPress={() => setSelectedMethod(method.id as any)}
          >
            <Text style={styles.methodIcon}>{method.icon}</Text>
            <View style={styles.methodBody}>
              <View style={styles.methodTitleRow}>
                <Text style={styles.methodLabel}>{method.label}</Text>
                {method.recommended && (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedText}>Recommandé</Text>
                  </View>
                )}
              </View>
              <Text style={styles.methodDesc}>{method.desc}</Text>
            </View>
            <View style={[styles.methodCheck, selectedMethod === method.id && styles.methodCheckActive]}>
              {selectedMethod === method.id && <Text style={styles.methodCheckIcon}>✓</Text>}
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* BOUTON */}
      <TouchableOpacity
        style={[styles.subscribeBtn, loading && { opacity: 0.7 }]}
        onPress={handleSubscribe}
        disabled={loading}
        activeOpacity={0.85}
      >
        <Text style={styles.subscribeBtnText}>
          {loading
            ? '⏳ Chargement...'
            : `S'abonner — ${selectedPlan === 'monthly' ? '10 000 FCFA/mois' : '100 000 FCFA/an'}`
          }
        </Text>
      </TouchableOpacity>

      <Text style={styles.legal}>
        Paiement sécurisé. {selectedMethod === 'fedapay' ? 'Via Fedapay — MTN MoMo & Moov Money.' : 'Via Stripe — Cartes bancaires internationales.'}
      </Text>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#f0f4f0', paddingBottom: 50 },

  backBtn: { marginTop: 40, marginBottom: 10 },
  backText: { color: '#2e7d32', fontSize: 15 },

  header: { alignItems: 'center', paddingVertical: 24 },
  headerEmoji: { fontSize: 48, marginBottom: 8 },
  headerTitle: { fontSize: 26, fontWeight: '700', color: '#1a1a1a', marginBottom: 6 },
  headerSub: { fontSize: 14, color: '#666', textAlign: 'center' },

  card: { backgroundColor: 'white', borderRadius: 16, padding: 16, marginBottom: 24, elevation: 2 },
  cardLabel: { fontSize: 11, fontWeight: '700', color: '#2e7d32', letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase' },
  feature: { fontSize: 14, color: '#333', marginBottom: 8, lineHeight: 20 },

  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#2e7d32', letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase' },

  plansRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  planCard: { flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 16, alignItems: 'center', elevation: 2, borderWidth: 2, borderColor: 'transparent' },
  planCardActive: { borderColor: '#2e7d32' },
  planCardHighlight: { backgroundColor: '#f0f9f1' },
  popularBadge: { backgroundColor: '#2e7d32', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 8 },
  popularText: { color: 'white', fontSize: 9, fontWeight: '700' },
  planLabel: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 6 },
  planPrice: { fontSize: 20, fontWeight: '700', color: '#1a1a1a' },
  planPeriod: { fontSize: 12, color: '#888', marginBottom: 6 },
  planDesc: { fontSize: 11, color: '#aaa', textAlign: 'center', marginBottom: 12 },
  planCheck: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#ddd', justifyContent: 'center', alignItems: 'center' },
  planCheckActive: { backgroundColor: '#2e7d32', borderColor: '#2e7d32' },
  planCheckIcon: { color: 'white', fontSize: 14, fontWeight: '700' },

  methodsColumn: { gap: 10, marginBottom: 24 },
  methodCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 14, padding: 14, borderWidth: 2, borderColor: 'transparent', elevation: 2 },
  methodCardActive: { borderColor: '#2e7d32' },
  methodIcon: { fontSize: 28, marginRight: 12 },
  methodBody: { flex: 1 },
  methodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  methodLabel: { fontSize: 14, fontWeight: '600', color: '#1a1a1a' },
  recommendedBadge: { backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  recommendedText: { fontSize: 10, color: '#2e7d32', fontWeight: '600' },
  methodDesc: { fontSize: 12, color: '#888' },
  methodCheck: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#ddd', justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
  methodCheckActive: { backgroundColor: '#2e7d32', borderColor: '#2e7d32' },
  methodCheckIcon: { color: 'white', fontSize: 14, fontWeight: '700' },

  subscribeBtn: { backgroundColor: '#2e7d32', borderRadius: 14, padding: 18, alignItems: 'center', elevation: 4, marginBottom: 16 },
  subscribeBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },

  legal: { fontSize: 11, color: '#aaa', textAlign: 'center', lineHeight: 16 },
});