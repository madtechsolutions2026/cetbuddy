import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Animated,
  Modal
} from 'react-native';
import {
  Bell,
  Clock,
  FileText,
  Sigma,
  BookOpen,
  Landmark,
  AlertCircle,
  ChevronRight,
  Sparkles,
  Award,
  Users,
  Building2,
  TrendingUp,
  BarChart3,
  CheckCircle2,
  HelpCircle,
  Zap,
  Target,
  Flame,
  Calendar,
  X
} from 'lucide-react-native';
import { API } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export type HomeSubScreen =
  | 'previous_papers'
  | 'formulas'
  | 'materials'
  | 'updates'
  | 'notifications'
  | 'qa';

interface Props {
  onNavigateSub: (screen: HomeSubScreen) => void;
  onNavigateTab: (
    tab: 'home' | 'tests' | 'institute' | 'tutor' | 'profile',
    category?: 'MOCK' | 'DAILY' | 'PRACTICE' | 'QUIZ' | 'PREVIOUS_YEAR'
  ) => void;
  onStartTest?: (testId: number | string) => void;
  onStartChapterTest?: (chapterId: number | string) => void;
  onSelectTutor?: (tutorId: number | string) => void;
  onJoinExam?: (code: string) => void;
}

// Interactive scale-press card wrapper
const InteractiveCard: React.FC<{
  style?: any;
  onPress: () => void;
  children: React.ReactNode;
}> = ({ style, onPress, children }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 25,
      bounciness: 4
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 25,
      bounciness: 4
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        style={styles.cardTouchWrapper}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
};

