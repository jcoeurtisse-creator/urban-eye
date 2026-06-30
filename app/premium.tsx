import { Ionicons } from '@expo/vector-icons';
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
    iconName: 'phone-portrait-outline',
    recommended: true,
  },
  {
    id: 'stripe',
    label: 'Carte bancaire',
    desc: 'Visa, MasterCard internationale',
    iconName: 'card-outline',
    recommended: false,
  },
];

const FEATURES = [
  'Voir la carte et les incidents',
  'Soumettre des signalements',
  'Joindre photo, audio et vidéo',
  'Voir le statut de vos rapports',
  'Notifications push en temps réel',
  'Heatmap des zones à problèmes',
  'Historique complet',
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
        <Ionicons name="arrow-back" size={20} color="#386a20" />
        <Text style={styles.backText}>Retour</Text>
      </TouchableOpacity>

      <View style={styles.header}>
        <View style={styles.starCircle}>
          <Ionicons name="star" size={32} color="#e6a100" />
        </View>
        <Text style={styles.headerTitle}>Passer à Premium</Text>
        <Text style={styles.headerSub}>Débloquez toutes les fonctionnalités d'UrbanEye</Text>
      </View>

      {/* FONCTIONNALITÉS */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>CE QUE VOUS OBTENEZ</Text>
        {FEATURES.map(f => (
          <View key={f} style={styles.featureRow}>
            <Ionicons name="checkmark-circle" size={18} color="#386a20" style={{ marginRight: 8 }} />
            <Text style={styles.featureText}>{f}</Text>
          </View>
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
              {selectedPlan === plan.id && <Ionicons name="checkmark" size={14} color="white" />}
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
            <View style={styles.methodIconBox}>
              <Ionicons name={method.iconName as any} size={24} color="#386a20" />
            </View>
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
              {selectedMethod === method.id && <Ionicons name="checkmark" size={14} color="white" />}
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
          <Ionicons name={loading ? "hourglass-outline" : "flash-outline"} size={20} color="white" />
          <Text style={styles.subscribeBtnText}>
            {loading
              ? 'Chargement...'
              : `S'abonner — ${selectedPlan === 'monthly' ? '10 000 FCFA/mois' : '100 000 FCFA/an'}`
            }
          </Text>
        </View>
      </TouchableOpacity>

      <Text style={styles.legal}>
        Paiement sécurisé. {selectedMethod === 'fedapay' ? 'Via Fedapay — MTN MoMo & Moov Money.' : 'Via Stripe — Cartes bancaires internationales.'}
      </Text>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#FAFDF6', paddingBottom: 50 },

  backBtn: { marginTop: 40, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { color: '#386a20', fontSize: 15, fontWeight: '600' },

  header: { alignItems: 'center', paddingVertical: 20 },
  starCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: '#fff8e1', justifyContent: 'center', alignItems: 'center',
    marginBottom: 12, elevation: 1, borderWidth: 1, borderColor: '#ffe082',
  },
  headerTitle: { fontSize: 26, fontWeight: '700', color: '#1c1c1c', marginBottom: 6, letterSpacing: 0.2 },
  headerSub: { fontSize: 14, color: '#666', textAlign: 'center' },

  card: { backgroundColor: 'white', borderRadius: 16, padding: 16, marginBottom: 24, elevation: 1.5, borderWidth: 1, borderColor: '#E1E4DC' },
  cardLabel: { fontSize: 11, fontWeight: '700', color: '#386a20', letterSpacing: 1.2, marginBottom: 12, textTransform: 'uppercase' },
  featureRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  featureText: { fontSize: 14, color: '#333', lineHeight: 20, flex: 1 },

  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#386a20', letterSpacing: 1.2, marginBottom: 12, textTransform: 'uppercase' },

  plansRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  planCard: { flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 16, alignItems: 'center', elevation: 1.5, borderWidth: 2, borderColor: '#E1E4DC' },
  planCardActive: { borderColor: '#386a20' },
  planCardHighlight: { backgroundColor: '#E8F5E9', borderColor: '#D0E8C4' },
  popularBadge: { backgroundColor: '#386a20', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 8 },
  popularText: { color: 'white', fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  planLabel: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 6 },
  planPrice: { fontSize: 19, fontWeight: '700', color: '#1c1c1c' },
  planPeriod: { fontSize: 12, color: '#666', marginBottom: 6 },
  planDesc: { fontSize: 11, color: '#777', textAlign: 'center', marginBottom: 12 },
  planCheck: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#ccc', justifyContent: 'center', alignItems: 'center' },
  planCheckActive: { backgroundColor: '#386a20', borderColor: '#386a20' },

  methodsColumn: { gap: 10, marginBottom: 24 },
  methodCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 2, borderColor: '#E1E4DC', elevation: 1.5 },
  methodCardActive: { borderColor: '#386a20', backgroundColor: '#E8F5E9' },
  methodIconBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FAFDF6', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  methodBody: { flex: 1 },
  methodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  methodLabel: { fontSize: 14, fontWeight: '600', color: '#1c1c1c' },
  recommendedBadge: { backgroundColor: '#D0E8C4', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  recommendedText: { fontSize: 10, color: '#386a20', fontWeight: '700' },
  methodDesc: { fontSize: 12, color: '#666' },
  methodCheck: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#ccc', justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
  methodCheckActive: { backgroundColor: '#386a20', borderColor: '#386a20' },

  subscribeBtn: { backgroundColor: '#386a20', borderRadius: 24, padding: 16, alignItems: 'center', elevation: 3, marginBottom: 16 },
  subscribeBtnText: { color: 'white', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  legal: { fontSize: 11, color: '#777', textAlign: 'center', lineHeight: 16 },
});