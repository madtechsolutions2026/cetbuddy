import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator
} from 'react-native';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Clock,
  Target,
  Award,
  BarChart3,
  AlertCircle,
  ShieldAlert,
  BookOpen
} from 'lucide-react-native';
import { API } from '../../services/api';
import { Question, SubjectBreakdown } from '../../types';

interface Props {
  attemptId: number | string;
  initialResult?: any;
  mode?: 'test' | 'exam' | 'institute_exam';
  onBack: () => void;
}

type QuestionFilter = 'ALL' | 'CORRECT' | 'WRONG' | 'UNATTEMPTED';

export const TestResultScreen: React.FC<Props> = ({
  attemptId,
  initialResult,
  mode = 'test',
  onBack
}) => {
  const [summary, setSummary] = useState<any>(initialResult || null);
  const [questions, setQuestions] = useState<Question[]>(initialResult?.questions || []);
  const [filter, setFilter] = useState<QuestionFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (mode === 'exam' || mode === 'institute_exam') {
        const res = await API.getParticipantExamResult(attemptId);
        if (res.success) {
          setSummary(res.summary || initialResult || {});
          setQuestions(res.questions || []);
        } else if (initialResult) {
          setSummary(initialResult);
          if (Array.isArray(initialResult.questions)) {
            setQuestions(initialResult.questions);
          }
        } else {
          setError(res.message || 'Unable to load examination results.');
        }
      } else {
        const res = await API.getTestResults(attemptId);
        if (res.success) {
          setSummary(res.summary || initialResult || {});
          setQuestions(res.questions || []);
        } else {
          setError(res.message || 'Unable to load result breakdown.');
        }
      }
    } catch (err: any) {
      if (initialResult) {
        setSummary(initialResult);
        if (Array.isArray(initialResult.questions)) {
          setQuestions(initialResult.questions);
        }
      } else {
        setError(err?.message || 'Unable to load test result.');
      }
    } finally {
      setLoading(false);
    }
  }, [attemptId, mode, initialResult]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const formatDuration = (secs?: number) => {
    const s = Math.max(0, Number(secs || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}h ${m}m ${rem}s`;
    if (m > 0) return `${m}m ${rem}s`;
    return `${rem}s`;
  };

  const getClassificationStyle = (label?: string) => {
    const l = String(label || '');
    if (l === 'Strong') return { bg: '#d1fae5', text: '#059669' };
    if (l === 'Good') return { bg: '#e0f2fe', text: '#0284c7' };
    if (l === 'Needs Improvement') return { bg: '#fef3c7', text: '#b45309' };
    if (l === 'Weak') return { bg: '#fee2e2', text: '#dc2626' };
    return { bg: '#f1f5f9', text: '#64748b' };
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Generating performance analysis...</Text>
      </View>
    );
  }

  if (error || !summary) {
    return (
      <View style={styles.center}>
        <AlertCircle size={42} color="#ef4444" />
        <Text style={styles.errorTitle}>Result Unavailable</Text>
        <Text style={styles.errorSub}>{error || 'Could not locate result summary.'}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={onBack}>
            <Text style={styles.secondaryBtnText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryBtn} onPress={loadResults}>
            <Text style={styles.primaryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const totalQ = Number(summary.total_questions || 0);
  const attemptedQ = Number(summary.attempted_questions ?? (Number(summary.correct_count || 0) + Number(summary.wrong_count || 0)));
  const correctQ = Number(summary.correct_count || 0);
  const wrongQ = Number(summary.wrong_count || 0);
  const unansweredQ = Number(summary.unanswered_count ?? Math.max(0, totalQ - attemptedQ));
  const score = Number(summary.score || 0);
  const totalMarks = Number(summary.total_marks || totalQ);
  const accuracyPct = Number(summary.accuracy_percentage || 0);
  const timeTaken = Number(summary.time_taken_seconds || 0);
  const subjectBreakdown: SubjectBreakdown[] = Array.isArray(summary.subject_breakdown)
    ? summary.subject_breakdown
    : [];

  const filteredQuestions = questions.filter((q) => {
    const sel = q.student_selected_option;
    if (filter === 'UNATTEMPTED') return !sel;
    if (filter === 'CORRECT') return Boolean(sel && q.is_correct);
    if (filter === 'WRONG') return Boolean(sel && !q.is_correct);
    return true;
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {summary.test_title || (mode === 'exam' ? 'Institute Exam Result' : 'Test Scorecard')}
          </Text>
          <Text style={styles.headerSub}>Verified Answer Key & Subject Analytics</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Auto-Submitted 3-Strike Warning Banner */}
        {Boolean(summary.auto_submitted) && (
          <View style={styles.autoSubmittedBanner}>
            <ShieldAlert size={22} color="#b91c1c" />
            <View style={{ flex: 1 }}>
              <Text style={styles.autoSubmittedTitle}>Automatically Submitted Exam</Text>
              <Text style={styles.autoSubmittedSub}>
                {summary.submission_reason || 'Automatically submitted after 3 screen-focus violations.'}
              </Text>
            </View>
          </View>
        )}

        {/* Hero Score Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>Total Score</Text>
              <Text style={styles.heroScore}>
                {score} <Text style={styles.heroOutOf}>/ {totalMarks}</Text>
              </Text>
            </View>
            <View style={styles.accBadge}>
              <Target size={16} color="#059669" />
              <Text style={styles.accText}>{accuracyPct.toFixed(1)}% Accuracy</Text>
            </View>
          </View>

          <View style={styles.statGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{totalQ}</Text>
              <Text style={styles.statLabel}>Total Qs</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{attemptedQ}</Text>
              <Text style={styles.statLabel}>Attempted</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: '#059669' }]}>{correctQ}</Text>
              <Text style={styles.statLabel}>Correct</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: '#dc2626' }]}>{wrongQ}</Text>
              <Text style={styles.statLabel}>Incorrect</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: '#64748b' }]}>{unansweredQ}</Text>
              <Text style={styles.statLabel}>Skipped</Text>
            </View>
            <View style={styles.statBox}>
              <Clock size={14} color="#0284c7" style={{ marginBottom: 2 }} />
              <Text style={[styles.statNum, { fontSize: 13 }]}>{formatDuration(timeTaken)}</Text>
              <Text style={styles.statLabel}>Time Taken</Text>
            </View>
          </View>
        </View>

        {/* Subject-Wise Performance */}
        <View style={styles.sectionHeader}>
          <BarChart3 size={18} color="#0284c7" />
          <Text style={styles.sectionTitle}>Subject-Wise Performance</Text>
        </View>

        {subjectBreakdown.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No subject breakdown recorded for this attempt.</Text>
          </View>
        ) : (
          subjectBreakdown.map((subj, idx) => {
            const clsStyle = getClassificationStyle(subj.classification);
            const subjAcc = Math.min(100, Math.max(0, Number(subj.accuracy_percentage || 0)));
            const correctSubj = subj.correct_answers ?? subj.correct_count ?? 0;
            const wrongSubj = subj.incorrect_answers ?? subj.wrong_count ?? 0;
            const attemptedSubj = subj.attempted_questions ?? subj.attempted_count ?? 0;
            const marksSubj = subj.marks_obtained ?? correctSubj;

            return (
              <View key={String(subj.subject_id || idx)} style={styles.subjectCard}>
                <View style={styles.subjectTop}>
                  <Text style={styles.subjectName}>{subj.subject_name}</Text>
                  <View style={[styles.classPill, { backgroundColor: clsStyle.bg }]}>
                    <Text style={[styles.classPillText, { color: clsStyle.text }]}>
                      {subj.classification || 'Not enough data'}
                    </Text>
                  </View>
                </View>

                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${subjAcc}%` }]} />
                </View>

                <View style={styles.subjMetricsRow}>
                  <Text style={styles.subjMetric}>Marks: {marksSubj}/{subj.total_questions}</Text>
                  <Text style={styles.subjMetric}>Attempted: {attemptedSubj}</Text>
                  <Text style={[styles.subjMetric, { color: '#059669' }]}>Correct: {correctSubj}</Text>
                  <Text style={[styles.subjMetric, { color: '#dc2626' }]}>Wrong: {wrongSubj}</Text>
                  <Text style={[styles.subjMetric, { color: '#0284c7', fontWeight: '800' }]}>
                    {subjAcc.toFixed(1)}%
                  </Text>
                </View>
              </View>
            );
          })
        )}

        {/* Detailed Question Review */}
        {questions.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 10 }]}>
              <Award size={18} color="#0284c7" />
              <Text style={styles.sectionTitle}>Answer Key & Explanations</Text>
            </View>

            <View style={styles.filterRow}>
              {(['ALL', 'CORRECT', 'WRONG', 'UNATTEMPTED'] as QuestionFilter[]).map((f) => (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterPill, filter === f && styles.filterPillActive]}
                  onPress={() => setFilter(f)}
                >
                  <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                    {f}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {filteredQuestions.map((q, idx) => {
              const selected = q.student_selected_option;
              const isCorrect = Boolean(selected && q.is_correct);
              const isUnanswered = !selected;

              return (
                <View key={String(q.id)} style={styles.qCard}>
                  <View style={styles.qCardHeader}>
                    <Text style={styles.qNum}>Q{idx + 1} • {q.subject_name || 'MPC'}</Text>
                    <View style={styles.qStatusRow}>
                      {isUnanswered ? (
                        <MinusCircle size={15} color="#64748b" />
                      ) : isCorrect ? (
                        <CheckCircle2 size={15} color="#059669" />
                      ) : (
                        <XCircle size={15} color="#dc2626" />
                      )}
                      <Text
                        style={[
                          styles.qStatusText,
                          isUnanswered
                            ? { color: '#64748b' }
                            : isCorrect
                            ? { color: '#059669' }
                            : { color: '#dc2626' }
                        ]}
                      >
                        {isUnanswered ? 'Skipped' : isCorrect ? 'Correct' : 'Incorrect'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.qText}>{q.question_text}</Text>

                  {/* All 4 Options Display */}
                  <View style={styles.optionsWrap}>
                    {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                      const optVal = q[`option_${optKey.toLowerCase()}` as keyof Question] as string;
                      if (!optVal) return null;
                      const isThisCorrect = q.correct_option === optKey;
                      const isThisStudentChoice = selected === optKey;

                      let optCardStyle = styles.optItem;
                      let optTextColor = '#334155';
                      let badgeLabel = null;

                      if (isThisCorrect) {
                        optCardStyle = styles.optItemCorrect;
                        optTextColor = '#065f46';
                        badgeLabel = isThisStudentChoice ? 'Your Answer ✓ Correct' : 'Correct Answer ✓';
                      } else if (isThisStudentChoice && !isThisCorrect) {
                        optCardStyle = styles.optItemWrong;
                        optTextColor = '#991b1b';
                        badgeLabel = 'Your Answer ✗ Incorrect';
                      }

                      return (
                        <View key={optKey} style={optCardStyle}>
                          <View
                            style={[
                              styles.optLetterBox,
                              isThisCorrect && styles.optLetterBoxCorrect,
                              isThisStudentChoice && !isThisCorrect && styles.optLetterBoxWrong
                            ]}
                          >
                            <Text
                              style={[
                                styles.optLetterText,
                                isThisCorrect && { color: '#ffffff' },
                                isThisStudentChoice && !isThisCorrect && { color: '#ffffff' }
                              ]}
                            >
                              {optKey}
                            </Text>
                          </View>
                          <Text style={[styles.optBodyText, { color: optTextColor }]}>{optVal}</Text>
                          {badgeLabel && (
                            <View
                              style={[
                                styles.choiceBadge,
                                isThisCorrect ? styles.choiceBadgeCorrect : styles.choiceBadgeWrong
                              ]}
                            >
                              <Text
                                style={[
                                  styles.choiceBadgeText,
                                  isThisCorrect ? { color: '#065f46' } : { color: '#991b1b' }
                                ]}
                              >
                                {badgeLabel}
                              </Text>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.ansRow}>
                    <Text
                      style={[
                        styles.ansChip,
                        isUnanswered
                          ? { color: '#64748b' }
                          : isCorrect
                          ? { color: '#059669', borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' }
                          : { color: '#dc2626', borderColor: '#fecaca', backgroundColor: '#fef2f2' }
                      ]}
                    >
                      Your Answer: <Text style={{ fontWeight: '800' }}>{selected || 'Skipped'}</Text>
                    </Text>
                    <Text style={[styles.ansChip, { color: '#059669', borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' }]}>
                      Verified Key: <Text style={{ fontWeight: '800' }}>{q.correct_option}</Text>
                    </Text>
                  </View>

                  <View style={styles.explBox}>
                    <View style={styles.explHeader}>
                      <BookOpen size={14} color="#0284c7" />
                      <Text style={styles.explLabel}>Explanation &amp; Solution</Text>
                    </View>
                    <Text style={styles.explText}>
                      {q.explanation && String(q.explanation).trim()
                        ? String(q.explanation).trim()
                        : 'Explanation not provided'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </>
        )}

        <TouchableOpacity style={styles.doneBtn} onPress={onBack}>
          <Text style={styles.doneBtnText}>Done</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  loadingText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
  errorTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  errorSub: { fontSize: 13, color: '#64748b', textAlign: 'center', marginBottom: 8 },
  primaryBtn: { backgroundColor: '#0284c7', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  primaryBtnText: { color: '#ffffff', fontWeight: '700' },
  secondaryBtn: { backgroundColor: '#e2e8f0', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  secondaryBtnText: { color: '#0f172a', fontWeight: '700' },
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
  scrollContent: { padding: 16, paddingBottom: 40 },
  heroCard: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 18,
    marginBottom: 18
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  heroLabel: { fontSize: 12, color: '#94a3b8', fontWeight: '700' },
  heroScore: { fontSize: 32, fontWeight: '900', color: '#ffffff' },
  heroOutOf: { fontSize: 16, color: '#94a3b8', fontWeight: '700' },
  accBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#d1fae5',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20
  },
  accText: { fontSize: 12, fontWeight: '800', color: '#059669' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: {
    width: '31%',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  statNum: { fontSize: 16, fontWeight: '800', color: '#ffffff' },
  statLabel: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptyCard: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14
  },
  emptyText: { fontSize: 13, color: '#64748b' },
  subjectCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  subjectTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  subjectName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  classPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  classPillText: { fontSize: 11, fontWeight: '800' },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: '#e2e8f0', overflow: 'hidden', marginBottom: 10 },
  barFill: { height: '100%', backgroundColor: '#0284c7', borderRadius: 4 },
  subjMetricsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  subjMetric: { fontSize: 12, color: '#475569', fontWeight: '600' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  filterPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#e2e8f0' },
  filterPillActive: { backgroundColor: '#0284c7' },
  filterText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  filterTextActive: { color: '#ffffff' },
  qCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  qCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  qNum: { fontSize: 12, fontWeight: '800', color: '#0284c7' },
  qStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  qStatusText: { fontSize: 12, fontWeight: '800' },
  qText: { fontSize: 14, fontWeight: '600', color: '#0f172a', lineHeight: 20, marginBottom: 8 },
  autoSubmittedBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16
  },
  autoSubmittedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#991b1b'
  },
  autoSubmittedSub: {
    fontSize: 12,
    color: '#b91c1c',
    marginTop: 2,
    lineHeight: 17
  },
  optionsWrap: {
    marginTop: 6,
    marginBottom: 10,
    gap: 7
  },
  optItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  optItemCorrect: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    borderWidth: 1.5,
    borderColor: '#10b981'
  },
  optItemWrong: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#fef2f2',
    borderWidth: 1.5,
    borderColor: '#ef4444'
  },
  optLetterBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  optLetterBoxCorrect: {
    backgroundColor: '#059669'
  },
  optLetterBoxWrong: {
    backgroundColor: '#dc2626'
  },
  optLetterText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155'
  },
  optBodyText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500'
  },
  choiceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 6
  },
  choiceBadgeCorrect: {
    backgroundColor: '#d1fae5',
    borderWidth: 1,
    borderColor: '#6ee7b7'
  },
  choiceBadgeWrong: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5'
  },
  choiceBadgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  ansRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  ansChip: {
    fontSize: 12,
    color: '#475569',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc'
  },
  explBox: {
    backgroundColor: '#f0f9ff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bae6fd'
  },
  explHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4
  },
  explLabel: { fontSize: 12, fontWeight: '800', color: '#0284c7' },
  explText: { fontSize: 12, color: '#334155', lineHeight: 18 },
  doneBtn: {
    marginTop: 14,
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center'
  },
  doneBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' }
});
