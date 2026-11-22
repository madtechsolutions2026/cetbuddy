import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, SafeAreaView } from 'react-native';
import { BookOpen, GraduationCap, Building2, ChevronRight, ArrowLeft } from 'lucide-react-native';
import { UserRole } from '../../types';

interface Props {
  intent: 'login' | 'signup';
  onBack: () => void;
  onSelectRole: (role: UserRole) => void;
}

export const RoleSelectScreen: React.FC<Props> = ({ intent, onBack, onSelectRole }) => {
  const isSignup = intent === 'signup';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={20} color="#0f172a" />
        </TouchableOpacity>

        <View style={styles.header}>
          <Image
            source={require('../../../assets/images/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.title}>{isSignup ? 'Create CetBuddy Account' : 'Sign In to CetBuddy'}</Text>
          <Text style={styles.subtitle}>
            {isSignup ? 'Choose whether you are joining as a Student or Tutor' : 'Select your account portal'}
          </Text>
        </View>

        <View style={styles.cardsContainer}>
          <TouchableOpacity
            style={styles.roleCard}
            onPress={() => onSelectRole('STUDENT')}
            activeOpacity={0.85}
          >
            <View style={[styles.iconWrapper, { backgroundColor: '#e0f2fe' }]}>
              <BookOpen size={28} color="#0284c7" />
            </View>
            <View style={styles.cardText}>
              <Text style={styles.cardTitle}>Student</Text>
              <Text style={styles.cardDescription}>
                {isSignup
                  ? 'Register for EAPCET 2027 tests, PYQs, analytics & tutor demos'
                  : 'Access tests, previous papers, analytics & Find a Tutor'}
              </Text>
            </View>
            <ChevronRight size={22} color="#94a3b8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.roleCard}
            onPress={() => onSelectRole('TUTOR')}
            activeOpacity={0.85}
          >
            <View style={[styles.iconWrapper, { backgroundColor: '#f3e8ff' }]}>
              <GraduationCap size={28} color="#9333ea" />
            </View>
            <View style={styles.cardText}>
              <Text style={styles.cardTitle}>Tutor Portal</Text>
              <Text style={styles.cardDescription}>
                {isSignup
                  ? 'Apply as a verified EAPCET tutor & manage demo slots'
                  : 'Tutor login: manage profile, availability & demo bookings'}
              </Text>
            </View>
            <ChevronRight size={22} color="#94a3b8" />
          </TouchableOpacity>

          {!isSignup && (
            <TouchableOpacity
              style={styles.roleCard}
              onPress={() => onSelectRole('TEACHER')}
              activeOpacity={0.85}
            >
              <View style={[styles.iconWrapper, { backgroundColor: '#ecfdf5' }]}>
                <Building2 size={28} color="#059669" />
              </View>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>Institute Teacher</Text>
                <Text style={styles.cardDescription}>
                  Create &amp; proctor institute exams and view student leaderboards
                </Text>
              </View>
              <ChevronRight size={22} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.note}>
          Strict role-based isolation keeps Student, Tutor, and Institute portals completely separate.
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 16, justifyContent: 'center' },
  backBtn: {
    position: 'absolute',
    top: 16,
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { alignItems: 'center', marginBottom: 28 },
  logo: { width: 76, height: 76, marginBottom: 14 },
  title: { fontSize: 23, fontWeight: '900', color: '#0f172a', textAlign: 'center' },
  subtitle: { fontSize: 13, color: '#64748b', fontWeight: '500', marginTop: 4, textAlign: 'center' },
  cardsContainer: { gap: 14, marginBottom: 24 },
  roleCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconWrapper: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a', marginBottom: 3 },
  cardDescription: { fontSize: 12, color: '#64748b', fontWeight: '500', lineHeight: 17 },
  note: { fontSize: 11, color: '#94a3b8', textAlign: 'center', lineHeight: 16 },
});
