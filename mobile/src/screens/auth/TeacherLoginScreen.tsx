import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator
} from 'react-native';
import {
  ArrowLeft,
  Mail,
  Lock,
  Building2,
  User,
  Phone,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  AlertCircle
} from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { API } from '../../services/api';
import { ForgotPasswordModal } from './ForgotPasswordModal';

interface Props {
  onBack: () => void;
}

export const TeacherLoginScreen: React.FC<Props> = ({ onBack }) => {
  const { login } = useAuth();
  const [activeTab, setActiveTab] = useState<'LOGIN' | 'REGISTER'>('LOGIN');

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Registration form state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regInstitute, setRegInstitute] = useState('');
  const [regQualification, setRegQualification] = useState('');
  const [regSubjects, setRegSubjects] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [showForgot, setShowForgot] = useState(false);

  const handleLogin = async () => {
    setErrorMsg('');
    setSuccessBanner(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter your teacher email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await API.teacherLogin({ email: cleanEmail, password });
      if (res.success && res.token) {
        await login(res.token, res.user);
      } else {
        setErrorMsg(res.message || 'Teacher login failed.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to log in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    setErrorMsg('');
    setSuccessBanner(null);

    if (!regFullName.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    if (!regEmail.trim()) {
      setErrorMsg('Email address is required.');
      return;
    }
    if (!regPhone.trim()) {
      setErrorMsg('Phone number is required.');
      return;
    }
    if (!regInstitute.trim()) {
      setErrorMsg('Institute / college name is required.');
      return;
    }
    if (!regQualification.trim()) {
      setErrorMsg('Educational qualification is required.');
      return;
    }
    if (!regSubjects.trim()) {
      setErrorMsg('Subjects taught are required (e.g., Mathematics, Physics).');
      return;
    }
    if (!regPassword || regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await API.teacherRegister({
        full_name: regFullName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        institute_name: regInstitute.trim(),
        qualification: regQualification.trim(),
        subjects_taught: regSubjects.trim(),
        password: regPassword,
        confirm_password: regConfirmPassword
      });

      if (res.success) {
        setSuccessBanner(
          'Registration submitted successfully! Your account is pending admin approval. Once approved, you can sign in using your registered credentials.'
        );
        setEmail(regEmail.trim());
        setPassword('');
        setActiveTab('LOGIN');
        // Clear registration form
        setRegFullName('');
        setRegEmail('');
        setRegPhone('');
        setRegInstitute('');
        setRegQualification('');
        setRegSubjects('');
        setRegPassword('');
        setRegConfirmPassword('');
      } else {
        setErrorMsg(res.message || 'Teacher registration failed.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please check your details.');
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

        <View style={styles.badge}>
          <Building2 size={16} color="#059669" style={{ marginRight: 6 }} />
          <Text style={styles.badgeText}>Institute Faculty Portal</Text>
        </View>

        <Text style={styles.title}>
          {activeTab === 'LOGIN' ? 'Teacher Login' : 'Teacher Registration'}
        </Text>
        <Text style={styles.subtitle}>
          {activeTab === 'LOGIN'
            ? 'Sign in to your approved teacher account to host proctored exams & review submissions.'
            : 'Register your faculty account. Applications are reviewed and approved by the Administrator.'}
        </Text>

        {/* Tab Switcher: Teacher Login vs New Teacher Registration */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'LOGIN' && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab('LOGIN');
              setErrorMsg('');
            }}
          >
            <Text style={[styles.tabBtnText, activeTab === 'LOGIN' && styles.tabBtnTextActive]}>
              Teacher Login
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'REGISTER' && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab('REGISTER');
              setErrorMsg('');
            }}
          >
            <Text style={[styles.tabBtnText, activeTab === 'REGISTER' && styles.tabBtnTextActive]}>
              New Registration
            </Text>
          </TouchableOpacity>
        </View>

        {successBanner ? (
          <View style={styles.successBox}>
            <CheckCircle2 size={18} color="#059669" style={{ marginTop: 2 }} />
            <Text style={styles.successText}>{successBanner}</Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <AlertCircle size={18} color="#dc2626" style={{ marginTop: 2 }} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {activeTab === 'LOGIN' ? (
          /* ================= TEACHER LOGIN FORM ================= */
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Faculty Email</Text>
              <View style={styles.inputWrapper}>
                <Mail size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="teacher@institute.edu"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={(txt) => {
                    setEmail(txt);
                    setErrorMsg('');
                  }}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrapper}>
                <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  value={password}
                  onChangeText={(txt) => {
                    setPassword(txt);
                    setErrorMsg('');
                  }}
                />
              </View>
            </View>

            <TouchableOpacity style={styles.forgotBtn} onPress={() => setShowForgot(true)}>
              <Text style={styles.forgotText}>Forgot / Set Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.submitBtn} onPress={handleLogin} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.submitText}>Sign In as Teacher</Text>
              )}
            </TouchableOpacity>

            <View style={styles.toggleRow}>
              <Text style={styles.togglePrompt}>Don't have a teacher account? </Text>
              <TouchableOpacity onPress={() => setActiveTab('REGISTER')}>
                <Text style={styles.toggleLink}>Register here</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* ================= TEACHER REGISTRATION FORM ================= */
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name *</Text>
              <View style={styles.inputWrapper}>
                <User size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Dr. K. Ramanathan"
                  placeholderTextColor="#94a3b8"
                  value={regFullName}
                  onChangeText={setRegFullName}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Faculty Email Address *</Text>
              <View style={styles.inputWrapper}>
                <Mail size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="ramanathan@institute.edu"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={regEmail}
                  onChangeText={setRegEmail}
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
                  placeholderTextColor="#94a3b8"
                  keyboardType="phone-pad"
                  maxLength={15}
                  value={regPhone}
                  onChangeText={setRegPhone}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Institute / Junior College Name *</Text>
              <View style={styles.inputWrapper}>
                <Building2 size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Sri Chaitanya Junior College, Vijayawada"
                  placeholderTextColor="#94a3b8"
                  value={regInstitute}
                  onChangeText={setRegInstitute}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Qualification *</Text>
              <View style={styles.inputWrapper}>
                <GraduationCap size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. M.Sc (Physics), Ph.D, B.Tech"
                  placeholderTextColor="#94a3b8"
                  value={regQualification}
                  onChangeText={setRegQualification}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Subjects Taught *</Text>
              <View style={styles.inputWrapper}>
                <BookOpen size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Mathematics, Physics, Chemistry"
                  placeholderTextColor="#94a3b8"
                  value={regSubjects}
                  onChangeText={setRegSubjects}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password (min 6 characters) *</Text>
              <View style={styles.inputWrapper}>
                <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Create secure password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  value={regPassword}
                  onChangeText={setRegPassword}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Confirm Password *</Text>
              <View style={styles.inputWrapper}>
                <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  value={regConfirmPassword}
                  onChangeText={setRegConfirmPassword}
                />
              </View>
            </View>

            <View style={styles.infoNotice}>
              <Text style={styles.infoNoticeText}>
                ℹ️ Teachers create their own accounts. No payment is required. Once submitted, your registration will be reviewed and approved by the Administrator.
              </Text>
            </View>

            <TouchableOpacity style={styles.submitBtn} onPress={handleRegister} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.submitText}>Submit Teacher Registration</Text>
              )}
            </TouchableOpacity>

            <View style={styles.toggleRow}>
              <Text style={styles.togglePrompt}>Already registered? </Text>
              <TouchableOpacity onPress={() => setActiveTab('LOGIN')}>
                <Text style={styles.toggleLink}>Sign In here</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      <ForgotPasswordModal
        visible={showForgot}
        defaultEmail={email}
        onClose={() => setShowForgot(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  scroll: { paddingHorizontal: 24, paddingVertical: 16, paddingBottom: 60 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginBottom: 8
  },
  badgeText: { fontSize: 12, fontWeight: '800', color: '#059669' },
  title: { fontSize: 26, fontWeight: '900', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b', lineHeight: 19, marginTop: 4, marginBottom: 18 },

  // Tabs
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10
  },
  tabBtnActive: {
    backgroundColor: '#059669',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569'
  },
  tabBtnTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },

  successBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14
  },
  successText: { fontSize: 12, fontWeight: '700', color: '#065f46', flex: 1, lineHeight: 18 },

  errorBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14
  },
  errorText: { fontSize: 12, fontWeight: '700', color: '#dc2626', flex: 1, lineHeight: 18 },

  form: { gap: 14 },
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
    height: 48
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 14, color: '#0f172a' },
  forgotBtn: { alignSelf: 'flex-end', marginTop: 2 },
  forgotText: { fontSize: 12, fontWeight: '700', color: '#059669' },
  submitBtn: {
    backgroundColor: '#059669',
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6
  },
  submitText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },

  infoNotice: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 10
  },
  infoNoticeText: { fontSize: 11, color: '#166534', lineHeight: 16 },

  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    paddingBottom: 20
  },
  togglePrompt: { fontSize: 13, color: '#64748b' },
  toggleLink: { fontSize: 13, fontWeight: '800', color: '#059669' }
});