export const HomeScreen: React.FC<Props> = ({ onNavigateSub, onNavigateTab }) => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<any>(null);
  const [streakModalVisible, setStreakModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const res = await API.getHomeDashboard();
      if (res.success) {
        setDashboard(res);
      } else {
        setError(res.message || 'Failed loading home dashboard.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to CetBuddy server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  if (loading && !dashboard) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading CetBuddy workspace...</Text>
      </View>
    );
  }

  if (error && !dashboard) {
    return (
      <View style={styles.center}>
        <AlertCircle size={42} color="#ef4444" />
        <Text style={styles.errorTitle}>Unable to Load Dashboard</Text>
        <Text style={styles.errorSub}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => loadDashboard(false)}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const counts = dashboard?.counts || {};
  const unreadNotifs = Number(dashboard?.notifications?.unread_count || 0);
  const firstName = (user?.full_name || user?.name || 'Student').split(' ')[0];

  // Dynamic live calculation of target countdown to EAPCET 2027
  const targetDateStr = dashboard?.countdown?.target_date || '2027-05-15';
  const examName = dashboard?.countdown?.exam_name || 'EAPCET 2027';
  const targetDate = new Date(`${targetDateStr}T09:00:00+05:30`);
  const now = new Date();
  const diffDays = Math.max(0, Math.ceil((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const daysLeft = dashboard?.countdown?.days_remaining ?? diffDays;

  const continueLearning = dashboard?.continue_learning;

  const streak = dashboard?.streak;
  const currentStreak = Number(streak?.current_streak || 1);
  const longestStreak = Number(streak?.longest_streak || currentStreak);
  const daysCompleted = Number(streak?.days_completed || currentStreak);
  const isActiveToday = Boolean(streak?.is_active_today !== false);
  const streakMsg = streak?.motivational_message || 'Keep the momentum going! Great consistency.';
  const weeklyDays = Array.isArray(streak?.weekly_calendar) && streak.weekly_calendar.length === 7
    ? streak.weekly_calendar
    : [
        { day_name: 'M', is_completed: true, is_today: false, is_future: false },
        { day_name: 'T', is_completed: true, is_today: false, is_future: false },
        { day_name: 'W', is_completed: true, is_today: false, is_future: false },
        { day_name: 'T', is_completed: true, is_today: false, is_future: false },
        { day_name: 'F', is_completed: true, is_today: false, is_future: false },
        { day_name: 'S', is_completed: true, is_today: false, is_future: false },
        { day_name: 'S', is_completed: true, is_today: true, is_future: false }
      ];

  return (
    <>
      <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadDashboard(true);
          }}
          colors={['#0284c7']}
        />
      }
    >
      {/* 1. Header Bar: CetBuddy Logo & Notifications */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../../assets/images/logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>
            Cet<Text style={{ color: '#0284c7' }}>Buddy</Text>
          </Text>
        </View>

        <TouchableOpacity
          style={styles.notifButton}
          onPress={() => onNavigateSub('notifications')}
          accessibilityLabel="Notifications"
        >
          <Bell size={20} color="#334155" />
          {unreadNotifs > 0 && (
            <View style={styles.notifDot}>
              <Text style={styles.notifBadgeText}>
                {unreadNotifs > 9 ? '9+' : unreadNotifs}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* 2. Personalized Greeting with Student Emoji */}
      <View style={styles.greetingBox}>
        <Text style={styles.greetingTitle}>
          Hello, {firstName}! 👨‍🎓 👋
        </Text>
        <Text style={styles.greetingSubtitle}>
          Let's crack EAPCET together! • {user?.class_year || 'Intermediate MPC'}
          {user?.state ? ` • ${user.state}` : ''}
        </Text>
      </View>

      {/* 2.5 Prominently Displayed Daily Login Streak Card (MANDATORY HOME PAGE PLACEMENT) */}
      <TouchableOpacity
        style={styles.streakCard}
        activeOpacity={0.88}
        onPress={() => setStreakModalVisible(true)}
      >
        <View style={styles.streakCardTop}>
          <View style={styles.streakBadgeGroup}>
            <View style={styles.flameCircle}>
              <Flame size={20} color="#ea580c" fill="#ea580c" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={styles.streakCountText}>{currentStreak} Day Streak</Text>
                <View style={[styles.streakStatusPill, isActiveToday ? styles.streakStatusPillActive : styles.streakStatusPillPending]}>
                  <Text style={[styles.streakStatusText, isActiveToday ? styles.streakStatusTextActive : styles.streakStatusTextPending]}>
                    {isActiveToday ? 'Active Today ✓' : 'Tap to Check In'}
                  </Text>
                </View>
              </View>
              <Text style={styles.streakMotivationalText} numberOfLines={1}>
                {streakMsg}
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color="#9a3412" />
        </View>

        {/* Compact Weekly Streak Calendar [M, T, W, T, F, S, S] */}
        <View style={styles.weeklyCalendarRow}>
          {weeklyDays.map((d: any, index: number) => {
            const dayLabel = String(d.day_name || ['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]).slice(0, 1);
            const isDone = Boolean(d.is_completed);
            const isToday = Boolean(d.is_today);

            return (
              <View key={`streak_day_${index}`} style={styles.weekDayCol}>
                <Text style={[styles.weekDayLetter, isToday && styles.weekDayLetterToday]}>
                  {dayLabel}
                </Text>
                <View
                  style={[
                    styles.weekDayDot,
                    isDone && styles.weekDayDotDone,
                    isToday && !isDone && styles.weekDayDotToday,
                    !isDone && !isToday && styles.weekDayDotUpcoming
                  ]}
                >
                  {isDone ? (
                    <Flame size={12} color="#ffffff" fill="#ffffff" />
                  ) : isToday ? (
                    <View style={styles.todayInnerDot} />
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </TouchableOpacity>

      {/* 3. EAPCET 2027 Countdown Section with Boy/Girl Student Illustration */}
      <View style={styles.heroBanner}>
        <View style={styles.heroContent}>
          <View style={styles.heroBadge}>
            <Sparkles size={12} color="#fef08a" style={{ marginRight: 4 }} />
            <Text style={styles.heroBadgeText}>TARGET {targetDateStr}</Text>
          </View>
          <Text style={styles.heroTitle}>{examName} Countdown</Text>
          <Text style={styles.heroDesc}>
            Stay consistent with daily MPC practice &amp; mock tests
          </Text>

          <View style={styles.daysBox}>
            <Text style={styles.daysNum}>{daysLeft}</Text>
            <Text style={styles.daysLbl}>DAYS LEFT</Text>
          </View>
        </View>

        <Image
          source={require('../../../assets/images/students-banner.png')}
          style={styles.heroImage}
          resizeMode="contain"
        />
      </View>

      {/* 4. Study Materials, Formulas, Papers & Govt. Updates (4 Cards 2x2 Grid) */}
      <Text style={styles.sectionHeader}>Study Materials &amp; Resources</Text>
      <View style={styles.gridContainer}>
        {/* 1. Study Materials */}
        <InteractiveCard
          style={[styles.moduleCard, { borderColor: '#bae6fd', backgroundColor: '#f0f9ff' }]}
          onPress={() => onNavigateSub('materials')}
        >
          <View style={[styles.iconBox, { backgroundColor: '#e0f2fe' }]}>
            <BookOpen size={24} color="#0284c7" />
          </View>
          <Text style={styles.cardTitle}>Study Materials</Text>
          <Text style={styles.cardSubtitle}>(Subject Wise PDFs)</Text>
          <View style={[styles.badge, { backgroundColor: '#e0f2fe' }]}>
            <Text style={[styles.badgeText, { color: '#0369a1' }]}>
              {counts.study_materials ?? 0} Documents
            </Text>
          </View>
        </InteractiveCard>

        {/* 2. Formula Bank */}
        <InteractiveCard
          style={[styles.moduleCard, { borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' }]}
          onPress={() => onNavigateSub('formulas')}
        >
          <View style={[styles.iconBox, { backgroundColor: '#d1fae5' }]}>
            <Sigma size={24} color="#059669" />
          </View>
          <Text style={styles.cardTitle}>Formula Bank</Text>
          <Text style={styles.cardSubtitle}>(Phy • Chem • Maths)</Text>
          <View style={[styles.badge, { backgroundColor: '#d1fae5' }]}>
            <Text style={[styles.badgeText, { color: '#047857' }]}>
              {counts.formulas ?? 0} Formula PDFs
            </Text>
          </View>
        </InteractiveCard>

        {/* 3. Previous Year Papers */}
        <InteractiveCard
          style={[styles.moduleCard, { borderColor: '#fed7aa', backgroundColor: '#fff7ed' }]}
          onPress={() => onNavigateSub('previous_papers')}
        >
          <View style={[styles.iconBox, { backgroundColor: '#ffedd5' }]}>
            <FileText size={24} color="#ea580c" />
          </View>
          <Text style={styles.cardTitle}>Previous Papers</Text>
          <Text style={styles.cardSubtitle}>(AP &amp; TG Solved)</Text>
          <View style={[styles.badge, { backgroundColor: '#ffedd5' }]}>
            <Text style={[styles.badgeText, { color: '#c2410c' }]}>
              {counts.previous_papers ?? 0} Papers
            </Text>
          </View>
        </InteractiveCard>

        {/* 4. Govt Updates */}
        <InteractiveCard
          style={[styles.moduleCard, { borderColor: '#99f6e4', backgroundColor: '#f0fdfa' }]}
          onPress={() => onNavigateSub('updates')}
        >
          <View style={[styles.iconBox, { backgroundColor: '#ccfbf1' }]}>
            <Landmark size={24} color="#0d9488" />
          </View>
          <Text style={styles.cardTitle}>Govt. Updates</Text>
          <Text style={styles.cardSubtitle}>(Dates &amp; Schedules)</Text>
          <View style={[styles.badge, { backgroundColor: '#ccfbf1' }]}>
            <Text style={[styles.badgeText, { color: '#0f766e' }]}>
              {counts.government_updates ?? 0} Updates
            </Text>
          </View>
        </InteractiveCard>
      </View>

      {/* 5. Section: Q&A / Help Centre (App Usage FAQs) */}
      <Text style={styles.sectionHeader}>Help &amp; Guidance</Text>

      {/* Featured Q&A / App Help Centre Card */}
      <InteractiveCard
        style={styles.qaFeaturedCard}
        onPress={() => onNavigateSub('qa')}
      >
        <View style={styles.qaCardHeaderRow}>
          <View style={styles.qaIconWrapper}>
            <Text style={styles.qaEmoji}>❓</Text>
          </View>
          <View style={styles.qaTextContainer}>
            <View style={styles.qaTitleRow}>
              <Text style={styles.qaTitle}>Q&A – App Help Centre</Text>
            </View>
            <Text style={styles.qaSubtitle}>How to use CetBuddy, take tests, book tutors &amp; subscribe</Text>
            <Text style={styles.qaSubtitleSecondary}>13 step-by-step guides for students &amp; aspirants</Text>
          </View>
          <View style={styles.qaArrowBadge}>
            <ChevronRight size={18} color="#6366f1" />
          </View>
        </View>
      </InteractiveCard>
    </ScrollView>

    {/* Daily Login Streak Detail Modal */}
    <Modal visible={streakModalVisible} transparent animationType="slide">
      <View style={styles.modalBackdrop}>
        <View style={styles.streakModalCard}>
          <View style={styles.streakModalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Flame size={22} color="#ea580c" fill="#ea580c" />
              <Text style={styles.streakModalTitle}>Daily Practice Streak</Text>
            </View>
            <TouchableOpacity onPress={() => setStreakModalVisible(false)} style={styles.modalCloseBtn}>
              <X size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Flame Banner */}
            <View style={styles.streakModalBanner}>
              <Text style={{ fontSize: 44 }}>🔥</Text>
              <Text style={styles.modalStreakNum}>{currentStreak} Days</Text>
              <Text style={styles.modalStreakSub}>{streakMsg}</Text>
            </View>

            {/* 3 Metric Summary Cards */}
            <View style={styles.streakStatsRow}>
              <View style={styles.streakStatBox}>
                <Text style={styles.streakStatNum}>{currentStreak}</Text>
                <Text style={styles.streakStatLbl}>Current Streak</Text>
              </View>
              <View style={styles.streakStatBox}>
                <Text style={[styles.streakStatNum, { color: '#0284c7' }]}>{longestStreak}</Text>
                <Text style={styles.streakStatLbl}>Longest Streak</Text>
              </View>
              <View style={styles.streakStatBox}>
                <Text style={[styles.streakStatNum, { color: '#059669' }]}>{daysCompleted}</Text>
                <Text style={styles.streakStatLbl}>Days Active</Text>
              </View>
            </View>

            {/* Weekly Calendar Breakdown */}
            <Text style={styles.streakModalSecTitle}>This Week's Consistency</Text>
            <View style={styles.modalWeeklyGrid}>
              {weeklyDays.map((d: any, idx: number) => {
                const fullDayName = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][idx];
                const isDone = Boolean(d.is_completed);
                const isToday = Boolean(d.is_today);

                return (
                  <View key={`modal_day_${idx}`} style={[styles.modalDayRow, isToday && styles.modalDayRowToday]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.modalDayDot, isDone ? styles.modalDayDotDone : styles.modalDayDotPending]}>
                        {isDone ? (
                          <CheckCircle2 size={14} color="#ffffff" />
                        ) : (
                          <Clock size={12} color="#94a3b8" />
                        )}
                      </View>
                      <Text style={[styles.modalDayName, isToday && { fontWeight: '800', color: '#0284c7' }]}>
                        {fullDayName} {isToday ? '(Today)' : ''}
                      </Text>
                    </View>
                    <Text style={[styles.modalDayStatus, isDone ? styles.modalDayStatusDone : styles.modalDayStatusPending]}>
                      {isDone ? 'Completed 🔥' : isToday ? 'Active Today' : 'Upcoming'}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Streak Milestones */}
            <Text style={styles.streakModalSecTitle}>Streak Milestones</Text>
            <View style={styles.milestonesGrid}>
              {[
                { days: 3, label: 'Beginner Spark', icon: '⚡' },
                { days: 7, label: 'Week Warrior', icon: '🗡️' },
                { days: 14, label: 'Fortnight Fire', icon: '🔥' },
                { days: 30, label: 'Monthly Master', icon: '👑' },
                { days: 50, label: 'EAPCET Champion', icon: '🏆' },
                { days: 100, label: 'Legendary Dedication', icon: '💎' }
              ].map((m) => {
                const unlocked = currentStreak >= m.days;
                return (
                  <View key={m.days} style={[styles.milestoneCard, unlocked && styles.milestoneCardUnlocked]}>
                    <Text style={{ fontSize: 20 }}>{m.icon}</Text>
                    <Text style={[styles.milestoneDays, unlocked && styles.milestoneDaysUnlocked]}>
                      {m.days} Days
                    </Text>
                    <Text style={styles.milestoneLabel}>{m.label}</Text>
                    <Text style={[styles.milestoneBadge, unlocked ? styles.badgeUnlocked : styles.badgeLocked]}>
                      {unlocked ? 'Unlocked' : `In ${m.days - currentStreak}d`}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Streak Rules Note */}
            <View style={styles.streakRulesCard}>
              <Text style={styles.streakRulesTitle}>How CetBuddy Streaks Work</Text>
              <Text style={styles.streakRulesText}>
                • Open CetBuddy once every calendar day to keep your flame alive.{"\n"}
                • Streaks increment by 1 for each consecutive day.{"\n"}
                • Multiple logins on the same day maintain your active status.{"\n"}
                • Missing a calendar day resets your streak to 1.{"\n"}
                • Days reset at midnight (Asia/Kolkata IST).
              </Text>
            </View>
          </ScrollView>

          <TouchableOpacity style={styles.modalKeepItUpBtn} onPress={() => setStreakModalVisible(false)}>
            <Text style={styles.modalKeepItUpBtnText}>Keep It Up!</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 90
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#ffffff'
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b'
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 12
  },
  errorSub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginVertical: 8,
    paddingHorizontal: 20
  },
  retryBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 8
  },
  retryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  headerLogo: {
    width: 34,
    height: 34,
    marginRight: 8,
    borderRadius: 8
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5
  },
  notifButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  notifDot: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ef4444',
    position: 'absolute',
    top: 4,
    right: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3
  },
  notifBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900'
  },
  greetingBox: {
    marginBottom: 16
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a'
  },
  greetingSubtitle: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2
  },
  heroBanner: {
    backgroundColor: '#0284c7',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4
  },
  heroContent: {
    flex: 1,
    paddingRight: 8
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 8
  },
  heroBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800'
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 22,
    marginBottom: 4
  },
  heroDesc: {
    color: '#e0f2fe',
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
    marginBottom: 10
  },
  daysBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10
  },
  daysNum: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900'
  },
  daysLbl: {
    color: '#e0f2fe',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  heroImage: {
    width: 115,
    height: 105
  },
  progressCard: {
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 20,
    overflow: 'hidden'
  },
  progressCardInner: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  progressLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8
  },
  progressIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center'
  },
  progressCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2
  },
  progressCardSub: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500'
  },
  progressActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 6
  },
  progressActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284c7'
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 14
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
    marginBottom: 20
  },
  moduleCard: {
    width: '48%',
    borderRadius: 18,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1
  },
  cardTouchWrapper: {
    padding: 16,
    minHeight: 140,
    justifyContent: 'space-between'
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2
  },
  cardSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 8
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  qaFeaturedCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#e0e7ff',
    backgroundColor: '#f5f3ff',
    marginBottom: 14,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden'
  },
  pyqFeaturedCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#fde68a',
    backgroundColor: '#fffbeb',
    marginBottom: 20,
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden'
  },
  qaCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16
  },
  qaIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14
  },
  qaEmoji: {
    fontSize: 24
  },
  qaTextContainer: {
    flex: 1
  },
  qaTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3
  },
  qaTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a'
  },
  qaSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 2
  },
  qaSubtitleSecondary: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748b'
  },
  qaArrowBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8
  },
  // Streak Card & Weekly Calendar
  streakCard: {
    backgroundColor: '#fff7ed',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#ffedd5',
    padding: 14,
    marginBottom: 16,
    shadowColor: '#ea580c',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3
  },
  streakCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  streakBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10
  },
  flameCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#fed7aa',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ea580c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2
  },
  streakCountText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#9a3412',
    letterSpacing: -0.3
  },
  streakStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12
  },
  streakStatusPillActive: {
    backgroundColor: '#dcfce7'
  },
  streakStatusPillPending: {
    backgroundColor: '#fef3c7'
  },
  streakStatusText: {
    fontSize: 10,
    fontWeight: '800'
  },
  streakStatusTextActive: {
    color: '#15803d'
  },
  streakStatusTextPending: {
    color: '#b45309'
  },
  streakMotivationalText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#7c2d12',
    marginTop: 2
  },
  weeklyCalendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#ffedd5'
  },
  weekDayCol: {
    alignItems: 'center',
    gap: 4
  },
  weekDayLetter: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9a3412'
  },
  weekDayLetterToday: {
    color: '#ea580c',
    fontWeight: '900'
  },
  weekDayDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  weekDayDotDone: {
    backgroundColor: '#ea580c'
  },
  weekDayDotToday: {
    backgroundColor: '#ffedd5',
    borderWidth: 2,
    borderColor: '#ea580c'
  },
  weekDayDotUpcoming: {
    backgroundColor: '#fed7aa'
  },
  todayInnerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ea580c'
  },
  // Streak Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end'
  },
  streakModalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '88%'
  },
  streakModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  streakModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a'
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  streakModalBanner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    backgroundColor: '#fff7ed',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fed7aa',
    marginTop: 14,
    marginBottom: 16
  },
  modalStreakNum: {
    fontSize: 28,
    fontWeight: '900',
    color: '#9a3412',
    marginTop: 6
  },
  modalStreakSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#7c2d12',
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 16
  },
  streakStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16
  },
  streakStatBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 12,
    alignItems: 'center'
  },
  streakStatNum: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ea580c'
  },
  streakStatLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 2
  },
  streakModalSecTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 8,
    marginBottom: 10
  },
  modalWeeklyGrid: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 8,
    marginBottom: 16
  },
  modalDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10
  },
  modalDayRowToday: {
    backgroundColor: '#e0f2fe'
  },
  modalDayDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  modalDayDotDone: {
    backgroundColor: '#15803d'
  },
  modalDayDotPending: {
    backgroundColor: '#e2e8f0'
  },
  modalDayName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155'
  },
  modalDayStatus: {
    fontSize: 12,
    fontWeight: '700'
  },
  modalDayStatusDone: {
    color: '#15803d'
  },
  modalDayStatusPending: {
    color: '#94a3b8'
  },
  milestonesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16
  },
  milestoneCard: {
    width: '31%',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2
  },
  milestoneCardUnlocked: {
    backgroundColor: '#fff7ed',
    borderColor: '#fed7aa'
  },
  milestoneDays: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b'
  },
  milestoneDaysUnlocked: {
    color: '#ea580c'
  },
  milestoneLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center'
  },
  milestoneBadge: {
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    marginTop: 2
  },
  badgeUnlocked: {
    backgroundColor: '#dcfce7',
    color: '#15803d'
  },
  badgeLocked: {
    backgroundColor: '#f1f5f9',
    color: '#94a3b8'
  },
  streakRulesCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bae6fd',
    padding: 14,
    marginBottom: 16
  },
  streakRulesTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369a1',
    marginBottom: 4
  },
  streakRulesText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#0c4a6e',
    lineHeight: 18
  },
  modalKeepItUpBtn: {
    backgroundColor: '#ea580c',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8
  },
  modalKeepItUpBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800'
  }
});
