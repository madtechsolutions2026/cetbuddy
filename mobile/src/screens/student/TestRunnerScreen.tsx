import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  BackHandler,
  Alert
} from 'react-native';
import {
  ArrowLeft,
  Clock,
  Flag,
  Bookmark,
  Grid,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Send,
  X
} from 'lucide-react-native';
import { API, ApiError } from '../../services/api';
import { Question } from '../../types';

interface Props {
  testId: number | string;
  onFinish: (attemptId: number | string) => void;
  onExit: () => void;
}

export const TestRunnerScreen: React.FC<Props> = ({ testId, onFinish, onExit }) => {
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [testMeta, setTestMeta] = useState<{ title: string; duration_minutes: number; category?: string }>({
    title: 'Loading Test...',
    duration_minutes: 180
  });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [markedReview, setMarkedReview] = useState<Record<number, boolean>>({});
  const [bookmarkedMap, setBookmarkedMap] = useState<Record<number, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [initialDurationSeconds, setInitialDurationSeconds] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [paletteVisible, setPaletteVisible] = useState(false);

  const [confirmSubmitVisible, setConfirmSubmitVisible] = useState(false);
  const [confirmExitVisible, setConfirmExitVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResultState, setSubmittedResultState] = useState<{
    visible: boolean;
    message: string;
    attemptId: number | string;
  } | null>(null);

  const questionStartRef = useRef<number>(Date.now());
  const timeSpentMapRef = useRef<Record<number, number>>({});
  const autoSubmittedRef = useRef(false);

  const startSession = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await API.startTest(testId);
      if (!res.success) {
        setLoadError(res.message || 'Unable to start test.');
        return;
      }

      const aid = res.attempt_id || res.attempt?.id;
      const qs: Question[] = res.questions || [];
      const remSec = Number(res.test?.remaining_seconds ?? res.attempt?.remaining_seconds ?? (res.test?.duration_minutes || 60) * 60);
      const totalSec = Number((res.test?.duration_minutes || 60) * 60);

      setAttemptId(aid);
      setTestMeta({
        title: res.test?.title || 'EAPCET Test',
        duration_minutes: Number(res.test?.duration_minutes || 60),
        category: res.test?.category
      });
      setQuestions(qs);
      setRemainingSeconds(Math.max(0, remSec));
      setInitialDurationSeconds(Math.max(remSec, totalSec));

      const ansInit: Record<number, string> = {};
      const revInit: Record<number, boolean> = {};
      if (Array.isArray(res.saved_answers)) {
        res.saved_answers.forEach((sa: any) => {
          const qIdNum = Number(sa.question_id);
          if (sa.selected_option) ansInit[qIdNum] = String(sa.selected_option).toUpperCase();
          if (sa.is_marked_for_review) revInit[qIdNum] = true;
          if (sa.time_spent_seconds) timeSpentMapRef.current[qIdNum] = Number(sa.time_spent_seconds);
        });
      } else if (res.saved_answers_map && typeof res.saved_answers_map === 'object') {
        Object.entries(res.saved_answers_map).forEach(([k, v]) => {
          if (v) ansInit[Number(k)] = String(v).toUpperCase();
        });
      }
      setAnswers(ansInit);
      setMarkedReview(revInit);

      const startIdx = Math.min(
        Math.max(0, Number(res.attempt?.current_question_index || 0)),
        Math.max(0, qs.length - 1)
      );
      setCurrentIdx(startIdx);
      questionStartRef.current = Date.now();
    } catch (err: any) {
      setLoadError(err?.message || 'Network error while loading test.');
    } finally {
      setLoading(false);
    }
  }, [testId]);

  useEffect(() => {
    startSession();
  }, [startSession]);

  const recordCurrentQuestionTime = useCallback(() => {
    const q = questions[currentIdx];
    if (!q) return 0;
    const qId = Number(q.id);
    const delta = Math.max(0, Math.round((Date.now() - questionStartRef.current) / 1000));
    const total = (timeSpentMapRef.current[qId] || 0) + delta;
    timeSpentMapRef.current[qId] = total;
    questionStartRef.current = Date.now();
    return total;
  }, [questions, currentIdx]);

  const performSubmit = useCallback(
    async (isAuto = false) => {
      if (!attemptId || submitting) return;
      recordCurrentQuestionTime();
      setSubmitting(true);
      setSubmitError(null);

      try {
        const computedTaken = Math.max(1, initialDurationSeconds - remainingSeconds);
        const res = await API.submitTest(attemptId, {
          answers,
          time_taken_seconds: computedTaken
        });
        if (res.success) {
          setConfirmSubmitVisible(false);
          setSubmittedResultState({
            visible: true,
            message: isAuto
              ? 'Time expired. Your answers have been saved and evaluated.'
              : 'Your test has been submitted and evaluated successfully.',
            attemptId
          });
        } else {
          setSubmitError(res.message || 'Submission failed. Please retry.');
        }
      } catch (err: any) {
        if (err instanceof ApiError && err.status === 409 && err.data?.already_submitted) {
          setConfirmSubmitVisible(false);
          setSubmittedResultState({
            visible: true,
            message: 'This test attempt was already submitted.',
            attemptId
          });
        } else {
          setSubmitError(err?.message || 'Network error while submitting test. Your answers are preserved — tap Retry.');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, submitting, recordCurrentQuestionTime, initialDurationSeconds, remainingSeconds, answers]
  );

  // Countdown Timer
  useEffect(() => {
    if (loading || !attemptId || submittedResultState?.visible) return;
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        performSubmit(true);
      }
      return;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, attemptId, remainingSeconds, submittedResultState?.visible, performSubmit]);

  // Android Hardware Back Protection
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (submittedResultState?.visible) return true;
      setConfirmExitVisible(true);
      return true;
    });
    return () => sub.remove();
  }, [submittedResultState?.visible]);

  const currentQuestion = questions[currentIdx];

  const persistAnswer = async (
    qId: number,
    selectedOpt: string | null,
    marked: boolean,
    idxForResume: number
  ) => {
    if (!attemptId) return;
    const spent = recordCurrentQuestionTime();
    setSaveStatus('saving');
    try {
      await API.saveAnswer(attemptId, {
        question_id: qId,
        selected_option: selectedOpt,
        is_marked_for_review: marked,
        current_question_index: idxForResume,
        time_spent_seconds: spent
      });
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  const handleSelectOption = (optionKey: 'A' | 'B' | 'C' | 'D') => {
    if (!currentQuestion) return;
    const qId = Number(currentQuestion.id);
    const nextAnswers = { ...answers, [qId]: optionKey };
    setAnswers(nextAnswers);
    persistAnswer(qId, optionKey, Boolean(markedReview[qId]), currentIdx);
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    const qId = Number(currentQuestion.id);
    const nextAnswers = { ...answers };
    delete nextAnswers[qId];
    setAnswers(nextAnswers);
    persistAnswer(qId, null, Boolean(markedReview[qId]), currentIdx);
  };

  const handleToggleReview = () => {
    if (!currentQuestion) return;
    const qId = Number(currentQuestion.id);
    const nextMarked = !markedReview[qId];
    setMarkedReview((prev) => ({ ...prev, [qId]: nextMarked }));
    persistAnswer(qId, answers[qId] || null, nextMarked, currentIdx);
  };

  const handleBookmarkQuestion = async () => {
    if (!currentQuestion) return;
    const qId = Number(currentQuestion.id);
    try {
      const res = await API.toggleBookmark({ question_id: qId });
      if (res.success) {
        setBookmarkedMap((prev) => ({ ...prev, [qId]: Boolean(res.is_bookmarked) }));
      }
    } catch {
      Alert.alert('Error', 'Unable to bookmark question right now.');
    }
  };

  const goToIndex = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    recordCurrentQuestionTime();
    setCurrentIdx(targetIdx);
    questionStartRef.current = Date.now();
    const targetQ = questions[targetIdx];
    if (targetQ && attemptId) {
      API.saveAnswer(attemptId, {
        question_id: targetQ.id,
        selected_option: answers[Number(targetQ.id)] || null,
        is_marked_for_review: Boolean(markedReview[Number(targetQ.id)]),
        current_question_index: targetIdx
      }).catch(() => {});
    }
  };

  const formatTimer = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = sec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  };

  const answeredCount = Object.keys(answers).filter((k) => Boolean(answers[Number(k)])).length;
  const markedCount = Object.keys(markedReview).filter((k) => Boolean(markedReview[Number(k)])).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Preparing test environment...</Text>
      </View>
    );
  }

  if (loadError || questions.length === 0) {
    return (
      <View style={styles.center}>
        <AlertTriangle size={42} color="#ef4444" />
        <Text style={styles.errorTitle}>Unable to Start Test</Text>
        <Text style={styles.errorSub}>{loadError || 'No questions were returned for this test.'}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={styles.backFallbackBtn} onPress={onExit}>
            <Text style={styles.backFallbackText}>Go Back</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.retryBtn} onPress={startSession}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const curQId = Number(currentQuestion.id);
  const selectedOpt = answers[curQId] || null;
  const isMarked = Boolean(markedReview[curQId]);
  const isBookmarked = Boolean(bookmarkedMap[curQId]);

  const optionsList: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }> = [
    { key: 'A', text: currentQuestion.option_a },
    { key: 'B', text: currentQuestion.option_b },
    { key: 'C', text: currentQuestion.option_c },
    { key: 'D', text: currentQuestion.option_d }
  ];

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setConfirmExitVisible(true)}>
          <ArrowLeft size={20} color="#0f172a" />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.testTitle} numberOfLines={1}>{testMeta.title}</Text>
          <Text style={styles.saveText}>
            {saveStatus === 'saving'
              ? 'Saving answer...'
              : saveStatus === 'saved'
              ? 'Progress auto-saved'
              : saveStatus === 'error'
              ? 'Save pending (will submit together)'
              : `Question ${currentIdx + 1} of ${questions.length}`}
          </Text>
        </View>

        <View style={[styles.timerPill, remainingSeconds < 300 && styles.timerPillUrgent]}>
          <Clock size={14} color={remainingSeconds < 300 ? '#dc2626' : '#0284c7'} />
          <Text style={[styles.timerText, remainingSeconds < 300 && styles.timerTextUrgent]}>
            {formatTimer(remainingSeconds)}
          </Text>
        </View>

        <TouchableOpacity style={styles.paletteTrigger} onPress={() => setPaletteVisible(true)}>
          <Grid size={19} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {/* Question Meta Strip */}
      <View style={styles.metaStrip}>
        <View style={styles.subjPill}>
          <Text style={styles.subjPillText}>{currentQuestion.subject_name || 'MPC'}</Text>
        </View>
        {currentQuestion.chapter_name ? (
          <Text style={styles.chapterName} numberOfLines={1}>
            {currentQuestion.chapter_name}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10, marginLeft: 'auto' }}>
          <TouchableOpacity onPress={handleBookmarkQuestion} style={styles.miniAction}>
            <Bookmark
              size={17}
              color={isBookmarked ? '#0284c7' : '#64748b'}
              fill={isBookmarked ? '#0284c7' : 'none'}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleToggleReview} style={styles.miniAction}>
            <Flag
              size={17}
              color={isMarked ? '#d97706' : '#64748b'}
              fill={isMarked ? '#d97706' : 'none'}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Question & Options */}
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={styles.qCounter}>Question {currentIdx + 1} / {questions.length}</Text>
        <Text style={styles.qText}>{currentQuestion.question_text}</Text>

        <View style={styles.optionsList}>
          {optionsList.map((opt) => {
            const active = selectedOpt === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.optionCard, active && styles.optionCardSelected]}
                activeOpacity={0.8}
                onPress={() => handleSelectOption(opt.key)}
              >
                <View style={[styles.optCircle, active && styles.optCircleSelected]}>
                  <Text style={[styles.optLetter, active && styles.optLetterSelected]}>{opt.key}</Text>
                </View>
                <Text style={[styles.optText, active && styles.optTextSelected]}>{opt.text}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.helperActions}>
          {selectedOpt ? (
            <TouchableOpacity style={styles.clearBtn} onPress={handleClearResponse}>
              <Text style={styles.clearBtnText}>Clear Response</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={[styles.reviewBtn, isMarked && styles.reviewBtnActive]}
            onPress={handleToggleReview}
          >
            <Flag size={14} color={isMarked ? '#ffffff' : '#d97706'} />
            <Text style={[styles.reviewBtnText, isMarked && styles.reviewBtnTextActive]}>
              {isMarked ? 'Marked for Review' : 'Mark for Review'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Footer Navigation + Submit Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.navBtn, currentIdx === 0 && styles.navBtnDisabled]}
          disabled={currentIdx === 0}
          onPress={() => goToIndex(currentIdx - 1)}
        >
          <ChevronLeft size={18} color={currentIdx === 0 ? '#94a3b8' : '#0f172a'} />
          <Text style={[styles.navBtnText, currentIdx === 0 && styles.navBtnTextDisabled]}>Prev</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.submitBtn}
          onPress={() => {
            setSubmitError(null);
            setConfirmSubmitVisible(true);
          }}
        >
          <Send size={15} color="#ffffff" />
          <Text style={styles.submitBtnText}>Submit Test</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navBtn, currentIdx >= questions.length - 1 && styles.navBtnDisabled]}
          disabled={currentIdx >= questions.length - 1}
          onPress={() => goToIndex(currentIdx + 1)}
        >
          <Text style={[styles.navBtnText, currentIdx >= questions.length - 1 && styles.navBtnTextDisabled]}>
            Next
          </Text>
          <ChevronRight size={18} color={currentIdx >= questions.length - 1 ? '#94a3b8' : '#0f172a'} />
        </TouchableOpacity>
      </View>

      {/* Question Palette Modal */}
      <Modal visible={paletteVisible} transparent animationType="slide" onRequestClose={() => setPaletteVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.paletteSheet}>
            <View style={styles.paletteHeader}>
              <Text style={styles.paletteTitle}>Question Palette</Text>
              <TouchableOpacity onPress={() => setPaletteVisible(false)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <View style={styles.legendRow}>
              <Text style={styles.legendItem}>Answered: {answeredCount}</Text>
              <Text style={styles.legendItem}>Review: {markedCount}</Text>
              <Text style={styles.legendItem}>Left: {unansweredCount}</Text>
            </View>
            <ScrollView contentContainerStyle={styles.gridWrap}>
              {questions.map((q, idx) => {
                const qId = Number(q.id);
                const isAns = Boolean(answers[qId]);
                const isRev = Boolean(markedReview[qId]);
                const isCur = idx === currentIdx;
                return (
                  <TouchableOpacity
                    key={String(q.id)}
                    style={[
                      styles.gridCell,
                      isAns && styles.gridCellAns,
                      isRev && styles.gridCellRev,
                      isCur && styles.gridCellCur
                    ]}
                    onPress={() => {
                      setPaletteVisible(false);
                      goToIndex(idx);
                    }}
                  >
                    <Text
                      style={[
                        styles.gridText,
                        (isAns || isRev) && { color: '#ffffff' }
                      ]}
                    >
                      {idx + 1}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Submit Confirmation Modal */}
      <Modal visible={confirmSubmitVisible} transparent animationType="fade" onRequestClose={() => !submitting && setConfirmSubmitVisible(false)}>
        <View style={styles.modalBackdropCenter}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Submit Test</Text>
            <Text style={styles.confirmMsg}>Are you sure you want to submit your test?</Text>

            <View style={styles.statSummaryBox}>
              <Text style={styles.statSummaryLine}>Total Questions: {questions.length}</Text>
              <Text style={styles.statSummaryLine}>Answered: {answeredCount}</Text>
              <Text style={styles.statSummaryLine}>Marked for Review: {markedCount}</Text>
              <Text style={styles.statSummaryLine}>Unanswered: {unansweredCount}</Text>
            </View>

            {submitError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{submitError}</Text>
              </View>
            ) : null}

            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                disabled={submitting}
                onPress={() => setConfirmSubmitVisible(false)}
              >
                <Text style={styles.cancelModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmModalBtn, submitting && { opacity: 0.7 }]}
                disabled={submitting}
                onPress={() => performSubmit(false)}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmModalText}>
                    {submitError ? 'Retry Submit' : 'Yes, Submit Test'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Exit Confirmation Modal */}
      <Modal visible={confirmExitVisible} transparent animationType="fade" onRequestClose={() => setConfirmExitVisible(false)}>
        <View style={styles.modalBackdropCenter}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Pause & Exit Test?</Text>
            <Text style={styles.confirmMsg}>
              Your answered questions are saved automatically. You can resume this attempt until the timer expires.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setConfirmExitVisible(false)}>
                <Text style={styles.cancelModalText}>Continue Test</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmModalBtn, { backgroundColor: '#475569' }]}
                onPress={() => {
                  setConfirmExitVisible(false);
                  onExit();
                }}
              >
                <Text style={styles.confirmModalText}>Exit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Confirmed Submission Success Modal */}
      <Modal visible={Boolean(submittedResultState?.visible)} transparent animationType="fade">
        <View style={styles.modalBackdropCenter}>
          <View style={styles.confirmCard}>
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <CheckCircle2 size={44} color="#10b981" />
            </View>
            <Text style={[styles.confirmTitle, { textAlign: 'center' }]}>Submission Confirmed</Text>
            <Text style={[styles.confirmMsg, { textAlign: 'center' }]}>
              {submittedResultState?.message}
            </Text>
            <TouchableOpacity
              style={[styles.confirmModalBtn, { width: '100%', backgroundColor: '#10b981' }]}
              onPress={() => {
                const idToOpen = submittedResultState!.attemptId;
                setSubmittedResultState(null);
                onFinish(idToOpen);
              }}
            >
              <Text style={styles.confirmModalText}>View Detailed Result</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  loadingText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
  errorTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  errorSub: { fontSize: 13, color: '#64748b', textAlign: 'center', marginBottom: 8 },
  backFallbackBtn: { backgroundColor: '#e2e8f0', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  backFallbackText: { color: '#0f172a', fontWeight: '700' },
  retryBtn: { backgroundColor: '#0284c7', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  retryText: { color: '#ffffff', fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  testTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  saveText: { fontSize: 11, color: '#64748b', marginTop: 1 },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10
  },
  timerPillUrgent: { backgroundColor: '#fee2e2' },
  timerText: { fontSize: 13, fontWeight: '800', color: '#0284c7' },
  timerTextUrgent: { color: '#dc2626' },
  paletteTrigger: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8
  },
  subjPill: { backgroundColor: '#e0f2fe', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 6 },
  subjPillText: { fontSize: 11, fontWeight: '800', color: '#0284c7' },
  chapterName: { fontSize: 12, color: '#475569', flexShrink: 1 },
  miniAction: { padding: 4 },
  body: { flex: 1 },
  bodyContent: { padding: 16, paddingBottom: 32 },
  qCounter: { fontSize: 12, fontWeight: '800', color: '#64748b', marginBottom: 8 },
  qText: { fontSize: 16, fontWeight: '700', color: '#0f172a', lineHeight: 24, marginBottom: 18 },
  optionsList: { gap: 10 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    gap: 12
  },
  optionCardSelected: { borderColor: '#0284c7', backgroundColor: '#f0f9ff' },
  optCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  optCircleSelected: { backgroundColor: '#0284c7' },
  optLetter: { fontSize: 13, fontWeight: '800', color: '#475569' },
  optLetterSelected: { color: '#ffffff' },
  optText: { flex: 1, fontSize: 14, color: '#1e293b', lineHeight: 20 },
  optTextSelected: { fontWeight: '700', color: '#0f172a' },
  helperActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  clearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#f1f5f9'
  },
  clearBtnText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#fef3c7'
  },
  reviewBtnActive: { backgroundColor: '#d97706' },
  reviewBtnText: { fontSize: 12, fontWeight: '700', color: '#b45309' },
  reviewBtnTextActive: { color: '#ffffff' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 10
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10
  },
  navBtnDisabled: { opacity: 0.45 },
  navBtnText: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  navBtnTextDisabled: { color: '#94a3b8' },
  submitBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10b981',
    paddingVertical: 11,
    borderRadius: 12
  },
  submitBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  paletteSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    maxHeight: '72%'
  },
  paletteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  paletteTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  legendItem: { fontSize: 12, fontWeight: '700', color: '#475569' },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 20 },
  gridCell: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  gridCellAns: { backgroundColor: '#10b981', borderColor: '#10b981' },
  gridCellRev: { backgroundColor: '#d97706', borderColor: '#d97706' },
  gridCellCur: { borderWidth: 2.5, borderColor: '#0284c7' },
  gridText: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  modalBackdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  confirmCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20
  },
  confirmTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  confirmMsg: { fontSize: 14, color: '#475569', lineHeight: 20, marginBottom: 14 },
  statSummaryBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  statSummaryLine: { fontSize: 13, fontWeight: '600', color: '#334155' },
  errorBanner: { backgroundColor: '#fee2e2', borderRadius: 10, padding: 10, marginBottom: 12 },
  errorBannerText: { fontSize: 12, color: '#b91c1c', fontWeight: '600' },
  confirmActions: { flexDirection: 'row', gap: 10 },
  cancelModalBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9'
  },
  cancelModalText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  confirmModalBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0284c7'
  },
  confirmModalText: { fontSize: 14, fontWeight: '800', color: '#ffffff' }
});
