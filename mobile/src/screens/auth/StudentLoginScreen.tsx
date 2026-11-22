import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, SafeAreaView, Alert, ActivityIndicator } from 'react-native';
import { ArrowLeft, Mail, Lock, User, Phone, MapPin, GraduationCap } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { API } from '../../services/api';
import { ForgotPasswordModal } from './ForgotPasswordModal';

interface Props {
  initialMode?: 'login' | 'signup';
  onBack: () => void;
}

const CLASS_YEARS = ['Intermediate 1st Year', 'Intermediate 2nd Year', 'Long Term / Dropper'];

export const StudentLoginScreen: React.FC<Props> = ({ initialMode = 'login', onBack }) => {
  const { login } = useAuth();
  const [isSignUp, setIsSignUp] = useState(initialMode === 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [classYear, setClassYear] = useState('Intermediate 2nd Year');
  const [statePref, setStatePref] = useState<'AP' | 'TS'>('AP');
  const [district, setDistrict] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showForgot, setShowForgot] = useState(false);

  const handleSubmit = async () => {
    setErrorMsg('');

    if (isSignUp) {
      if (!fullName.trim() || !phone.trim() || !email.trim() || !password || !confirmPassword || !district.trim()) {
        setErrorMsg('Please fill in all required student registration fields.');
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
        const res = await API.studentSignup({
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password,
          confirm_password: confirmPassword,
          class_year: classYear,
          state: statePref,
          district: district.trim(),
          state_preference: statePref
        });
        if (res.success && res.token) {
          await login(res.token, res.user);
        } else {
          setErrorMsg(res.message || 'Registration failed.');
        }
      } else {
        const res = await API.studentLogin({ email: email.trim(), password });
        if (res.success && res.token) {
          await login(res.token, res.user);
        } else {
          setErrorMsg(res.message || 'Login failed.');
        }
      }
    } catch (err: any) {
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

        <Text style={styles.title}>{isSignUp ? 'Create Student Account' : 'Student Login'}</Text>
        <Text style={styles.subtitle}>
          {isSignUp
            ? 'Register for AP & TS EAPCET 2027 preparation'
            : 'Sign in with your student email or mobile number'}
        </Text>

        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, !isSignUp && styles.toggleBtnActive]}
            onPress={() => { setIsSignUp(false); setErrorMsg(''); }}
          >
            <Text style={[styles.toggleText, !isSignUp && styles.toggleTextActive]}>Login</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, isSignUp && styles.toggleBtnActive]}
            onPress={() => { setIsSignUp(true); setErrorMsg(''); }}
          >
            <Text style={[styles.toggleText, isSignUp && styles.toggleTextActive]}>Create Account</Text>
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
                  <TextInput
                    style={styles.input}
                    placeholder="Enter full name"
                    value={fullName}
                    onChangeText={setFullName}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Mobile Number *</Text>
                <View style={styles.inputWrapper}>
                  <Phone size={18} color="#94a3b8" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="10-digit mobile number"
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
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
                placeholder={isSignUp ? 'student@example.com' : 'Email or mobile number'}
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
              <TextInput
                style={styles.input}
                placeholder="Min 6 characters"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>
          </View>

          {isSignUp && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Confirm Password *</Text>
                <View style={styles.inputWrapper}>
                  <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Re-enter password"
                    secureTextEntry
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Class / Intermediate Year *</Text>
                <View style={styles.chipsWrap}>
                  {CLASS_YEARS.map(cy => (
                    <TouchableOpacity
                      key={cy}
                      style={[styles.chip, classYear === cy && styles.chipActive]}
                      onPress={() => setClassYear(cy)}
                    >
                      <GraduationCap size={13} color={classYear === cy ? '#ffffff' : '#64748b'} style={{ marginRight: 4 }} />
                      <Text style={[styles.chipText, classYear === cy && styles.chipTextActive]}>{cy}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>State *</Text>
                <View style={styles.stateSelectRow}>
                  <TouchableOpacity
                    style={[styles.stateBtn, statePref === 'AP' && styles.stateBtnActive]}
                    onPress={() => setStatePref('AP')}
                  >
                    <Text style={[styles.stateText, statePref === 'AP' && styles.stateTextActive]}>Andhra Pradesh (AP)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.stateBtn, statePref === 'TS' && styles.stateBtnActive]}
                    onPress={() => setStatePref('TS')}
                  >
                    <Text style={[styles.stateText, statePref === 'TS' && styles.stateTextActive]}>Telangana (TS)</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>District *</Text>
                <View style={styles.inputWrapper}>
                  <MapPin size={18} color="#94a3b8" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Hyderabad, Vijayawada, Warangal..."
                    value={district}
                    onChangeText={setDistrict}
                  />
                </View>
              </View>
            </>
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
                {isSignUp ? 'Create Student Account' : 'Login as Student'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.switchMode} onPress={() => { setIsSignUp(!isSignUp); setErrorMsg(''); }}>
          <Text style={styles.switchText}>
            {isSignUp ? 'Already have a student account? ' : 'New to CetBuddy? '}
            <Text style={styles.switchHighlight}>{isSignUp ? 'Login' : 'Create Account'}</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <ForgotPasswordModal
        visible={showForgot}
        defaultEmail={email.includes('@') ? email : ''}
        onClose={() => setShowForgot(false)}
      />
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
  toggleBtnActive: { backgroundColor: '#0284c7' },
  toggleText: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  toggleTextActive: { color: '#ffffff' },
  errorBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 12, padding: 12, marginBottom: 14 },
  errorText: { fontSize: 12, fontWeight: '700', color: '#dc2626' },
  form: { gap: 13 },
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
    height: 48,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 14, color: '#0f172a' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  chipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#ffffff' },
  stateSelectRow: { flexDirection: 'row', gap: 10 },
  stateBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  stateBtnActive: { borderColor: '#0284c7', backgroundColor: '#e0f2fe' },
  stateText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  stateTextActive: { color: '#0284c7' },
  forgotBtn: { alignSelf: 'flex-end' },
  forgotText: { fontSize: 12, fontWeight: '700', color: '#0284c7' },
  submitBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  submitText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  switchMode: { marginTop: 18, alignItems: 'center' },
  switchText: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  switchHighlight: { color: '#0284c7', fontWeight: '700' },
});
