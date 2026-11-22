import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, SafeAreaView, Alert, ActivityIndicator, Modal } from 'react-native';
import { ArrowLeft, Mail, Lock, User, Phone, Award, Building, CheckCircle, Tag, Sparkles, X, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { API, setToken } from '../../services/api';
import { ForgotPasswordModal } from './ForgotPasswordModal';

interface Props {
  initialMode?: 'login' | 'signup';
  onBack: () => void;
}

const SUBJECT_CHOICES = ['Mathematics', 'Physics', 'Chemistry'];

export const TutorLoginScreen: React.FC<Props> = ({ initialMode = 'login', onBack }) => {
  const { login } = useAuth();
  const [isSignUp, setIsSignUp] = useState(initialMode === 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('');
  const [college, setCollege] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Mathematics']);
  const [experienceYears, setExperienceYears] = useState('');
  const [stateCode, setStateCode] = useState<'AP' | 'TS'>('TS');
  const [district, setDistrict] = useState('Hyderabad');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showForgot, setShowForgot] = useState(false);

  // Tutor Subscription Activation Modal state
  const [activationData, setActivationData] = useState<any | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('TUTOR_PRO_499');
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState<number>(0);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [activating, setActivating] = useState(false);

  const toggleSubject = (sub: string) => {
    setSelectedSubjects(prev =>
      prev.includes(sub) ? (prev.length > 1 ? prev.filter(s => s !== sub) : prev) : [...prev, sub]
    );
  };

  const handleApplyTutorPromo = async () => {
    if (!promoCode.trim()) return;
    setValidatingPromo(true);
    setPromoError(null);
    try {
      const res = await API.validatePromoCode(promoCode.trim(), selectedPlanId, 'tutor');
      if (res.success && res.promo) {
        setPromoDiscount(res.promo.discount_amount || 0);
      } else {
        setPromoDiscount(0);
        setPromoError(res.message || 'Invalid promo code for tutor plan.');
      }
    } catch (err: any) {
      setPromoDiscount(0);
      setPromoError(err?.message || 'Could not validate promo code.');
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleActivateSubscription = async () => {
    if (!activationData) return;
    setActivating(true);
    try {
      setToken(activationData.token);
      const ordRes = await API.createPaymentOrder(selectedPlanId, promoCode.trim() || undefined);
      if (ordRes.success) {
        const verRes = await API.verifyPayment({
          order_id: ordRes.order_id,
          payment_id: `pay_tutor_${Date.now()}`,
          plan_id: selectedPlanId,
          referral_code: promoCode.trim() || undefined
        });
        if (verRes.success) {
          Alert.alert(
            'Tutor Profile Activated!',
            'Your annual subscription has been activated successfully. Welcome to CetBuddy Faculty.',
            [{ text: 'Enter Dashboard', onPress: () => login(activationData.token, activationData.user) }]
          );
        } else {
          Alert.alert('Payment Failed', verRes.message || 'Verification could not be completed.');
        }
      } else {
        Alert.alert('Payment Error', ordRes.message || 'Could not initiate subscription order.');
      }
    } catch (err: any) {
      Alert.alert('Payment Failed', err?.message || 'Transaction error.');
    } finally {
      setActivating(false);
    }
  };

  const handleSubmit = async () => {
    setErrorMsg('');

    if (isSignUp) {
      if (!fullName.trim() || !phone.trim() || !email.trim() || !password || !qualification.trim() || !experienceYears.trim()) {
        setErrorMsg('Please fill in all required tutor registration fields.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Password and Confirm Password do not match.');
        return;
      }
    } else {
      if (!email.trim() || !password) {
        setErrorMsg('Please enter your email/mobile and password.');
        return;
      }
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const res = await API.tutorSignup({
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password,
          confirm_password: confirmPassword,
          qualification: qualification.trim(),
          college_university: college.trim() || undefined,
          subjects: selectedSubjects,
          experience_years: parseInt(experienceYears, 10) || 1,
          state: stateCode,
          district: district.trim() || 'Hyderabad'
        });
        if (res.success && res.token) {
          Alert.alert(
            'Tutor Account Created',
            'Your tutor profile has been submitted for admin verification. You can set up your availability and profile inside the Tutor Portal.',
            [{ text: 'Continue', onPress: () => login(res.token, res.user) }]
          );
        } else {
          setErrorMsg(res.message || 'Tutor registration failed.');
        }
      } else {
        const res = await API.tutorLogin({ email: email.trim(), password });
        if (res.success && res.token) {
          await login(res.token, res.user);
        } else if (res.status === 'NEEDS_SUBSCRIPTION_PAYMENT') {
          setActivationData(res);
          if (res.tutor_plans?.length) setSelectedPlanId(res.tutor_plans[0].id);
        } else {
          setErrorMsg(res.message || 'Tutor login failed.');
        }
      }
    } catch (err: any) {
      if (err.data?.status === 'NEEDS_SUBSCRIPTION_PAYMENT') {
        setActivationData(err.data);
        if (err.data.tutor_plans?.length) setSelectedPlanId(err.data.tutor_plans[0].id);
        return;
      }
      setErrorMsg(err.message || 'Could not reach server. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <ArrowLeft size={20} color="#0f172a" />
        </TouchableOpacity>

        <Text style={styles.title}>{isSignUp ? 'Create Tutor Account' : 'Tutor Portal Login'}</Text>
        <Text style={styles.subtitle}>
          {isSignUp
            ? 'Register as an EAPCET tutor. Profiles appear to students after Admin approval.'
            : 'Dedicated Tutor Portal sign-in'}
        </Text>

        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, !isSignUp && styles.toggleBtnActive]}
            onPress={() => { setIsSignUp(false); setErrorMsg(''); }}
          >
            <Text style={[styles.toggleText, !isSignUp && styles.toggleTextActive]}>Tutor Login</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, isSignUp && styles.toggleBtnActive]}
            onPress={() => { setIsSignUp(true); setErrorMsg(''); }}
          >
            <Text style={[styles.toggleText, isSignUp && styles.toggleTextActive]}>Register as Tutor</Text>
          </TouchableOpacity>
        </View>

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          {isSignUp && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Full Name *</Text>
                <View style={styles.inputWrapper}>
                  <User size={18} color="#94a3b8" style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="e.g. Dr. Kavya R" value={fullName} onChangeText={setFullName} />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Mobile Number *</Text>
                <View style={styles.inputWrapper}>
                  <Phone size={18} color="#94a3b8" style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="10-digit mobile number" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Qualification *</Text>
                <View style={styles.inputWrapper}>
                  <Award size={18} color="#94a3b8" style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="e.g. M.Sc Physics / B.Tech" value={qualification} onChangeText={setQualification} />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>College / University</Text>
                <View style={styles.inputWrapper}>
                  <Building size={18} color="#94a3b8" style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="e.g. Osmania University / JNTU" value={college} onChangeText={setCollege} />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Teaching Subjects *</Text>
                <View style={styles.chipsWrap}>
                  {SUBJECT_CHOICES.map(sub => {
                    const active = selectedSubjects.includes(sub);
                    return (
                      <TouchableOpacity
                        key={sub}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => toggleSubject(sub)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{sub}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.gridRow}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Teaching Experience (Years) *</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. 5"
                      keyboardType="numeric"
                      value={experienceYears}
                      onChangeText={setExperienceYears}
                    />
                  </View>
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>City / District</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput style={styles.input} placeholder="Hyderabad" value={district} onChangeText={setDistrict} />
                  </View>
                </View>
              </View>
            </>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{isSignUp ? 'Email Address *' : 'Email or Mobile Number *'}</Text>
            <View style={styles.inputWrapper}>
              <Mail size={18} color="#94a3b8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="tutor@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password *</Text>
            <View style={styles.inputWrapper}>
              <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
              <TextInput style={styles.input} placeholder="Min 6 characters" secureTextEntry value={password} onChangeText={setPassword} />
            </View>
          </View>

          {isSignUp && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Confirm Password *</Text>
              <View style={styles.inputWrapper}>
                <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput style={styles.input} placeholder="Re-enter password" secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} />
              </View>
            </View>
          )}

          {!isSignUp && (
            <TouchableOpacity style={styles.forgotBtn} onPress={() => setShowForgot(true)}>
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.submitText}>
                {isSignUp ? 'Create Tutor Account' : 'Login to Tutor Portal'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <ForgotPasswordModal
        visible={showForgot}
        defaultEmail={email.includes('@') ? email : ''}
        onClose={() => setShowForgot(false)}
      />

      {/* Tutor Subscription Activation Modal */}
      <Modal visible={Boolean(activationData)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={20} color="#7c3aed" />
                  <Text style={styles.modalTitle}>Tutor Profile Approved!</Text>
                </View>
                <Text style={styles.modalSub}>
                  Complete your annual subscription to activate your tutor dashboard.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setActivationData(null)} style={styles.closeBtn}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Tutor Plans */}
              <Text style={styles.sectionHeading}>SELECT ANNUAL TUTOR PLAN</Text>
              {(activationData?.tutor_plans || [
                { id: 'TUTOR_PRO_499', name: 'Tutor Pro Annual', price_inr: 499, description: '12 Months access to student demo leads' },
                { id: 'TUTOR_ANNUAL_999', name: 'Tutor Premium Master', price_inr: 999, description: '12 Months priority student listing & zero commission' }
              ]).map((plan: any) => {
                const isSelected = selectedPlanId === plan.id;
                return (
                  <TouchableOpacity
                    key={plan.id}
                    style={[styles.tutorPlanCard, isSelected && styles.tutorPlanCardActive]}
                    onPress={() => setSelectedPlanId(plan.id)}
                    activeOpacity={0.88}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tutorPlanName, isSelected && styles.tutorPlanNameActive]}>
                        {plan.name}
                      </Text>
                      <Text style={styles.tutorPlanDesc}>{plan.description}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.tutorPlanPrice, isSelected && styles.tutorPlanPriceActive]}>
                        ₹{plan.price_inr}
                      </Text>
                      <Text style={styles.tutorPlanValidity}>/ 12 Months</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}

              {/* Promo Code Input */}
              <View style={styles.promoWrap}>
                <Text style={styles.promoLabel}>HAVE A PROMO / REFERRAL CODE?</Text>
                <View style={styles.promoInputRow}>
                  <Tag size={16} color="#7c3aed" style={{ marginLeft: 10 }} />
                  <TextInput
                    style={styles.promoInput}
                    placeholder="e.g. TUTOR100"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="characters"
                    value={promoCode}
                    onChangeText={(txt) => {
                      setPromoCode(txt.toUpperCase());
                      setPromoDiscount(0);
                      setPromoError(null);
                    }}
                  />
                  <TouchableOpacity
                    style={styles.applyPromoBtn}
                    onPress={handleApplyTutorPromo}
                    disabled={validatingPromo || !promoCode.trim()}
                  >
                    {validatingPromo ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.applyPromoBtnText}>Apply</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {promoDiscount > 0 && (
                  <View style={styles.promoSuccessRow}>
                    <CheckCircle size={14} color="#059669" />
                    <Text style={styles.promoSuccessText}>
                      Promo applied! You save ₹{promoDiscount} on your subscription.
                    </Text>
                  </View>
                )}

                {Boolean(promoError) && (
                  <Text style={styles.promoErrorText}>{promoError}</Text>
                )}
              </View>

              {/* Order Summary */}
              {(() => {
                const planObj = (activationData?.tutor_plans || []).find((p: any) => p.id === selectedPlanId) || { price_inr: 499 };
                const origPrice = Number(planObj.price_inr || 499);
                const finalPrice = Math.max(0, origPrice - promoDiscount);
                return (
                  <View style={styles.summaryCard}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Subscription Fee</Text>
                      <Text style={styles.summaryVal}>₹{origPrice}</Text>
                    </View>
                    {promoDiscount > 0 && (
                      <View style={styles.summaryRow}>
                        <Text style={[styles.summaryLabel, { color: '#059669' }]}>Promo Discount</Text>
                        <Text style={[styles.summaryVal, { color: '#059669' }]}>-₹{promoDiscount}</Text>
                      </View>
                    )}
                    <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                      <Text style={styles.totalLabel}>Total Payable</Text>
                      <Text style={styles.totalVal}>₹{finalPrice}</Text>
                    </View>
                  </View>
                );
              })()}

              <TouchableOpacity
                style={styles.activateBtn}
                onPress={handleActivateSubscription}
                disabled={activating}
              >
                {activating ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.activateBtnText}>Pay &amp; Activate Tutor Dashboard</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  scroll: { paddingHorizontal: 24, paddingVertical: 16, paddingBottom: 40 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 25, fontWeight: '900', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b', fontWeight: '500', marginTop: 4, marginBottom: 18 },
  toggleContainer: { flexDirection: 'row', backgroundColor: '#f1f5f9', borderRadius: 14, padding: 4, marginBottom: 16 },
  toggleBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  toggleBtnActive: { backgroundColor: '#9333ea' },
  toggleText: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  toggleTextActive: { color: '#ffffff' },
  errorBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 12, padding: 12, marginBottom: 14 },
  errorText: { fontSize: 12, fontWeight: '700', color: '#dc2626' },
  form: { gap: 12 },
  gridRow: { flexDirection: 'row', gap: 10 },
  inputGroup: { gap: 5 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 14, color: '#0f172a' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  chipActive: { backgroundColor: '#9333ea', borderColor: '#9333ea' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#ffffff' },
  forgotBtn: { alignSelf: 'flex-end' },
  forgotText: { fontSize: 12, fontWeight: '700', color: '#9333ea' },
  submitBtn: { backgroundColor: '#9333ea', borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  submitText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { backgroundColor: '#ffffff', borderRadius: 20, padding: 20, width: '100%', maxWidth: 440, maxHeight: '88%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingBottom: 12 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  modalSub: { fontSize: 12, color: '#64748b', marginTop: 2, lineHeight: 16 },
  closeBtn: { padding: 4 },
  sectionHeading: { fontSize: 11, fontWeight: '800', color: '#64748b', letterSpacing: 0.5, marginBottom: 8 },
  tutorPlanCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#e2e8f0', backgroundColor: '#f8fafc', marginBottom: 10 },
  tutorPlanCardActive: { borderColor: '#7c3aed', backgroundColor: '#faf5ff' },
  tutorPlanName: { fontSize: 14, fontWeight: '800', color: '#1e293b' },
  tutorPlanNameActive: { color: '#6d28d9' },
  tutorPlanDesc: { fontSize: 11, color: '#64748b', marginTop: 2 },
  tutorPlanPrice: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  tutorPlanPriceActive: { color: '#7c3aed' },
  tutorPlanValidity: { fontSize: 10, color: '#94a3b8', fontWeight: '700' },
  promoWrap: { marginTop: 8, marginBottom: 14 },
  promoLabel: { fontSize: 11, fontWeight: '800', color: '#64748b', letterSpacing: 0.5, marginBottom: 6 },
  promoInputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, backgroundColor: '#f8fafc', overflow: 'hidden' },
  promoInput: { flex: 1, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, fontWeight: '700', color: '#0f172a' },
  applyPromoBtn: { backgroundColor: '#7c3aed', paddingHorizontal: 16, paddingVertical: 10 },
  applyPromoBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  promoSuccessRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  promoSuccessText: { fontSize: 11, color: '#059669', fontWeight: '700' },
  promoErrorText: { fontSize: 11, color: '#dc2626', fontWeight: '600', marginTop: 4 },
  summaryCard: { backgroundColor: '#f8fafc', borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  summaryLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  summaryVal: { fontSize: 12, fontWeight: '700', color: '#1e293b' },
  summaryTotalRow: { borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 8, marginTop: 4, marginBottom: 0 },
  totalLabel: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  totalVal: { fontSize: 16, fontWeight: '900', color: '#7c3aed' },
  activateBtn: { backgroundColor: '#7c3aed', borderRadius: 14, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', shadowColor: '#7c3aed', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 3 },
  activateBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' }
});
