import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  Switch
} from 'react-native';
import {
  User as UserIcon,
  Edit3,
  Award,
  TrendingUp,
  Bookmark,
  XCircle,
  MinusCircle,
  CreditCard,
  LogOut,
  BarChart3,
  Clock,
  Target,
  PlayCircle,
  ChevronRight,
  X,
  Bell
} from 'lucide-react-native';
import { API } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { AnalyticsScreen } from './AnalyticsScreen';
import { SubscriptionModal } from '../../components/common/SubscriptionModal';

interface Props {
  onStartChapterTest: (chapterId: number | string) => void;
  onOpenAnalytics?: () => void;
  onViewScorecard?: (attemptId: number | string) => void;
}

export const ProfileScreen: React.FC<Props> = ({
  onStartChapterTest,
  onOpenAnalytics,
  onViewScorecard
}) => {
  const { user, logout, refreshUser } = useAuth();
  const [analytics, setAnalytics] = useState<any>(null);
  const [profileDetails, setProfileDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAnalyticsScreen, setShowAnalyticsScreen] = useState(false);

  // Edit Profile Modal
  const [editModal, setEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editClassYear, setEditClassYear] = useState('');
  const [editState, setEditState] = useState('');
  const [editDistrict, setEditDistrict] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Revision Modal (Saved / Wrong / Unattempted)
  const [revisionModal, setRevisionModal] = useState<{
    visible: boolean;
    title: string;
    questions: any[];
    formulas: any[];
    loading: boolean;
  }>({ visible: false, title: '', questions: [], formulas: [], loading: false });

  // Subscriptions Modal
  const [subModal, setSubModal] = useState(false);
  const [plans, setPlans] = useState<any[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [purchasingPlanId, setPurchasingPlanId] = useState<string | null>(null);

  // Notification Preferences Modal
  const [notifModal, setNotifModal] = useState(false);
  const [dailyPracticeNotif, setDailyPracticeNotif] = useState(true);
  const [streakNotif, setStreakNotif] = useState(true);
  const [announcementsNotif, setAnnouncementsNotif] = useState(true);
  const [prefTime, setPrefTime] = useState('18:00');
  const [savingNotif, setSavingNotif] = useState(false);
  const [loadingNotif, setLoadingNotif] = useState(false);

  const openNotificationPreferences = async () => {
    setNotifModal(true);
    setLoadingNotif(true);
    try {
      const res = await API.getNotificationPreferences();
      if (res.success && res.preferences) {
        setDailyPracticeNotif(Boolean(res.preferences.daily_practice_reminder !== 0));
        setStreakNotif(Boolean(res.preferences.streak_reminder !== 0));
        setAnnouncementsNotif(Boolean(res.preferences.announcements !== 0));
        setPrefTime(res.preferences.preferred_time || '18:00');
      }
    } catch {
      // defaults stay intact
    } finally {
      setLoadingNotif(false);
    }
  };

  const saveNotificationPreferences = async () => {
    setSavingNotif(true);
    try {
      const res = await API.updateNotificationPreferences({
        daily_practice_reminder: dailyPracticeNotif,
        streak_reminder: streakNotif,
        announcements: announcementsNotif,
        preferred_time: prefTime
      });
      if (res.success) {
        Alert.alert('Saved', 'Your notification preferences have been saved.');
        setNotifModal(false);
      } else {
        Alert.alert('Notice', res.message || 'Preferences updated.');
        setNotifModal(false);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed connecting to server.');
    } finally {
      setSavingNotif(false);
    }
  };

  // Logout Confirm Modal
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [profRes, anaRes] = await Promise.all([API.getStudentProfile(), API.getAnalytics()]);
      if (profRes.success && profRes.user) {
        setProfileDetails(profRes.user);
        setEditName(profRes.user.full_name || profRes.user.name || '');
        setEditPhone(profRes.user.phone || '');
        setEditClassYear(profRes.user.class_year || '');
        setEditState(profRes.user.state || '');
        setEditDistrict(profRes.user.district || '');
      }
      if (anaRes.success && anaRes.analytics) {
        setAnalytics(anaRes.analytics);
      }
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Required', 'Full name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await API.updateProfile({
        full_name: editName.trim(),
        phone: editPhone.trim(),
        class_year: editClassYear.trim(),
        state: editState.trim(),
        district: editDistrict.trim()
      });
      if (res.success) {
        setEditModal(false);
        await refreshUser();
        await loadData(true);
      }
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const openRevisionBank = async (type: 'saved' | 'wrong' | 'unattempted') => {
    const title =
      type === 'saved'
        ? 'Saved Questions & Formulas'
        : type === 'wrong'
        ? 'Wrong Questions Revision'
        : 'Unattempted Questions';

    setRevisionModal({ visible: true, title, questions: [], formulas: [], loading: true });
    try {
      const res =
        type === 'saved'
          ? await API.getSavedQuestions()
          : type === 'wrong'
          ? await API.getWrongQuestions()
          : await API.getUnattemptedQuestions();

      if (res.success) {
        setRevisionModal({
          visible: true,
          title,
          questions: res.questions || [],
          formulas: res.formulas || [],
          loading: false
        });
      }
    } catch {
      setRevisionModal((prev) => ({ ...prev, loading: false }));
    }
  };

  const openSubscriptions = async () => {
    setSubModal(true);
    try {
      const [plRes, histRes] = await Promise.all([API.getPlans(), API.getPaymentHistory()]);
      if (plRes.success) setPlans(plRes.plans || []);
      if (histRes.success) setPaymentHistory(histRes.payments || histRes.history || []);
    } catch {
      // Ignore transient error
    }
  };

  const handlePurchasePlan = async (planId: string) => {
    setPurchasingPlanId(planId);
    try {
      const ord = await API.createPaymentOrder(planId);
      if (ord.success) {
        const ver = await API.verifyPayment({
          order_id: ord.order_id || ord.order?.id,
          payment_id: `pay_demo_${Date.now()}`,
          plan_id: planId
        });
        if (ver.success) {
          Alert.alert('Subscription Activated', ver.message || 'Your plan is now active.');
          loadData(true);
          openSubscriptions();
        }
      }
    } catch (err: any) {
      Alert.alert('Payment Error', err?.message || 'Unable to process payment right now.');
    } finally {
      setPurchasingPlanId(null);
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setLogoutModalVisible(false);
    }
  };

  const getBadgeColors = (cls?: string) => {
    if (cls === 'Strong') return { bg: '#d1fae5', text: '#059669', bar: '#10b981' };
    if (cls === 'Good') return { bg: '#e0f2fe', text: '#0284c7', bar: '#0284c7' };
    if (cls === 'Needs Improvement') return { bg: '#fef3c7', text: '#b45309', bar: '#f59e0b' };
    if (cls === 'Weak') return { bg: '#fee2e2', text: '#dc2626', bar: '#ef4444' };
    return { bg: '#f1f5f9', text: '#64748b', bar: '#94a3b8' };
  };

  const formatTime = (secs?: number) => {
    const s = Math.max(0, Number(secs || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${rem}s`;
    return `${rem}s`;
  };

  const activeSub = profileDetails?.active_subscription;
  const subjectPerf = analytics?.subject_performance || [];
  const strongestSubj = analytics?.strongest_subject || null;
  const weakestSubj = analytics?.weakest_subject || null;
  const areasToImprove = analytics?.areas_requiring_improvement || [];
  const chapterAcc = analytics?.chapter_accuracy || [];
  const recChapters = analytics?.recommended_chapters || [];
  const perfHistory = analytics?.performance_history || [];
  const progressOverTime = analytics?.progress_over_time || [];

  if (showAnalyticsScreen) {
    return (
      <AnalyticsScreen
        onBack={() => setShowAnalyticsScreen(false)}
        onStartChapterPractice={onStartChapterTest}
        onViewScorecard={onViewScorecard}
      />
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData(true);
            }}
            colors={['#0284c7']}
          />
        }
      >
        {/* Student Profile Header Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <UserIcon size={28} color="#0284c7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>
              {profileDetails?.full_name || user?.full_name || 'Student'}
            </Text>
            <Text style={styles.profileEmail}>{profileDetails?.email || user?.email}</Text>
            <Text style={styles.profileMeta}>
              {profileDetails?.class_year || user?.class_year || 'Intermediate MPC'}
              {profileDetails?.district || profileDetails?.state
                ? ` • ${[profileDetails?.district, profileDetails?.state].filter(Boolean).join(', ')}`
                : ''}
            </Text>
          </View>
          <TouchableOpacity style={styles.editBtn} onPress={() => setEditModal(true)}>
            <Edit3 size={17} color="#0284c7" />
          </TouchableOpacity>
        </View>

        {activeSub && (
          <View style={styles.subActiveBanner}>
            <Award size={17} color="#059669" />
            <Text style={styles.subActiveText}>
              Active Plan: {activeSub.name} (Expires {String(activeSub.expires_at).slice(0, 10)})
            </Text>
          </View>
        )}

        {/* Prominent My Analytics Entry Card */}
        <TouchableOpacity
          style={styles.analyticsEntryCard}
          onPress={() => {
            if (onOpenAnalytics) {
              onOpenAnalytics();
            } else {
              setShowAnalyticsScreen(true);
            }
          }}
          activeOpacity={0.85}
        >
          <View style={styles.analyticsCardHeader}>
            <View style={styles.analyticsIconWrap}>
              <BarChart3 size={24} color="#7c3aed" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.analyticsCardTitle}>My Analytics</Text>
              <Text style={styles.analyticsCardSub}>
                View your complete EAPCET preparation progress and subject-wise performance
              </Text>
            </View>
            <ChevronRight size={20} color="#7c3aed" />
          </View>

          <View style={styles.analyticsPillsRow}>
            <View style={styles.analyticsPill}>
              <Target size={13} color="#059669" />
              <Text style={styles.analyticsPillText}>
                {analytics?.overall_accuracy || '0%'} Accuracy
              </Text>
            </View>
            <View style={styles.analyticsPill}>
              <Award size={13} color="#0284c7" />
              <Text style={styles.analyticsPillText}>
                {analytics?.total_tests_attempted || 0} Tests Taken
              </Text>
            </View>
            <View style={styles.analyticsPill}>
              <Clock size={13} color="#d97706" />
              <Text style={styles.analyticsPillText}>
                {formatTime(analytics?.total_time_spent_seconds)}
              </Text>
            </View>
          </View>

          <View style={styles.openAnalyticsBtn}>
            <Text style={styles.openAnalyticsBtnText}>Open Full Analytics Dashboard</Text>
            <ChevronRight size={15} color="#7c3aed" />
          </View>
        </TouchableOpacity>

        {/* Revision Tools */}
        <View style={styles.sectionHeaderRow}>
          <Target size={18} color="#0284c7" />
          <Text style={styles.sectionTitle}>Revision Banks & Account</Text>
        </View>

        <View style={styles.menuList}>
          <TouchableOpacity style={styles.menuItem} onPress={() => openRevisionBank('saved')}>
            <Bookmark size={18} color="#0284c7" />
            <Text style={styles.menuItemText}>Saved Questions & Formulas</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => openRevisionBank('wrong')}>
            <XCircle size={18} color="#dc2626" />
            <Text style={styles.menuItemText}>Wrong Questions Review</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => openRevisionBank('unattempted')}>
            <MinusCircle size={18} color="#d97706" />
            <Text style={styles.menuItemText}>Unattempted Questions</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={openSubscriptions}>
            <CreditCard size={18} color="#059669" />
            <Text style={styles.menuItemText}>Subscriptions & Plans</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={openNotificationPreferences}>
            <Bell size={18} color="#7c3aed" />
            <Text style={styles.menuItemText}>Notification & Reminder Preferences</Text>
          </TouchableOpacity>
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => setLogoutModalVisible(true)}
        >
          <LogOut size={18} color="#ffffff" />
          <Text style={styles.logoutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Edit Student Profile</Text>
              <TouchableOpacity onPress={() => setEditModal(false)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <Text style={styles.label}>Full Name</Text>
            <TextInput style={styles.input} value={editName} onChangeText={setEditName} />
            <Text style={styles.label}>Mobile Number</Text>
            <TextInput style={styles.input} keyboardType="phone-pad" value={editPhone} onChangeText={setEditPhone} />
            <Text style={styles.label}>Class / Year</Text>
            <TextInput style={styles.input} value={editClassYear} onChangeText={setEditClassYear} />
            <Text style={styles.label}>State</Text>
            <TextInput style={styles.input} value={editState} onChangeText={setEditState} />
            <Text style={styles.label}>District</Text>
            <TextInput style={styles.input} value={editDistrict} onChangeText={setEditDistrict} />

            <TouchableOpacity style={styles.saveModalBtn} disabled={savingProfile} onPress={handleSaveProfile}>
              <Text style={styles.saveModalBtnText}>{savingProfile ? 'Saving...' : 'Save Profile'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Notification Preferences Modal */}
      <Modal visible={notifModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '86%' }]}>
            <View style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Bell size={20} color="#7c3aed" />
                <Text style={styles.modalTitle}>Reminders & Alerts</Text>
              </View>
              <TouchableOpacity onPress={() => setNotifModal(false)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            {loadingNotif ? (
              <ActivityIndicator size="large" color="#7c3aed" style={{ marginVertical: 30 }} />
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 10 }}>
                {/* 1. Daily Practice Reminders */}
                <View style={styles.prefRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.prefLabel}>Daily Practice Reminder</Text>
                    <Text style={styles.prefDesc}>
                      Receive an alert to take your daily 10-question challenge and build rank confidence.
                    </Text>
                  </View>
                  <Switch
                    value={dailyPracticeNotif}
                    onValueChange={setDailyPracticeNotif}
                    trackColor={{ false: '#cbd5e1', true: '#c4b5fd' }}
                    thumbColor={dailyPracticeNotif ? '#7c3aed' : '#94a3b8'}
                  />
                </View>

                {/* 2. Streak Protection Reminders */}
                <View style={styles.prefRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.prefLabel}>Streak Protection Reminder</Text>
                    <Text style={styles.prefDesc}>
                      Get notified before midnight if you haven't checked in yet to preserve your flame.
                    </Text>
                  </View>
                  <Switch
                    value={streakNotif}
                    onValueChange={setStreakNotif}
                    trackColor={{ false: '#cbd5e1', true: '#fed7aa' }}
                    thumbColor={streakNotif ? '#ea580c' : '#94a3b8'}
                  />
                </View>

                {/* 3. CetBuddy Announcements */}
                <View style={styles.prefRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.prefLabel}>Announcements & Exam Updates</Text>
                    <Text style={styles.prefDesc}>
                      Important notifications from CetBuddy admin, syllabus changes, and exam schedules.
                    </Text>
                  </View>
                  <Switch
                    value={announcementsNotif}
                    onValueChange={setAnnouncementsNotif}
                    trackColor={{ false: '#cbd5e1', true: '#bae6fd' }}
                    thumbColor={announcementsNotif ? '#0284c7' : '#94a3b8'}
                  />
                </View>

                {/* 4. Preferred Reminder Time */}
                <Text style={[styles.label, { marginTop: 14 }]}>Preferred Alert Time</Text>
                <View style={styles.timeChoicesRow}>
                  {[
                    { label: '08:00 AM', val: '08:00' },
                    { label: '02:00 PM', val: '14:00' },
                    { label: '06:00 PM', val: '18:00' },
                    { label: '08:00 PM', val: '20:00' }
                  ].map((t) => {
                    const sel = prefTime === t.val;
                    return (
                      <TouchableOpacity
                        key={t.val}
                        style={[styles.timeChip, sel && styles.timeChipActive]}
                        onPress={() => setPrefTime(t.val)}
                      >
                        <Text style={[styles.timeChipText, sel && styles.timeChipTextActive]}>{t.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            <TouchableOpacity
              style={[styles.saveModalBtn, { backgroundColor: '#7c3aed' }]}
              disabled={savingNotif}
              onPress={saveNotificationPreferences}
            >
              <Text style={styles.saveModalBtnText}>
                {savingNotif ? 'Saving Preferences...' : 'Save Preferences'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Revision Modal */}
      <Modal visible={revisionModal.visible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '84%' }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>{revisionModal.title}</Text>
              <TouchableOpacity onPress={() => setRevisionModal((p) => ({ ...p, visible: false }))}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>
            {revisionModal.loading ? (
              <ActivityIndicator size="large" color="#0284c7" style={{ marginVertical: 24 }} />
            ) : (
              <ScrollView>
                {revisionModal.questions.length === 0 && revisionModal.formulas.length === 0 ? (
                  <Text style={styles.emptyCardText}>Nothing saved in this revision bank yet.</Text>
                ) : (
                  <>
                    {revisionModal.formulas.map((f, idx) => (
                      <View key={`f_${idx}`} style={styles.revItem}>
                        <Text style={styles.revSubj}>Formula • {f.subject_name}</Text>
                        <Text style={styles.revTitle}>{f.title}</Text>
                        <Text style={styles.revFormula}>{f.formula_latex}</Text>
                      </View>
                    ))}
                    {revisionModal.questions.map((q, idx) => (
                      <View key={`q_${idx}`} style={styles.revItem}>
                        <Text style={styles.revSubj}>{q.subject_name} {q.chapter_name ? `• ${q.chapter_name}` : ''}</Text>
                        <Text style={styles.revTitle}>{q.question_text}</Text>
                        <Text style={styles.revKey}>
                          Correct Option: {q.correct_option}
                          {q.your_answer ? ` | Your Answer: ${q.your_answer}` : ''}
                        </Text>
                        {q.explanation ? <Text style={styles.revExpl}>{q.explanation}</Text> : null}
                      </View>
                    ))}
                  </>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Student Pro Subscription Modal */}
      <SubscriptionModal
        visible={subModal}
        onClose={() => setSubModal(false)}
        onSuccess={() => {
          setSubModal(false);
          loadData(true);
        }}
        featureName="CetBuddy Student Pro Pass"
      />

      {/* Sign Out Confirmation Modal */}
      <Modal visible={logoutModalVisible} transparent animationType="fade">
        <View style={styles.modalCenter}>
          <View style={styles.confirmCard}>
            <Text style={styles.modalTitle}>Sign Out of CetBuddy?</Text>
            <Text style={{ fontSize: 13, color: '#475569', marginVertical: 10, lineHeight: 19 }}>
              Are you sure you want to sign out? You will be returned to the welcome screen and local session tokens will be cleared.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={loggingOut}
                onPress={() => setLogoutModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmLogoutBtn}
                disabled={loggingOut}
                onPress={handleConfirmLogout}
              >
                {loggingOut ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmLogoutText}>Sign Out</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 16, paddingBottom: 90 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileName: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  profileEmail: { fontSize: 12, color: '#64748b', marginTop: 1 },
  profileMeta: { fontSize: 12, color: '#0284c7', fontWeight: '600', marginTop: 3 },
  editBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center'
  },
  subActiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#d1fae5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14
  },
  subActiveText: { flex: 1, fontSize: 12, fontWeight: '800', color: '#065f46' },
  analyticsEntryCard: {
    backgroundColor: '#faf5ff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#e9d5ff',
    marginBottom: 16,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2
  },
  analyticsCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12
  },
  analyticsIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center'
  },
  analyticsCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a'
  },
  analyticsCardSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 17
  },
  analyticsPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12
  },
  analyticsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9d5ff'
  },
  analyticsPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155'
  },
  openAnalyticsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#f3e8ff',
    paddingVertical: 9,
    borderRadius: 10
  },
  openAnalyticsBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#7c3aed'
  },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  overviewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  ovBox: {
    width: '48.5%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  ovVal: { fontSize: 22, fontWeight: '900', color: '#0284c7' },
  ovLbl: { fontSize: 11, fontWeight: '700', color: '#64748b', marginTop: 2 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 6 },
  minSampleHint: { fontSize: 11, color: '#64748b', marginBottom: 10 },
  insightsGrid: { flexDirection: 'row', gap: 10 },
  insightBox: { flex: 1, borderRadius: 12, padding: 11 },
  insightLbl: { fontSize: 10, fontWeight: '800', color: '#334155', marginBottom: 2 },
  insightVal: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  improveBanner: {
    marginTop: 10,
    backgroundColor: '#fef3c7',
    padding: 10,
    borderRadius: 10
  },
  improveTitle: { fontSize: 12, fontWeight: '700', color: '#92400e' },
  chartColumnsWrap: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 150,
    paddingTop: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingBottom: 10
  },
  chartColItem: { alignItems: 'center', width: 72, height: '100%', justifyContent: 'flex-end' },
  chartPctLbl: { fontSize: 11, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  chartColTrack: {
    width: 28,
    height: 92,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
    justifyContent: 'flex-end',
    overflow: 'hidden'
  },
  chartColFill: { width: '100%', borderRadius: 8 },
  chartSubjLbl: { fontSize: 11, fontWeight: '700', color: '#475569', marginTop: 6 },
  subjCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subjName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  clsBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  clsText: { fontSize: 11, fontWeight: '800' },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: '#e2e8f0', overflow: 'hidden', marginVertical: 10 },
  barFill: { height: '100%', borderRadius: 4 },
  subjMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  subjMetItem: { fontSize: 12, color: '#475569', fontWeight: '600' },
  emptyCardText: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  trendRow: { gap: 14, paddingTop: 10, paddingBottom: 4 },
  trendItem: { alignItems: 'center', width: 42 },
  trendPct: { fontSize: 10, fontWeight: '800', color: '#0284c7', marginBottom: 4 },
  trendTrack: {
    width: 20,
    height: 76,
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
    justifyContent: 'flex-end',
    overflow: 'hidden'
  },
  trendFill: { width: '100%', backgroundColor: '#0284c7', borderRadius: 6 },
  trendLbl: { fontSize: 10, fontWeight: '700', color: '#64748b', marginTop: 4 },
  chapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  chapTitle: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  chapSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  recBox: { marginTop: 14, backgroundColor: '#f0f9ff', padding: 12, borderRadius: 12 },
  recHeader: { fontSize: 13, fontWeight: '800', color: '#0284c7', marginBottom: 8 },
  recRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  recName: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  recSub: { fontSize: 11, color: '#475569' },
  recPracticeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0284c7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  recPracticeText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  histTitle: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  histSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  histScore: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  histAcc: { fontSize: 11, fontWeight: '700', color: '#059669' },
  menuList: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
    overflow: 'hidden'
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  menuItemText: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#dc2626',
    paddingVertical: 14,
    borderRadius: 14
  },
  logoutBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 10, marginBottom: 4 },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: '#0f172a'
  },
  saveModalBtn: {
    marginTop: 16,
    backgroundColor: '#0284c7',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center'
  },
  saveModalBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  revItem: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  revSubj: { fontSize: 10, fontWeight: '800', color: '#0284c7', marginBottom: 4 },
  revTitle: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  revFormula: { fontSize: 13, fontWeight: '700', color: '#7c3aed', marginTop: 2 },
  revKey: { fontSize: 12, fontWeight: '700', color: '#059669' },
  revExpl: { fontSize: 12, color: '#475569', marginTop: 4 },
  planCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  planName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  planPrice: { fontSize: 20, fontWeight: '900', color: '#0284c7', marginVertical: 4 },
  planDesc: { fontSize: 12, color: '#64748b', marginBottom: 10 },
  planBuyBtn: { backgroundColor: '#0284c7', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  planBuyText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  modalCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  confirmCard: { width: '100%', maxWidth: 380, backgroundColor: '#ffffff', borderRadius: 18, padding: 18 },
  cancelBtn: { flex: 1, backgroundColor: '#f1f5f9', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  confirmLogoutBtn: { flex: 1, backgroundColor: '#dc2626', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  confirmLogoutText: { fontSize: 13, fontWeight: '800', color: '#ffffff' },
  // Notification Preferences Styles
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  prefLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a'
  },
  prefDesc: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 16
  },
  timeChoicesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    marginBottom: 10
  },
  timeChip: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  timeChipActive: {
    backgroundColor: '#ede9fe',
    borderColor: '#7c3aed'
  },
  timeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569'
  },
  timeChipTextActive: {
    color: '#7c3aed',
    fontWeight: '800'
  }
});
