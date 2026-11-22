import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { CheckCircle2, LogIn, UserPlus } from 'lucide-react-native';

interface SplashProps {
  onLogin: () => void;
  onCreateAccount: () => void;
}

export const SplashScreen: React.FC<SplashProps> = ({ onLogin, onCreateAccount }) => {
  const highlights = [
    'Previous Papers & Official Answer Keys (AP & TS)',
    'Formula Bank & Study Materials (Maths • Physics • Chemistry)',
    'Mock Tests • Daily Tests • Practice Tests • Quizzes',
    'Institute Proctored Examinations',
    'Find Verified Tutors & Book Demo Classes',
    'Automatic Subject-Wise Performance & Accuracy Analysis',
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.logoSection}>
          <Image
            source={require('../../../assets/images/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.welcomeLabel}>Welcome to</Text>
          <Text style={styles.title}>
            Cet<Text style={styles.titleAccent}>Buddy</Text>
          </Text>
          <Text style={styles.tagline}>Your AP &amp; TS EAPCET 2027 Preparation Partner</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>MPC • Engineering Ecosystem</Text>
          </View>
        </View>

        <View style={styles.featureBox}>
          {highlights.map((item, index) => (
            <View
              key={index}
              style={[styles.featureItem, index === highlights.length - 1 && { borderBottomWidth: 0 }]}
            >
              <CheckCircle2 size={18} color="#10b981" style={styles.checkIcon} />
              <Text style={styles.featureText}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actionsCol}>
          <TouchableOpacity style={styles.primaryBtn} onPress={onLogin} activeOpacity={0.85}>
            <LogIn size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryBtnText}>Login</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={onCreateAccount} activeOpacity={0.85}>
            <UserPlus size={18} color="#0284c7" style={{ marginRight: 8 }} />
            <Text style={styles.secondaryBtnText}>Create Account</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>Separate secure portals for Students, Tutors &amp; Institute Faculty</Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scroll: { paddingHorizontal: 24, paddingVertical: 32, alignItems: 'center' },
  logoSection: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 100, height: 100, marginBottom: 12 },
  welcomeLabel: { fontSize: 15, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 1 },
  title: { fontSize: 34, fontWeight: '900', color: '#0f172a', letterSpacing: -0.5, marginTop: 2 },
  titleAccent: { color: '#0284c7' },
  tagline: { fontSize: 13, color: '#64748b', fontWeight: '600', marginTop: 4, textAlign: 'center' },
  badge: {
    marginTop: 10,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  badgeText: { fontSize: 12, fontWeight: '800', color: '#0369a1' },
  featureBox: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 24,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  checkIcon: { marginRight: 10 },
  featureText: { fontSize: 13, fontWeight: '600', color: '#334155', flex: 1 },
  actionsCol: { width: '100%', gap: 12 },
  primaryBtn: {
    width: '100%',
    backgroundColor: '#0284c7',
    paddingVertical: 15,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  secondaryBtn: {
    width: '100%',
    backgroundColor: '#ffffff',
    paddingVertical: 15,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#0284c7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: '#0284c7', fontSize: 16, fontWeight: '800' },
  footerText: { marginTop: 18, fontSize: 11, color: '#94a3b8', fontWeight: '500', textAlign: 'center' },
});
