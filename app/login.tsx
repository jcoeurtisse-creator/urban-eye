
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView,
  Modal, Platform, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View
} from 'react-native';
import { supabase } from '../lib/supabase';

const COUNTRIES = [
  { name: 'Bénin',          code: '+229', flag: '🇧🇯' },
  { name: "Côte d'Ivoire",  code: '+225', flag: '🇨🇮' },
  { name: 'Sénégal',        code: '+221', flag: '🇸🇳' },
  { name: 'Togo',           code: '+228', flag: '🇹🇬' },
  { name: 'Ghana',          code: '+233', flag: '🇬🇭' },
  { name: 'Mali',           code: '+223', flag: '🇲🇱' },
  { name: 'Burkina Faso',   code: '+226', flag: '🇧🇫' },
  { name: 'Niger',          code: '+227', flag: '🇳🇪' },
  { name: 'Nigeria',        code: '+234', flag: '🇳🇬' },
  { name: 'Guinée',         code: '+224', flag: '🇬🇳' },
  { name: 'Cameroun',       code: '+237', flag: '🇨🇲' },
  { name: 'Congo',          code: '+242', flag: '🇨🇬' },
];

type LoginTab = 'email' | 'phone';
type PhoneSignupStep = 'input' | 'otp' | 'password';

export default function LoginScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();

  const [isSignUp, setIsSignUp] = useState(params.mode === 'signup');
  const [activeTab, setActiveTab] = useState<LoginTab>('email');

  // Email auth
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Phone auth
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [phonePassword, setPhonePassword] = useState('');
  const [showPhonePassword, setShowPhonePassword] = useState(false);
  const [phoneFullName, setPhoneFullName] = useState('');
  const [phoneSignupStep, setPhoneSignupStep] = useState<PhoneSignupStep>('input');

  const [loading, setLoading] = useState(false);

  const fullPhone = `${selectedCountry.code}${phoneNumber.replace(/^0/, '')}`;
  const phoneToEmail = (phone: string) =>
    `${phone.replace(/\+/g, '').replace(/\s/g, '')}@urbaneye.phone`;

  const resetPhoneSignup = () => { setPhoneSignupStep('input'); setOtp(''); };

  // CONNEXION EMAIL
  async function handleEmailLogin() {
    if (!email || !password) { Alert.alert('Erreur', 'Remplissez tous les champs.'); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.replace('/(tabs)/map' as any);
    } catch (err: any) { Alert.alert('Erreur', err.message); }
    finally { setLoading(false); }
  }

  // CONNEXION TÉLÉPHONE
  async function handlePhoneLogin() {
    if (!phoneNumber || !password) { Alert.alert('Erreur', 'Entrez votre numéro et mot de passe.'); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: phoneToEmail(fullPhone), password,
      });
      if (error) throw error;
      router.replace('/(tabs)/map' as any);
    } catch { Alert.alert('Erreur', 'Numéro ou mot de passe incorrect.'); }
    finally { setLoading(false); }
  }

  // INSCRIPTION EMAIL
  async function handleEmailSignup() {
    if (!email || !password || !fullName.trim()) { Alert.alert('Erreur', 'Remplissez tous les champs.'); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: fullName.trim() } },
      });
      if (error) throw error;
      Alert.alert('Compte créé !', 'Vous pouvez maintenant vous connecter.');
      setIsSignUp(false); setFullName(''); setPassword('');
    } catch (err: any) { Alert.alert('Erreur', err.message); }
    finally { setLoading(false); }
  }

  // INSCRIPTION TÉLÉPHONE — Étape 1 : Envoyer OTP
  async function handleSendOTP() {
    if (!phoneNumber.trim() || !phoneFullName.trim()) {
      Alert.alert('Erreur', 'Entrez votre nom et numéro de téléphone.'); return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-otp', { body: { phone: fullPhone } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setPhoneSignupStep('otp');
    } catch (err: any) { Alert.alert('Erreur', err.message ?? "Impossible d'envoyer le SMS"); }
    finally { setLoading(false); }
  }

  // INSCRIPTION TÉLÉPHONE — Étape 2 : Vérifier OTP
  async function handleVerifyOTP() {
    if (!otp.trim() || otp.length < 6) { Alert.alert('Erreur', 'Entrez le code à 6 chiffres.'); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-otp', { body: { phone: fullPhone } });
if (error) throw error;
if (data?.error) throw new Error(data.error);

// Mode test — à retirer en production
if (data?.debug_code) {
  Alert.alert('Code de test', `Votre OTP : ${data.debug_code}`);
}
setPhoneSignupStep('otp');
    } catch (err: any) { Alert.alert('Code incorrect', err.message ?? 'Veuillez réessayer.'); }
    finally { setLoading(false); }
  }

  // INSCRIPTION TÉLÉPHONE — Étape 3 : Créer le compte
  async function handleCreatePhoneAccount() {
    if (!phonePassword || phonePassword.length < 6) {
      Alert.alert('Erreur', 'Le mot de passe doit faire au moins 6 caractères.'); return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: phoneToEmail(fullPhone),
        password: phonePassword,
        options: { data: { full_name: phoneFullName.trim(), phone: fullPhone } },
      });
      if (error) throw error;
      Alert.alert('Compte créé !', 'Connectez-vous avec votre numéro et mot de passe.');
      setIsSignUp(false); setActiveTab('phone');
      resetPhoneSignup(); setPhoneNumber(''); setPhonePassword(''); setPhoneFullName(''); setOtp('');
    } catch (err: any) { Alert.alert('Erreur', err.message); }
    finally { setLoading(false); }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.innerContainer}>

          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#386a20" />
          </TouchableOpacity>

          <View style={styles.header}>
            <Image source={require('../assets/images/logo.png')} style={styles.logo} resizeMode="contain" />
            <Text style={styles.subtitle}>
              {isSignUp ? 'Créez votre compte' : 'Connectez-vous pour agir'}
            </Text>
          </View>

          {/* TABS */}
          <View style={styles.tabs}>
            {(['email', 'phone'] as LoginTab[]).map(tab => (
              <TouchableOpacity
                key={tab}
                style={[styles.tab, activeTab === tab && styles.tabActive]}
                onPress={() => { setActiveTab(tab); resetPhoneSignup(); }}
              >
                <Ionicons
                  name={tab === 'email' ? 'mail-outline' : 'phone-portrait-outline'}
                  size={16} color={activeTab === tab ? '#386a20' : '#666'}
                />
                <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                  {tab === 'email' ? 'Email' : 'Téléphone'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ===== CONNEXION EMAIL ===== */}
          {!isSignUp && activeTab === 'email' && (
            <View style={styles.form}>
              <View style={styles.inputWrapper}>
                <Ionicons name="mail-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput style={styles.input} placeholder="Adresse email" placeholderTextColor="#999"
                  value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput style={[styles.input, { flex: 1 }]} placeholder="Mot de passe" placeholderTextColor="#999"
                  value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={22} color="#666" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={[styles.button, loading && { opacity: 0.7 }]} onPress={handleEmailLogin} disabled={loading}>
                {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>SE CONNECTER</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* ===== CONNEXION TÉLÉPHONE ===== */}
          {!isSignUp && activeTab === 'phone' && (
            <View style={styles.form}>
              <TouchableOpacity style={styles.countrySelector} onPress={() => setShowCountryPicker(true)}>
                <Text style={styles.countryFlag}>{selectedCountry.flag}</Text>
                <Text style={styles.countryCode}>{selectedCountry.code}</Text>
                <Text style={styles.countryName}>{selectedCountry.name}</Text>
                <Ionicons name="chevron-down" size={16} color="#666" style={{ marginLeft: 'auto' }} />
              </TouchableOpacity>
              <View style={styles.inputWrapper}>
                <Ionicons name="call-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput style={styles.input} placeholder="Numéro sans indicatif" placeholderTextColor="#999"
                  value={phoneNumber} onChangeText={setPhoneNumber} keyboardType="phone-pad" />
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput style={[styles.input, { flex: 1 }]} placeholder="Mot de passe" placeholderTextColor="#999"
                  value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={22} color="#666" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={[styles.button, loading && { opacity: 0.7 }]} onPress={handlePhoneLogin} disabled={loading}>
                {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>SE CONNECTER</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* ===== INSCRIPTION EMAIL ===== */}
          {isSignUp && activeTab === 'email' && (
            <View style={styles.form}>
              <View style={styles.inputWrapper}>
                <Ionicons name="person-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput style={styles.input} placeholder="Nom complet" placeholderTextColor="#999"
                  value={fullName} onChangeText={setFullName} autoCapitalize="words" />
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons name="mail-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput style={styles.input} placeholder="Adresse email" placeholderTextColor="#999"
                  value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput style={[styles.input, { flex: 1 }]} placeholder="Mot de passe (min. 6 caractères)"
                  placeholderTextColor="#999" value={password} onChangeText={setPassword}
                  secureTextEntry={!showPassword} autoCapitalize="none" />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={22} color="#666" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={[styles.button, loading && { opacity: 0.7 }]} onPress={handleEmailSignup} disabled={loading}>
                {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>CRÉER UN COMPTE</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* ===== INSCRIPTION TÉLÉPHONE ===== */}
          {isSignUp && activeTab === 'phone' && (
            <View style={styles.form}>

              {/* Indicateur d'étapes */}
              <View style={styles.stepIndicator}>
                <View style={[styles.stepDot, styles.stepDotActive, phoneSignupStep !== 'input' && styles.stepDotDone]} />
                <View style={[styles.stepLine, phoneSignupStep !== 'input' && styles.stepLineDone]} />
                <View style={[styles.stepDot, phoneSignupStep === 'otp' && styles.stepDotActive, phoneSignupStep === 'password' && styles.stepDotDone]} />
                <View style={[styles.stepLine, phoneSignupStep === 'password' && styles.stepLineDone]} />
                <View style={[styles.stepDot, phoneSignupStep === 'password' && styles.stepDotActive]} />
              </View>

              {/* ÉTAPE 1 */}
              {phoneSignupStep === 'input' && (
                <>
                  <Text style={styles.stepLabel}>Étape 1 — Vos informations</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="person-outline" size={20} color="#666" style={styles.inputIcon} />
                    <TextInput style={styles.input} placeholder="Nom complet" placeholderTextColor="#999"
                      value={phoneFullName} onChangeText={setPhoneFullName} autoCapitalize="words" />
                  </View>
                  <TouchableOpacity style={styles.countrySelector} onPress={() => setShowCountryPicker(true)}>
                    <Text style={styles.countryFlag}>{selectedCountry.flag}</Text>
                    <Text style={styles.countryCode}>{selectedCountry.code}</Text>
                    <Text style={styles.countryName}>{selectedCountry.name}</Text>
                    <Ionicons name="chevron-down" size={16} color="#666" style={{ marginLeft: 'auto' }} />
                  </TouchableOpacity>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="call-outline" size={20} color="#666" style={styles.inputIcon} />
                    <TextInput style={styles.input} placeholder="Numéro sans indicatif" placeholderTextColor="#999"
                      value={phoneNumber} onChangeText={setPhoneNumber} keyboardType="phone-pad" />
                  </View>
                  <Text style={styles.phoneHint}>Numéro complet : {fullPhone || '—'}</Text>
                  <TouchableOpacity style={[styles.button, loading && { opacity: 0.7 }]} onPress={handleSendOTP} disabled={loading}>
                    {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>ENVOYER LE CODE SMS →</Text>}
                  </TouchableOpacity>
                </>
              )}

              {/* ÉTAPE 2 */}
              {phoneSignupStep === 'otp' && (
                <>
                  <Text style={styles.stepLabel}>Étape 2 — Vérification SMS</Text>
                  <Text style={styles.otpSubtitle}>Code envoyé au {fullPhone}</Text>
                  <TextInput style={styles.otpInput} placeholder="000000" placeholderTextColor="#ccc"
                    value={otp} onChangeText={setOtp} keyboardType="number-pad" maxLength={6} textAlign="center" />
                  <TouchableOpacity style={[styles.button, loading && { opacity: 0.7 }]} onPress={handleVerifyOTP} disabled={loading}>
                    {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>VÉRIFIER LE CODE →</Text>}
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.switchButton} onPress={resetPhoneSignup}>
                    <Text style={styles.switchText}>← Changer de numéro</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.resendBtn} onPress={handleSendOTP} disabled={loading}>
                    <Text style={styles.resendText}>Renvoyer le code</Text>
                  </TouchableOpacity>
                </>
              )}

              {/* ÉTAPE 3 */}
              {phoneSignupStep === 'password' && (
                <>
                  <Text style={styles.stepLabel}>Étape 3 — Créez votre mot de passe</Text>
                  <Text style={styles.phoneHint}>Numéro vérifié ! Choisissez un mot de passe pour vous reconnecter.</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
                    <TextInput style={[styles.input, { flex: 1 }]} placeholder="Mot de passe (min. 6 caractères)"
                      placeholderTextColor="#999" value={phonePassword} onChangeText={setPhonePassword}
                      secureTextEntry={!showPhonePassword} autoCapitalize="none" />
                    <TouchableOpacity onPress={() => setShowPhonePassword(!showPhonePassword)} style={styles.eyeBtn}>
                      <Ionicons name={showPhonePassword ? 'eye-off-outline' : 'eye-outline'} size={22} color="#666" />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity style={[styles.button, loading && { opacity: 0.7 }]} onPress={handleCreatePhoneAccount} disabled={loading}>
                    {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>CRÉER MON COMPTE</Text>}
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {/* Toggle connexion/inscription */}
          <TouchableOpacity style={styles.switchButton} onPress={() => {
            setIsSignUp(!isSignUp); setPassword(''); setFullName(''); resetPhoneSignup();
          }}>
            <Text style={styles.switchText}>
              {isSignUp ? 'Déjà membre ? Se connecter' : 'Nouveau ? Créer un compte'}
            </Text>
          </TouchableOpacity>

        </View>
      </ScrollView>

      {/* MODAL PAYS */}
      <Modal visible={showCountryPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choisissez votre pays</Text>
              <TouchableOpacity onPress={() => setShowCountryPicker(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {COUNTRIES.map(country => (
                <TouchableOpacity key={country.code}
                  style={[styles.countryItem, selectedCountry.code === country.code && styles.countryItemActive]}
                  onPress={() => { setSelectedCountry(country); setShowCountryPicker(false); }}>
                  <Text style={styles.countryItemFlag}>{country.flag}</Text>
                  <Text style={styles.countryItemName}>{country.name}</Text>
                  <Text style={styles.countryItemCode}>{country.code}</Text>
                  {selectedCountry.code === country.code && (
                    <Ionicons name="checkmark" size={18} color="#386a20" style={{ marginLeft: 'auto' }} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFDF6' },
  scroll: { flexGrow: 1, backgroundColor: '#FAFDF6' },
  innerContainer: { padding: 25, paddingTop: 90, backgroundColor: '#FAFDF6', flex: 1 },
  backBtn: { position: 'absolute', top: 50, left: 20, zIndex: 10, padding: 8 },
  header: { alignItems: 'center', marginBottom: 20 },
  logo: { width: 140, height: 140, marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#55624c', fontWeight: '500', textAlign: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: '#E1E4DC', borderRadius: 20, padding: 4, marginBottom: 20 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 16 },
  tabActive: { backgroundColor: 'white', elevation: 1.5 },
  tabText: { fontSize: 14, color: '#666', fontWeight: '500' },
  tabTextActive: { color: '#386a20', fontWeight: '700' },
  form: { marginTop: 4 },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 14, borderWidth: 1, borderColor: '#D0E8C4', marginBottom: 14, paddingHorizontal: 14,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 15, fontSize: 15, color: '#1c1c1c', backgroundColor: 'transparent' },
  eyeBtn: { padding: 8 },
  button: { backgroundColor: '#386a20', padding: 16, borderRadius: 24, alignItems: 'center', marginTop: 8, marginBottom: 4, elevation: 2 },
  buttonText: { color: '#ffffff', fontWeight: '700', fontSize: 15, letterSpacing: 0.3 },
  switchButton: { marginTop: 18, alignItems: 'center', marginBottom: 10 },
  switchText: { color: '#386a20', fontWeight: '700', fontSize: 14 },
  countrySelector: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 14, borderWidth: 1, borderColor: '#D0E8C4', padding: 14, marginBottom: 12, gap: 10,
  },
  countryFlag: { fontSize: 22 },
  countryCode: { fontSize: 15, fontWeight: '700', color: '#1c1c1c' },
  countryName: { fontSize: 14, color: '#666' },
  phoneHint: { fontSize: 12, color: '#666', marginBottom: 10, marginLeft: 4 },
  stepIndicator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  stepDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#E1E4DC', borderWidth: 2, borderColor: '#E1E4DC' },
  stepDotActive: { backgroundColor: '#386a20', borderColor: '#386a20' },
  stepDotDone: { backgroundColor: '#D0E8C4', borderColor: '#D0E8C4' },
  stepLine: { width: 40, height: 2, backgroundColor: '#E1E4DC' },
  stepLineDone: { backgroundColor: '#D0E8C4' },
  stepLabel: { fontSize: 13, fontWeight: '600', color: '#666', textAlign: 'center', marginBottom: 16 },
  otpSubtitle: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 16, lineHeight: 20 },
  otpInput: {
    fontSize: 32, fontWeight: '700', color: '#1c1c1c', backgroundColor: 'white',
    borderRadius: 16, borderWidth: 2, borderColor: '#386a20',
    padding: 16, marginBottom: 16, letterSpacing: 10,
  },
  resendBtn: { marginTop: 10, alignItems: 'center' },
  resendText: { color: '#666', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%', paddingBottom: 30 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#FAFDF6' },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#1c1c1c' },
  countryItem: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12, borderBottomWidth: 0.5, borderBottomColor: '#FAFDF6' },
  countryItemActive: { backgroundColor: '#E8F5E9' },
  countryItemFlag: { fontSize: 22 },
  countryItemName: { fontSize: 15, color: '#1c1c1c', flex: 1 },
  countryItemCode: { fontSize: 14, color: '#666', fontWeight: '500' },
});
