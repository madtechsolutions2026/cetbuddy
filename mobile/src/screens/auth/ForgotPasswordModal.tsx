import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Mail, KeyRound, Lock } from 'lucide-react-native';
import { API } from '../../services/api';

interface Props {
  visible: boolean;
  defaultEmail?: string;
  onClose: () => void;
}

export const ForgotPasswordModal: React.FC<Props> = ({ visible, defaultEmail = '', onClose }) => {
  const [step, setStep] = useState<'REQUEST' | 'RESET'>('REQUEST');
  const [email, setEmail] = useState(defaultEmail);
  const [code, setCode] = useState('');
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async () => {
    if (!email.trim()) {
      Alert.alert('Email Required', 'Please enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await API.forgotPassword({ email: email.trim() });
      setDevPreviewCode(res.verification_code || null);
      setStep('RESET');
      Alert.alert('Verification Code Sent', res.message);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not initiate password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!code.trim()) {
      Alert.alert('Required', 'Please enter the 6-digit verification code.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Invalid Password', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'Password and confirm password must match.');
      return;
    }
    setLoading(true);
    try {
      const res = await API.resetPassword({
        email: email.trim(),
        reset_code: code.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword
      });
      Alert.alert('Password Updated', res.message);
      setStep('REQUEST');
      setCode('');
      setNewPassword('');
      setConfirmPassword('');
      setDevPreviewCode(null);
      onClose();
    } catch (err: any) {
      Alert.alert('Reset Failed', err.message || 'Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Reset Password</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>

          {step === 'REQUEST' ? (
            <View style={styles.body}>
              <Text style={styles.desc}>Enter your registered email to receive a 6-digit verification code.</Text>
              <View style={styles.inputRow}>
                <Mail size={16} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.input}
                  placeholder="Registered email address"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <TouchableOpacity style={styles.btn} onPress={handleRequestCode} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Send Verification Code</Text>}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.body}>
              {devPreviewCode && (
                <View style={styles.previewBox}>
                  <Text style={styles.previewText}>Verification Code (Dev Preview): {devPreviewCode}</Text>
                </View>
              )}

              <View style={styles.inputRow}>
                <KeyRound size={16} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.input}
                  placeholder="6-digit code"
                  keyboardType="number-pad"
                  value={code}
                  onChangeText={setCode}
                />
              </View>

              <View style={styles.inputRow}>
                <Lock size={16} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.input}
                  placeholder="New password (min 6 chars)"
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                />
              </View>

              <View style={styles.inputRow}>
                <Lock size={16} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm new password"
                  secureTextEntry
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
              </View>

              <TouchableOpacity style={styles.btn} onPress={handleReset} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Update Password</Text>}
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setStep('REQUEST')} style={{ alignItems: 'center', marginTop: 4 }}>
                <Text style={styles.backLink}>Request a new code</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  closeBtn: { fontSize: 18, fontWeight: '700', color: '#64748b', padding: 4 },
  body: { gap: 12 },
  desc: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  input: { flex: 1, fontSize: 14, color: '#0f172a' },
  btn: { backgroundColor: '#0284c7', borderRadius: 12, height: 46, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  previewBox: { backgroundColor: '#f0f9ff', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#bae6fd' },
  previewText: { fontSize: 12, fontWeight: '700', color: '#0369a1', textAlign: 'center' },
  backLink: { fontSize: 12, fontWeight: '700', color: '#0284c7' }
});
