import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert
} from 'react-native';
import {
  Building2,
  ShieldCheck,
  Search,
  Clock,
  ArrowRight,
  AlertCircle,
  Lock,
  CheckCircle2,
  FileCheck2,
  ShieldAlert
} from 'lucide-react-native';
import { API } from '../../services/api';
import { InstituteExam } from '../../types';

interface Props {
  onJoinExam: (code: string) => void;
}

export const InstituteScreen: React.FC<Props> = ({ onJoinExam }) => {
  const [joinCode, setJoinCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [previewExam, setPreviewExam] = useState<InstituteExam | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const handleLookupCode = async () => {
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) {
      Alert.alert('Enter Code', 'Please enter the 6-character examination join code shared by your teacher.');
      return;
    }
    setLookingUp(true);
    setLookupError(null);
    setPreviewExam(null);
    try {
      const res = await API.lookupExamCode(cleaned);
      if (res.success && res.exam) {
        setPreviewExam(res.exam);
      } else {
        setLookupError(res.message || 'Examination code not found or not active.');
      }
    } catch (err: any) {
      setLookupError(err?.message || 'Invalid examination code.');
    } finally {
      setLookingUp(false);
    }
  };

  const startExamByCode = (code: string) => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;
    onJoinExam(normalized);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Institute Exams</Text>
        <Text style={styles.headerSub}>Proctored junior college & coaching assessments</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Dedicated Join Code Card */}
        <View style={styles.joinCard}>
          <View style={styles.joinHeader}>
            <View style={styles.iconCircle}>
              <ShieldCheck size={24} color="#0284c7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.joinTitle}>Enter Exam Join Code</Text>
              <Text style={styles.joinSub}>
                Access is private to your junior college. Enter the unique 6-character code given by your teacher.
              </Text>
            </View>
          </View>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.codeInput}
              placeholder="e.g. SRI202"
              placeholderTextColor="#94a3b8"
              autoCapitalize="characters"
              maxLength={10}
              value={joinCode}
              onChangeText={(txt) => {
                setJoinCode(txt.toUpperCase());
                setLookupError(null);
              }}
            />
            <TouchableOpacity
              style={styles.findBtn}
              onPress={handleLookupCode}
              disabled={lookingUp}
              activeOpacity={0.85}
            >
              {lookingUp ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Search size={16} color="#ffffff" />
                  <Text style={styles.findBtnText}>Verify Code</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {lookupError ? (
            <View style={styles.errorBox}>
              <AlertCircle size={16} color="#dc2626" />
              <Text style={styles.errorText}>{lookupError}</Text>
            </View>
          ) : null}

          {/* Verified Exam Details Card */}
          {previewExam ? (
            <View style={styles.previewCard}>
              <View style={styles.previewBadgeRow}>
                <View style={styles.instBadge}>
                  <Building2 size={13} color="#0284c7" style={{ marginRight: 4 }} />
                  <Text style={styles.previewInst}>
                    {previewExam.institute_name || 'Partner Junior College'}
                  </Text>
                </View>
                <View style={styles.livePill}>
                  <Text style={styles.livePillText}>LIVE ASSESSMENT</Text>
                </View>
              </View>

              <Text style={styles.previewTitle}>{previewExam.title}</Text>
              <Text style={styles.previewSubject}>
                Subject: {previewExam.subject || 'Full Mock MPC'}
              </Text>

              <View style={styles.previewMetaRow}>
                <View style={styles.metaChip}>
                  <Clock size={13} color="#475569" />
                  <Text style={styles.previewMeta}>{previewExam.duration_minutes || 60} mins</Text>
                </View>
                <View style={styles.metaChip}>
                  <FileCheck2 size={13} color="#475569" />
                  <Text style={styles.previewMeta}>
                    {previewExam.total_questions || 30} Questions
                  </Text>
                </View>
                <View style={[styles.metaChip, { backgroundColor: '#fee2e2' }]}>
                  <ShieldAlert size={13} color="#dc2626" />
                  <Text style={[styles.previewMeta, { color: '#b91c1c', fontWeight: '800' }]}>
                    3-Strike Proctoring
                  </Text>
                </View>
              </View>

              <View style={styles.proctorNotice}>
                <Text style={styles.proctorNoticeText}>
                  ⚠️ <Text style={styles.proctorNoticeBold}>Proctoring Rules:</Text> Do not exit or switch apps during this exam. Strike 1 logs a warning, Strike 2 issues final alert, and Strike 3 <Text style={styles.proctorNoticeBold}>automatically submits</Text> your exam to your teacher.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.launchBtn}
                onPress={() => startExamByCode(previewExam.join_code)}
                activeOpacity={0.9}
              >
                <Text style={styles.launchBtnText}>Enter Proctored Exam</Text>
                <ArrowRight size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* Informational Guidance: How Institute Exams Work */}
        <View style={styles.guideCard}>
          <Text style={styles.guideHeading}>How Institute Exams Work</Text>

          <View style={styles.guideItem}>
            <View style={[styles.guideBullet, { backgroundColor: '#e0f2fe' }]}>
              <Lock size={16} color="#0284c7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.guideItemTitle}>Private & Confidential</Text>
              <Text style={styles.guideItemDesc}>
                Institutions and faculty create assessments exclusively for enrolled students. You will only see and access exams for which your teacher provided a Join Code.
              </Text>
            </View>
          </View>

          <View style={styles.guideItem}>
            <View style={[styles.guideBullet, { backgroundColor: '#fef3c7' }]}>
              <ShieldAlert size={16} color="#d97706" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.guideItemTitle}>3-Strike Anti-Cheating Engine</Text>
              <Text style={styles.guideItemDesc}>
                All tab switches and background events are logged in real-time with timestamps. Exactly 3 violations will auto-submit your test.
              </Text>
            </View>
          </View>

          <View style={styles.guideItem}>
            <View style={[styles.guideBullet, { backgroundColor: '#d1fae5' }]}>
              <CheckCircle2 size={16} color="#059669" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.guideItemTitle}>Server-Synced Autosave & Timer</Text>
              <Text style={styles.guideItemDesc}>
                Your responses are saved continuously to CetBuddy cloud. If your internet connection drops, you can resume seamlessly with the correct remaining time.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a'
  },
  headerSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500'
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 90
  },
  joinCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2
  },
  joinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center'
  },
  joinTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a'
  },
  joinSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 16
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10
  },
  codeInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    color: '#0f172a'
  },
  findBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center'
  },
  findBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800'
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 10,
    borderRadius: 10,
    marginTop: 6
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
    flex: 1
  },
  previewCard: {
    marginTop: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#bae6fd'
  },
  previewBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  instBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  previewInst: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284c7'
  },
  livePill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  livePillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#15803d'
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4
  },
  previewSubject: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    marginBottom: 10
  },
  previewMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  previewMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155'
  },
  proctorNotice: {
    backgroundColor: '#fffbeb',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#fef3c7',
    marginBottom: 14
  },
  proctorNoticeText: {
    fontSize: 11,
    color: '#92400e',
    lineHeight: 16
  },
  proctorNoticeBold: {
    fontWeight: 'bold',
    color: '#78350f'
  },
  launchBtn: {
    backgroundColor: '#059669',
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2
  },
  launchBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800'
  },
  guideCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#e2e8f0'
  },
  guideHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 14
  },
  guideItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14
  },
  guideBullet: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2
  },
  guideItemTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2
  },
  guideItemDesc: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 16
  }
});
