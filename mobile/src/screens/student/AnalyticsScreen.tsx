import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert
} from 'react-native';
import {
  ArrowLeft,
  BarChart3,
  TrendingUp,
  Target,
  Award,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  BookOpen,
  PlayCircle,
  FileText,
  AlertTriangle,
  ChevronRight,
  ShieldCheck,
  Zap
} from 'lucide-react-native';
import { API } from '../../services/api';

interface Props {
  onBack: () => void;
  onViewScorecard?: (attemptId: number | string) => void;
  onStartChapterPractice?: (chapterId: number | string) => void;
}

const SUBJECT_COLORS: Record<string, { primary: string; light: string; border: string }> = {
  Mathematics: { primary: '#0284c7', light: '#eff6ff', border: '#bfdbfe' },
  Physics: { primary: '#7c3aed', light: '#faf5ff', border: '#ddd6fe' },
  Chemistry: { primary: '#059669', light: '#ecfdf5', border: '#a7f3d0' }
};

export const AnalyticsScreen: React.FC<Props> = ({
  onBack,
  onViewScorecard,
  onStartChapterPractice
}) => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSubjFilter, setSelectedSubjFilter] = useState<string>('ALL');

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const res = await API.getAnalytics();
      if (res.success && res.analytics) {
        setAnalytics(res.analytics);
      } else {
        setError(res.message || 'Failed loading analytics.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(false);
  }, [loadAnalytics]);

  const formatTime = (secs?: number) => {
    const s = Math.max(0, Number(secs || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${rem}s`;
    return `${rem}s`;
  };

  const getBadgeColors = (cls?: string) => {
    if (cls === 'Strong') return { bg: '#d1fae5', text: '#059669', bar: '#10b981' };
    if (cls === 'Good') return { bg: '#e0f2fe', text: '#0284c7', bar: '#0284c7' };
    if (cls === 'Needs Improvement') return { bg: '#fef3c7', text: '#b45309', bar: '#f59e0b' };
    if (cls === 'Weak') return { bg: '#fee2e2', text: '#dc2626', bar: '#ef4444' };
    return { bg: '#f1f5f9', text: '#64748b', bar: '#94a3b8' };
  };

  if (loading && !analytics) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.centerText}>Loading your performance analytics...</Text>
      </View>
    );
  }

  const subjectPerf = analytics?.subject_performance || [];
  const strongestSubj = analytics?.strongest_subject || null;
  const weakestSubj = analytics?.weakest_subject || null;
  const areasToImprove = analytics?.areas_requiring_improvement || [];
  const chapterAcc = analytics?.chapter_accuracy || [];
  const perfHistory = analytics?.performance_history || [];
  const progressOverTime = analytics?.progress_over_time || [];

  const filteredChapters = chapterAcc.filter((ch: any) => {
    if (selectedSubjFilter === 'ALL') return true;
    return (ch.subject_name || '').toLowerCase() === selectedSubjFilter.toLowerCase();
  });

  const totalAttempted = Number(analytics?.total_attempted_questions || 0);
  const minThreshold = Number(analytics?.min_sample_threshold || 5);
  const hasEnoughData = totalAttempted >= minThreshold;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>My Analytics</Text>
          <Text style={styles.headerSub}>
            Complete preparation progress & subject accuracy
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadAnalytics(true);
            }}
            colors={['#0284c7']}
          />
        }
      >
        {/* ======================================================== */}
        {/* 1. OVERALL PERFORMANCE SUMMARY (10 Core KPIs)            */}
        {/* ======================================================== */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Target size={18} color="#0284c7" />
            <Text style={styles.cardTitle}>Overall Performance</Text>
          </View>

          {/* Row 1: Tests Taken & Accuracy Rate */}
          <View style={styles.kpiRow}>
            <View style={[styles.kpiBox, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
              <View style={styles.kpiIconValRow}>
                <Text style={styles.kpiEmoji}>📝</Text>
                <Text style={[styles.kpiValue, { color: '#0284c7' }]}>
                  {analytics?.total_tests_attempted || 0}
                </Text>
              </View>
              <Text style={styles.kpiLabel}>Tests Taken</Text>
            </View>

            <View style={[styles.kpiBox, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
              <View style={styles.kpiIconValRow}>
                <Text style={styles.kpiEmoji}>🎯</Text>
                <Text style={[styles.kpiValue, { color: '#059669' }]}>
                  {analytics?.overall_accuracy || '0%'}
                </Text>
              </View>
              <Text style={styles.kpiLabel}>Accuracy Rate</Text>
            </View>
          </View>

          {/* Row 2: Total Marks & Avg Marks / Test */}
          <View style={styles.kpiRow}>
            <View style={[styles.kpiBox, { backgroundColor: '#faf5ff', borderColor: '#ddd6fe' }]}>
              <View style={styles.kpiIconValRow}>
                <Text style={styles.kpiEmoji}>🏆</Text>
                <Text style={[styles.kpiValue, { color: '#7c3aed' }]}>
                  {analytics?.total_marks ?? analytics?.total_score ?? 0}
                </Text>
              </View>
              <Text style={styles.kpiLabel}>Total Marks</Text>
            </View>

            <View style={[styles.kpiBox, { backgroundColor: '#fffbeb', borderColor: '#fde68a' }]}>
              <View style={styles.kpiIconValRow}>
                <Text style={styles.kpiEmoji}>📈</Text>
                <Text style={[styles.kpiValue, { color: '#d97706' }]}>
                  {analytics?.average_marks_per_test ?? 0}
                </Text>
              </View>
              <Text style={styles.kpiLabel}>Avg Marks / Test</Text>
            </View>
          </View>

          {/* Question Breakdown - 2 Explicit Rows */}
          <View style={styles.breakdownContainer}>
            <View style={styles.breakdownRow}>
              <View style={styles.breakdownItem}>
                <View style={styles.dotLabelRow}>
                  <View style={[styles.dot, { backgroundColor: '#0284c7' }]} />
                  <Text style={styles.breakdownLabel}>Attempted Qs</Text>
                </View>
                <Text style={styles.breakdownVal}>
                  {analytics?.total_attempted_questions || 0} / {analytics?.total_questions || 0}
                </Text>
              </View>

              <View style={styles.breakdownItem}>
                <View style={styles.dotLabelRow}>
                  <View style={[styles.dot, { backgroundColor: '#10b981' }]} />
                  <Text style={styles.breakdownLabel}>Correct Answers</Text>
                </View>
                <Text style={[styles.breakdownVal, { color: '#059669' }]}>
                  {analytics?.total_correct || 0}
                </Text>
              </View>
            </View>

            <View style={styles.breakdownRow}>
              <View style={styles.breakdownItem}>
                <View style={styles.dotLabelRow}>
                  <View style={[styles.dot, { backgroundColor: '#ef4444' }]} />
                  <Text style={styles.breakdownLabel}>Incorrect Answers</Text>
                </View>
                <Text style={[styles.breakdownVal, { color: '#dc2626' }]}>
                  {analytics?.total_wrong || 0}
                </Text>
              </View>

              <View style={styles.breakdownItem}>
                <View style={styles.dotLabelRow}>
                  <View style={[styles.dot, { backgroundColor: '#94a3b8' }]} />
                  <Text style={styles.breakdownLabel}>Unanswered Qs</Text>
                </View>
                <Text style={styles.breakdownVal}>
                  {analytics?.total_unattempted || 0}
                </Text>
              </View>
            </View>
          </View>

          {/* Time Statistics */}
          <View style={styles.timeRow}>
            <View style={styles.timeBox}>
              <Clock size={16} color="#0284c7" />
              <View style={styles.timeTextWrap}>
                <Text style={styles.timeLabel}>Total Time Spent</Text>
                <Text style={styles.timeVal}>{formatTime(analytics?.total_time_spent_seconds)}</Text>
              </View>
            </View>
            <View style={styles.timeBox}>
              <Zap size={16} color="#7c3aed" />
              <View style={styles.timeTextWrap}>
                <Text style={styles.timeLabel}>Avg Time / Question</Text>
                <Text style={styles.timeVal}>
                  {analytics?.average_time_per_question ? `${analytics.average_time_per_question}s` : '0s'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ======================================================== */}
        {/* 2. STRENGTHS & IMPROVEMENT AREAS (5-Sample Rule)         */}
        {/* ======================================================== */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Award size={18} color="#7c3aed" />
            <Text style={styles.cardTitle}>Strengths & Improvement Areas</Text>
          </View>

          {!hasEnoughData ? (
            <View style={styles.unlockCard}>
              <AlertTriangle size={24} color="#f59e0b" />
              <Text style={styles.unlockTitle}>Attempt more questions to unlock insights</Text>
              <Text style={styles.unlockSub}>
                To maintain statistical accuracy, CetBuddy requires at least {minThreshold} questions attempted
                before classifying your strengths and weaknesses (Currently attempted: {totalAttempted}).
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.insightPairRow}>
                <View style={[styles.insightCard, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
                  <Text style={styles.insightTagText}>Strongest Subject</Text>
                  <Text style={styles.insightSubjText}>
                    {strongestSubj?.subject_name || 'Mathematics'}
                  </Text>
                  <Text style={[styles.insightPctText, { color: '#059669' }]}>
                    {strongestSubj?.accuracy_percentage}% accuracy
                  </Text>
                </View>

                <View style={[styles.insightCard, { backgroundColor: '#fff1f2', borderColor: '#fecdd3' }]}>
                  <Text style={[styles.insightTagText, { color: '#be123c' }]}>Weakest Subject</Text>
                  <Text style={styles.insightSubjText}>
                    {weakestSubj?.subject_name || 'Physics'}
                  </Text>
                  <Text style={[styles.insightPctText, { color: '#e11d48' }]}>
                    {weakestSubj?.accuracy_percentage}% accuracy
                  </Text>
                </View>
              </View>

              {areasToImprove.length > 0 && (
                <View style={styles.improvementList}>
                  <Text style={styles.improvementListTitle}>Recommended Focus Areas:</Text>
                  {areasToImprove.map((item: any, idx: number) => (
                    <View key={idx} style={styles.improvementItem}>
                      <View style={[styles.miniDot, { backgroundColor: '#ef4444' }]} />
                      <Text style={styles.improvementItemText}>
                        {item.subject_name}: {item.classification} ({item.accuracy_percentage}% accuracy across {item.attempted_questions} questions)
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>

        {/* ======================================================== */}
        {/* 3. SUBJECT-WISE ANALYTICS CARDS (MPC)                    */}
        {/* ======================================================== */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <BarChart3 size={18} color="#059669" />
            <Text style={styles.cardTitle}>Subject-wise MPC Analytics</Text>
          </View>

          {subjectPerf.map((subj: any) => {
            const colors = SUBJECT_COLORS[subj.subject_name] || {
              primary: '#0284c7',
              light: '#eff6ff',
              border: '#bfdbfe'
            };
            const acc = Number(subj.accuracy_percentage || 0);
            const badge = getBadgeColors(subj.classification);

            return (
              <View key={subj.subject_name} style={[styles.subjectCard, { borderColor: colors.border }]}>
                <View style={styles.subjCardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.subjName, { color: colors.primary }]}>{subj.subject_name}</Text>
                    <Text style={styles.subjQuestionsSub}>
                      {subj.attempted_questions || 0} attempted of {subj.total_questions || 0} questions
                    </Text>
                  </View>
                  <View style={[styles.classBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.classBadgeText, { color: badge.text }]}>
                      {subj.classification}
                    </Text>
                  </View>
                </View>

                {/* Accuracy Progress Bar */}
                <View style={styles.progressBarWrap}>
                  <View style={styles.progressBarBg}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${Math.min(100, Math.max(3, acc))}%`, backgroundColor: colors.primary }
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressPctText, { color: colors.primary }]}>
                    {acc.toFixed(1)}%
                  </Text>
                </View>

                <View style={styles.subjMetricsContainer}>
                  <View style={styles.subjMetricsRow}>
                    <View style={[styles.subjMetricBox, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
                      <Text style={[styles.subjMetricVal, { color: '#059669' }]}>
                        ✓ {subj.correct_answers || 0}
                      </Text>
                      <Text style={[styles.subjMetricLbl, { color: '#065f46' }]}>Correct Answers</Text>
                    </View>

                    <View style={[styles.subjMetricBox, { backgroundColor: '#fff1f2', borderColor: '#fecdd3' }]}>
                      <Text style={[styles.subjMetricVal, { color: '#dc2626' }]}>
                        ✗ {subj.incorrect_answers || 0}
                      </Text>
                      <Text style={[styles.subjMetricLbl, { color: '#9f1239' }]}>Wrong Answers</Text>
                    </View>
                  </View>

                  <View style={styles.subjMetricsRow}>
                    <View style={[styles.subjMetricBox, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
                      <Text style={[styles.subjMetricVal, { color: '#0284c7' }]}>
                        {subj.marks_obtained || 0} pts
                      </Text>
                      <Text style={[styles.subjMetricLbl, { color: '#1e40af' }]}>Marks Obtained</Text>
                    </View>

                    <View style={[styles.subjMetricBox, { backgroundColor: '#faf5ff', borderColor: '#ddd6fe' }]}>
                      <Text style={[styles.subjMetricVal, { color: '#7c3aed' }]}>
                        ⏱ {formatTime(subj.time_spent_seconds)}
                      </Text>
                      <Text style={[styles.subjMetricLbl, { color: '#5b21b6' }]}>Time Spent</Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* ======================================================== */}
        {/* 4. CHAPTER-WISE ACCURACY & DIRECT PRACTICE               */}
        {/* ======================================================== */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <BookOpen size={18} color="#0284c7" />
            <Text style={styles.cardTitle}>Chapter-wise Analytics</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
            {['ALL', 'Mathematics', 'Physics', 'Chemistry'].map((filter) => {
              const active = selectedSubjFilter === filter;
              return (
                <TouchableOpacity
                  key={filter}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setSelectedSubjFilter(filter)}
                >
                  <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                    {filter === 'ALL' ? 'All MPC' : filter}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {filteredChapters.length === 0 ? (
            <View style={styles.emptyChapterWrap}>
              <Text style={styles.emptyChapterText}>
                No chapter data recorded yet. Attempt tests to view chapter mastery.
              </Text>
            </View>
          ) : (
            filteredChapters.map((ch: any) => {
              const badge = getBadgeColors(ch.classification);
              return (
                <View key={ch.chapter_id} style={styles.chapterItem}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.chapterMetaRow}>
                      <Text style={styles.chapterSubjTag}>{ch.subject_name}</Text>
                      <View style={[styles.miniClassBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.miniClassBadgeText, { color: badge.text }]}>
                          {ch.classification}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.chapterName}>{ch.chapter_name}</Text>
                    <Text style={styles.chapterSubText}>
                      Accuracy: {Number(ch.accuracy_percentage || 0).toFixed(1)}% • {ch.correct_count}/{ch.attempted_count} correct
                    </Text>
                  </View>

                  {onStartChapterPractice && (
                    <TouchableOpacity
                      style={styles.chapPracticeBtn}
                      onPress={() => onStartChapterPractice(ch.chapter_id)}
                      activeOpacity={0.8}
                    >
                      <PlayCircle size={14} color="#0284c7" />
                      <Text style={styles.chapPracticeBtnText}>Practice</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </View>

        {/* ======================================================== */}
        {/* 5. PROGRESS OVER TIME TRENDS                             */}
        {/* ======================================================== */}
        {progressOverTime.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <TrendingUp size={18} color="#7c3aed" />
              <Text style={styles.cardTitle}>Progress Over Time</Text>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendRow}>
              {progressOverTime.map((p: any, idx: number) => (
                <View key={p.result_id || idx} style={styles.trendCard}>
                  <Text style={styles.trendDate}>
                    {p.date ? String(p.date).slice(5, 10) : `Test #${idx + 1}`}
                  </Text>
                  <Text style={styles.trendScore}>{p.score} pts</Text>
                  <View style={styles.trendAccBadge}>
                    <Text style={styles.trendAccText}>{Number(p.accuracy_percentage || 0).toFixed(0)}% acc</Text>
                  </View>
                  <Text style={styles.trendTitle} numberOfLines={1}>
                    {p.test_title}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ======================================================== */}
        {/* 6. COMPLETED TEST HISTORY & SCORECARDS                   */}
        {/* ======================================================== */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <FileText size={18} color="#0f172a" />
            <Text style={styles.cardTitle}>Test History & Scorecards</Text>
          </View>

          {perfHistory.length === 0 ? (
            <View style={styles.emptyChapterWrap}>
              <Text style={styles.emptyChapterText}>No tests completed yet.</Text>
            </View>
          ) : (
            perfHistory.map((test: any) => (
              <View key={test.id} style={styles.historyItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyTitle}>{test.test_title}</Text>
                  <Text style={styles.historyMeta}>
                    Date: {test.created_at ? String(test.created_at).slice(0, 10) : 'Recent'} • Score: {test.score}/{test.total_questions || (test.correct_count + test.wrong_count + test.unanswered_count)} • {test.accuracy_percentage}% acc
                  </Text>
                </View>

                {onViewScorecard && (
                  <TouchableOpacity
                    style={styles.scorecardBtn}
                    onPress={() => onViewScorecard(test.attempt_id || test.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.scorecardBtnText}>Scorecard</Text>
                    <ChevronRight size={14} color="#0284c7" />
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  centerText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 12
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  scrollContent: { padding: 16, paddingBottom: 60, gap: 14 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10
  },
  kpiBox: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 72
  },
  kpiIconValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3
  },
  kpiEmoji: {
    fontSize: 16
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '900'
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center'
  },
  breakdownContainer: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 12,
    marginBottom: 10,
    gap: 8
  },
  breakdownRow: {
    flexDirection: 'row',
    gap: 10
  },
  breakdownItem: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 10,
    gap: 3
  },
  dotLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4
  },
  breakdownLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b'
  },
  breakdownVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    paddingLeft: 13
  },
  timeRow: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 12
  },
  timeBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 10
  },
  timeTextWrap: {
    flex: 1
  },
  timeLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b'
  },
  timeVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 1
  },
  unlockCard: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    gap: 8
  },
  unlockTitle: { fontSize: 14, fontWeight: '800', color: '#b45309', textAlign: 'center' },
  unlockSub: { fontSize: 12, color: '#78350f', textAlign: 'center', lineHeight: 18 },
  insightPairRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  insightCard: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3
  },
  insightTagText: { fontSize: 11, fontWeight: '800', color: '#059669', textTransform: 'uppercase' },
  insightSubjText: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  insightPctText: { fontSize: 12, fontWeight: '700' },
  improvementList: {
    backgroundColor: '#fff1f2',
    borderRadius: 10,
    padding: 10,
    gap: 6
  },
  improvementListTitle: { fontSize: 12, fontWeight: '800', color: '#be123c' },
  improvementItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniDot: { width: 6, height: 6, borderRadius: 3 },
  improvementItemText: { fontSize: 12, fontWeight: '600', color: '#881337' },
  subjectCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12
  },
  subjCardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  subjName: { fontSize: 16, fontWeight: '800' },
  subjQuestionsSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  classBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  classBadgeText: { fontSize: 11, fontWeight: '800' },
  progressBarWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  progressBarBg: { flex: 1, height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  progressPctText: { fontSize: 13, fontWeight: '900', minWidth: 44, textAlign: 'right' },
  subjMetricsContainer: { gap: 8 },
  subjMetricsRow: { flexDirection: 'row', gap: 6 },
  subjMetricBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  subjMetricVal: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  subjMetricLbl: { fontSize: 10, fontWeight: '600', color: '#64748b', marginTop: 1 },
  filterPillsRow: { gap: 8, marginBottom: 12 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f1f5f9'
  },
  filterPillActive: { backgroundColor: '#0284c7' },
  filterPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterPillTextActive: { color: '#ffffff' },
  emptyChapterWrap: { paddingVertical: 20, alignItems: 'center' },
  emptyChapterText: { fontSize: 12, color: '#64748b', textAlign: 'center' },
  chapterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 10
  },
  chapterMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  chapterSubjTag: { fontSize: 10, fontWeight: '800', color: '#0284c7', textTransform: 'uppercase' },
  miniClassBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  miniClassBadgeText: { fontSize: 10, fontWeight: '800' },
  chapterName: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  chapterSubText: { fontSize: 11, color: '#64748b', marginTop: 2 },
  chapPracticeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe'
  },
  chapPracticeBtnText: { fontSize: 11, fontWeight: '700', color: '#0284c7' },
  trendRow: { gap: 10, paddingVertical: 4 },
  trendCard: {
    backgroundColor: '#faf5ff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e9d5ff',
    padding: 12,
    minWidth: 120,
    gap: 4
  },
  trendDate: { fontSize: 11, fontWeight: '700', color: '#7c3aed' },
  trendScore: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  trendAccBadge: {
    backgroundColor: '#f3e8ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start'
  },
  trendAccText: { fontSize: 10, fontWeight: '800', color: '#7c3aed' },
  trendTitle: { fontSize: 10, color: '#64748b', marginTop: 2 },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 10
  },
  historyTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  historyMeta: { fontSize: 11, color: '#64748b', marginTop: 2 },
  scorecardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe'
  },
  scorecardBtnText: { fontSize: 12, fontWeight: '700', color: '#0284c7' }
});
