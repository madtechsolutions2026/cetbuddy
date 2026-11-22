import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  AppState,
  BackHandler,
  Platform
} from 'react-native';
import {
  ArrowLeft,
  ShieldAlert,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  Grid,
  X
} from 'lucide-react-native';
import { API, ApiError } from '../../services/api';
import { Question } from '../../types';

interface Props {
  examCode: string;
  onFinish: (participantId: number | string, examResultPayload?: any) => void;
  onExit: () => void;
}

export const ProctoredExamScreen: React.FC<Props> = ({ examCode, onFinish, onExit }) => {
  const [participantId, setParticipantId] = useState<number | null>(null);
  const [examTitle, setExamTitle] = useState('Institute Examination');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [initialDurationSeconds, setInitialDurationSeconds] = useState(0);
  const [strikes, setStrikes] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lockedAlreadySubmitted, setLockedAlreadySubmitted] = useState<{
    message: string;
    score?: number;
  } | null>(null);

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [paletteVisible, setPaletteVisible] = useState(false);
  const [confirmExitVisible, setConfirmExitVisible] = useState(false);
  const [confirmSubmitVisible, setConfirmSubmitVisible] = useState(false);
  const [strikeAlertText, setStrikeAlertText] = useState<string | null>(null);
  const [strikeModal, setStrikeModal] = useState<{
    visible: boolean;
    strikeNumber: number;
    title: string;
    message: string;
    isFinal: boolean;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissionModal, setSubmissionModal] = useState<{
    visible: boolean;
    message: string;
    resultPayload: any;
    pid: number | string;
    isAutoSubmitted?: boolean;
  } | null>(null);

  const appStateRef = useRef(AppState.currentState);
  const autoSubmitLockRef = useRef(false);

  const joinSession = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setLockedAlreadySubmitted(null);
    try {
      const res = await API.joinExam(examCode);
      if (!res.success) {
        setLoadError(res.message || 'Unable to join exam.');
        return;
      }

      const pid = res.participant_id || res.participant?.id;
      const remSec = Number(
        res.exam?.remaining_seconds ?? res.participant?.remaining_seconds ?? (res.exam?.duration_minutes || 60) * 60
      );
      const totalSec = Number((res.exam?.duration_minutes || 60) * 60);

      setParticipantId(pid);
      setExamTitle(res.exam?.title || res.participant?.exam_title || 'Institute Examination');
      setQuestions(res.questions || []);
      setRemainingSeconds(Math.max(0, remSec));
      setInitialDurationSeconds(Math.max(remSec, totalSec));
      setStrikes(Number(res.participant?.violation_count || 0));

      const ansMap: Record<number, string> = {};
      if (Array.isArray(res.saved_answers)) {
        res.saved_answers.forEach((a: any) => {
          if (a.selected_option) ansMap[Number(a.question_id)] = String(a.selected_option).toUpperCase();
        });
      } else if (res.saved_answers_map && typeof res.saved_answers_map === 'object') {
        Object.entries(res.saved_answers_map).forEach(([k, v]) => {
          if (v) ansMap[Number(k)] = String(v).toUpperCase();
        });
      }
      setAnswers(ansMap);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409 && err.data?.already_submitted) {
        setLockedAlreadySubmitted({
          message: err.message || 'You have already submitted this examination.',
          score: err.data?.score
        });
      } else if (err instanceof ApiError && err.data?.expired) {
        setLockedAlreadySubmitted({
          message: err.message || 'Examination timer expired and your responses were submitted.'
        });
      } else {
        setLoadError(err?.message || 'Unable to join examination.');
      }
    } finally {
      setLoading(false);
    }
  }, [examCode]);

  useEffect(() => {
    joinSession();
  }, [joinSession]);

  const handleConfirmedSubmit = useCallback(
    async (isAutoTimeout = false) => {
      if (!participantId || submitting || submissionModal?.visible) return;
      setSubmitting(true);
      setSubmitError(null);

      try {
        const taken = Math.max(1, initialDurationSeconds - remainingSeconds);
        const res = await API.submitExam({
          participant_id: participantId,
          answers,
          time_taken_seconds: taken
        });

        if (res.success) {
          setConfirmSubmitVisible(false);
          setSubmissionModal({
            visible: true,
            message: isAutoTimeout
              ? 'Time expired. Your answers have been submitted and your teacher has been notified.'
              : res.message || 'Examination submitted successfully. Your teacher and institute have been notified.',
            resultPayload: {
              test_title: res.exam_title || examTitle,
              ...(res.result || {})
            },
            pid: participantId
          });
        } else {
          setSubmitError(res.message || 'Failed submitting exam. Tap Retry.');
        }
      } catch (err: any) {
        if (err instanceof ApiError && err.status === 409 && err.data?.already_submitted) {
          setConfirmSubmitVisible(false);
          setSubmissionModal({
            visible: true,
            message: 'This examination was already submitted.',
            resultPayload: {
              test_title: err.data?.exam_title || examTitle,
              ...(err.data?.result || {})
            },
            pid: participantId
          });
        } else {
          setSubmitError(err?.message || 'Network error submitting exam. Your answers are preserved — tap Retry.');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [participantId, submitting, submissionModal?.visible, initialDurationSeconds, remainingSeconds, answers, examTitle]
  );

  // Server-aligned countdown
  useEffect(() => {
    if (loading || !participantId || submissionModal?.visible || lockedAlreadySubmitted) return;
    if (remainingSeconds <= 0) {
      if (!autoSubmitLockRef.current) {
        autoSubmitLockRef.current = true;
        handleConfirmedSubmit(true);
      }
      return;
    }

    const t = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [loading, participantId, remainingSeconds, submissionModal?.visible, lockedAlreadySubmitted, handleConfirmedSubmit]);

  // AppState Proctoring Listener (3-Strike Rule)
  useEffect(() => {
    if (loading || !participantId || submissionModal?.visible || lockedAlreadySubmitted) return;

    const triggerViolation = async (eventType: string) => {
      try {
        const res = await API.reportViolation({
          participant_id: participantId,
          event_type: eventType,
          details: { timestamp: new Date().toISOString(), platform: Platform.OS }
        });
        if (res.success) {
          const strikeCount = Number(res.strikes ?? res.strike_count ?? 1);
          setStrikes(strikeCount);
          if (res.action === 'AUTO_SUBMIT' || res.auto_submitted || strikeCount >= 3) {
            setStrikeModal(null);
            setSubmissionModal({
              visible: true,
              message: res.message || 'Automatically submitted after 3 screen-focus violations.',
              resultPayload: {
                test_title: examTitle,
                ...(res.result || {})
              },
              pid: participantId,
              isAutoSubmitted: true
            });
          } else {
            const isFinal = strikeCount === 2;
            const warningTitle = isFinal ? 'FINAL WARNING (2 of 3)' : 'WARNING (1 of 3)';
            const warningMsg = isFinal
              ? 'Warning 2 of 3: This is your final warning. Your exam will be automatically submitted on the next violation.'
              : 'Warning 1 of 3: You left the examination screen. One more violation will result in automatic submission after the third attempt.';

            setStrikeAlertText(warningMsg);
            setStrikeModal({
              visible: true,
              strikeNumber: strikeCount,
              title: warningTitle,
              message: warningMsg,
              isFinal
            });
          }
        }
      } catch {
        // Ignore transient failure
      }
    };

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (appStateRef.current === 'active' && (nextState === 'background' || nextState === 'inactive')) {
        triggerViolation('app_switch');
      }
      appStateRef.current = nextState;
    });

    const onVisChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        triggerViolation('tab_switch');
      }
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisChange);
    }

    return () => {
      appSub.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisChange);
      }
    };
  }, [loading, participantId, submissionModal?.visible, lockedAlreadySubmitted, examTitle]);

  // Prevent accidental hardware Back press on Android
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (submissionModal?.visible || lockedAlreadySubmitted) {
        onExit();
        return true;
      }
      setConfirmExitVisible(true);
      return true;
    });
    return () => sub.remove();
  }, [submissionModal?.visible, lockedAlreadySubmitted, onExit]);

  const handleSelectOption = async (opt: 'A' | 'B' | 'C' | 'D') => {
    if (!participantId || submissionModal?.visible || lockedAlreadySubmitted) return;
    const q = questions[currentIdx];
    if (!q) return;
    const qId = Number(q.id);
    setAnswers((prev) => ({ ...prev, [qId]: opt }));
    setSaveState('saving');
    try {
      await API.saveExamAnswer({
        participant_id: participantId,
        question_id: qId,
        selected_option: opt
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Verifying exam code & proctoring session...</Text>
      </View>
    );
  }

  if (lockedAlreadySubmitted) {
    return (
      <View style={styles.center}>
        <CheckCircle2 size={46} color="#10b981" />
        <Text style={styles.errorTitle}>Examination Already Submitted</Text>
        <Text style={styles.errorSub}>{lockedAlreadySubmitted.message}</Text>
        {lockedAlreadySubmitted.score !== undefined && (
          <Text style={styles.lockedScoreText}>Recorded Score: {lockedAlreadySubmitted.score}</Text>
        )}
        <TouchableOpacity style={styles.primaryBtn} onPress={onExit}>
          <Text style={styles.primaryBtnText}>Return to Institute Tab</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loadError || questions.length === 0) {
    return (
      <View style={styles.center}>
        <AlertTriangle size={44} color="#ef4444" />
        <Text style={styles.errorTitle}>Unable to Enter Exam</Text>
        <Text style={styles.errorSub}>{loadError || 'No questions configured for this exam.'}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={onExit}>
            <Text style={styles.secondaryBtnText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryBtn} onPress={joinSession}>
            <Text style={styles.primaryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const curQ = questions[currentIdx];
  const selectedOpt = answers[Number(curQ.id)] || null;
  const answeredCount = Object.keys(answers).filter((k) => Boolean(answers[Number(k)])).length;

  return (
    <View style={styles.container}>
      {/* Top Bar with VISIBLE Back Arrow */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => setConfirmExitVisible(true)}
          accessibilityLabel="Back from Exam"
        >
          <ArrowLeft size={21} color="#0f172a" />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{examTitle}</Text>
          <Text style={styles.headerSub}>
            {saveState === 'saving'
              ? 'Auto-saving...'
              : saveState === 'saved'
              ? 'Answers synced'
              : `Code: ${examCode} • Q${currentIdx + 1}/${questions.length}`}
          </Text>
        </View>

        <View style={[styles.strikePill, strikes > 0 && styles.strikePillWarn]}>
          <ShieldAlert size={13} color={strikes > 0 ? '#dc2626' : '#0284c7'} />
          <Text style={[styles.strikeText, strikes > 0 && { color: '#dc2626' }]}>{strikes}/3</Text>
        </View>

        <View style={[styles.timerPill, remainingSeconds < 300 && styles.timerPillUrgent]}>
          <Clock size={14} color={remainingSeconds < 300 ? '#dc2626' : '#0284c7'} />
          <Text style={[styles.timerText, remainingSeconds < 300 && { color: '#dc2626' }]}>
            {formatTimer(remainingSeconds)}
          </Text>
        </View>

        <TouchableOpacity style={styles.gridBtn} onPress={() => setPaletteVisible(true)}>
          <Grid size={18} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {strikeAlertText ? (
        <View style={styles.warnBanner}>
          <ShieldAlert size={16} color="#b91c1c" />
          <Text style={styles.warnBannerText}>{strikeAlertText}</Text>
          <TouchableOpacity onPress={() => setStrikeAlertText(null)}>
            <X size={16} color="#b91c1c" />
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <View style={styles.qBadgeRow}>
          <View style={styles.subjPill}>
            <Text style={styles.subjPillText}>{curQ.subject_name || 'MPC'}</Text>
          </View>
          <Text style={styles.qCountText}>Question {currentIdx + 1} of {questions.length}</Text>
        </View>

        <Text style={styles.qText}>{curQ.question_text}</Text>

        <View style={styles.optionsList}>
          {(['A', 'B', 'C', 'D'] as const).map((key) => {
            const optText = curQ[`option_${key.toLowerCase()}` as keyof Question] as string;
            const active = selectedOpt === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.optionCard, active && styles.optionCardSelected]}
                onPress={() => handleSelectOption(key)}
              >
                <View style={[styles.optCircle, active && styles.optCircleSelected]}>
                  <Text style={[styles.optLetter, active && styles.optLetterSelected]}>{key}</Text>
                </View>
                <Text style={[styles.optText, active && styles.optTextSelected]}>{optText}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Footer Nav + Finish / Submit Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.navBtn, currentIdx === 0 && styles.navBtnDisabled]}
          disabled={currentIdx === 0}
          onPress={() => setCurrentIdx((i) => Math.max(0, i - 1))}
        >
          <ChevronLeft size={18} color={currentIdx === 0 ? '#94a3b8' : '#0f172a'} />
          <Text style={[styles.navText, currentIdx === 0 && styles.navTextDisabled]}>Prev</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.finishBtn}
          onPress={() => {
            setSubmitError(null);
            setConfirmSubmitVisible(true);
          }}
        >
          <Send size={15} color="#ffffff" />
          <Text style={styles.finishBtnText}>Finish & Submit</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navBtn, currentIdx >= questions.length - 1 && styles.navBtnDisabled]}
          disabled={currentIdx >= questions.length - 1}
          onPress={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
        >
          <Text style={[styles.navText, currentIdx >= questions.length - 1 && styles.navTextDisabled]}>Next</Text>
          <ChevronRight size={18} color={currentIdx >= questions.length - 1 ? '#94a3b8' : '#0f172a'} />
        </TouchableOpacity>
      </View>

      {/* Palette Modal */}
      <Modal visible={paletteVisible} transparent animationType="slide" onRequestClose={() => setPaletteVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Exam Questions ({answeredCount}/{questions.length} Answered)</Text>
              <TouchableOpacity onPress={() => setPaletteVisible(false)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.gridWrap}>
              {questions.map((q, idx) => {
                const isAns = Boolean(answers[Number(q.id)]);
                const isCur = idx === currentIdx;
                return (
                  <TouchableOpacity
                    key={String(q.id)}
                    style={[styles.cell, isAns && styles.cellAns, isCur && styles.cellCur]}
                    onPress={() => {
                      setPaletteVisible(false);
                      setCurrentIdx(idx);
                    }}
                  >
                    <Text style={[styles.cellText, isAns && { color: '#ffffff' }]}>{idx + 1}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Back / Prevent Accidental Progress Loss Modal */}
      <Modal visible={confirmExitVisible} transparent animationType="fade" onRequestClose={() => setConfirmExitVisible(false)}>
        <View style={styles.modalCenter}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Leave Examination Screen?</Text>
            <Text style={styles.confirmMsg}>
              Your answered questions ({answeredCount}/{questions.length}) are saved automatically. Your server-side timer continues running until you finish and submit.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setConfirmExitVisible(false)}>
                <Text style={styles.cancelBtnText}>Continue Exam</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: '#475569' }]}
                onPress={() => {
                  setConfirmExitVisible(false);
                  onExit();
                }}
              >
                <Text style={styles.confirmBtnText}>Exit Screen</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Finish / Submit Confirmation Modal */}
      <Modal visible={confirmSubmitVisible} transparent animationType="fade" onRequestClose={() => !submitting && setConfirmSubmitVisible(false)}>
        <View style={styles.modalCenter}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Finish & Submit Exam</Text>
            <Text style={styles.confirmMsg}>
              Are you sure you want to submit your test? Once submitted, answers are locked and sent to your teacher.
            </Text>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryLine}>Answered: {answeredCount} of {questions.length}</Text>
              <Text style={styles.summaryLine}>Unanswered: {Math.max(0, questions.length - answeredCount)}</Text>
            </View>
            {submitError ? (
              <View style={styles.errBanner}>
                <Text style={styles.errBannerText}>{submitError}</Text>
              </View>
            ) : null}
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={submitting}
                onPress={() => setConfirmSubmitVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, submitting && { opacity: 0.7 }]}
                disabled={submitting}
                onPress={() => handleConfirmedSubmit(false)}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmBtnText}>
                    {submitError ? 'Retry Submit' : 'Yes, Submit Exam'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 3-Strike Proctoring Red Warning Popup (Strike 1 & Strike 2) */}
      <Modal visible={Boolean(strikeModal?.visible)} transparent animationType="fade" onRequestClose={() => {}}>
        <View style={styles.modalCenter}>
          <View style={[styles.confirmCard, { borderColor: '#ef4444', borderWidth: 2 }]}>
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <View style={[styles.strikeAlertIconWrap, strikeModal?.isFinal && { backgroundColor: '#fee2e2' }]}>
                <ShieldAlert size={44} color="#dc2626" />
              </View>
            </View>
            <Text style={[styles.confirmTitle, { color: '#b91c1c', textAlign: 'center', fontSize: 17 }]}>
              {strikeModal?.title}
            </Text>
            <Text style={[styles.confirmMsg, { textAlign: 'center', fontSize: 13, lineHeight: 19, color: '#334155', marginVertical: 10 }]}>
              {strikeModal?.message}
            </Text>
            <View style={styles.proctorPillRow}>
              <Text style={styles.proctorPillText}>
                Recorded Strikes: {strikeModal?.strikeNumber} of 3
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                { width: '100%', backgroundColor: strikeModal?.isFinal ? '#dc2626' : '#ea580c', marginTop: 12 }
              ]}
              onPress={() => setStrikeModal(null)}
            >
              <Text style={styles.confirmBtnText}>
                {strikeModal?.isFinal ? 'Acknowledge Final Warning' : 'I Understand & Return to Exam'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Backend Confirmed Submission Success / Auto-Submit 3rd Strike Modal */}
      <Modal visible={Boolean(submissionModal?.visible)} transparent animationType="fade">
        <View style={styles.modalCenter}>
          <View style={[styles.confirmCard, submissionModal?.isAutoSubmitted && { borderColor: '#ef4444', borderWidth: 2 }]}>
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              {submissionModal?.isAutoSubmitted ? (
                <View style={[styles.strikeAlertIconWrap, { backgroundColor: '#fee2e2' }]}>
                  <ShieldAlert size={44} color="#dc2626" />
                </View>
              ) : (
                <CheckCircle2 size={46} color="#10b981" />
              )}
            </View>
            <Text
              style={[
                styles.confirmTitle,
                { textAlign: 'center' },
                submissionModal?.isAutoSubmitted && { color: '#b91c1c' }
              ]}
            >
              {submissionModal?.isAutoSubmitted ? 'Examination Auto-Submitted' : 'Exam Submitted'}
            </Text>
            <Text style={[styles.confirmMsg, { textAlign: 'center', marginVertical: 8 }]}>
              {submissionModal?.message}
            </Text>
            {submissionModal?.isAutoSubmitted && (
              <View style={styles.autoSubmitNoticeBox}>
                <Text style={styles.autoSubmitNoticeText}>
                  All questions answered prior to the 3rd strike have been saved and calculated into your score.
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                {
                  width: '100%',
                  backgroundColor: submissionModal?.isAutoSubmitted ? '#0284c7' : '#10b981',
                  marginTop: 10
                }
              ]}
              onPress={() => {
                const pid = submissionModal!.pid;
                const payload = submissionModal!.resultPayload;
                setSubmissionModal(null);
                onFinish(pid, payload);
              }}
            >
              <Text style={styles.confirmBtnText}>View Verified Scorecard &amp; Solutions</Text>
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
  errorTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  errorSub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 },
  lockedScoreText: { fontSize: 16, fontWeight: '800', color: '#0284c7' },
  primaryBtn: { backgroundColor: '#0284c7', paddingHorizontal: 20, paddingVertical: 11, borderRadius: 12 },
  primaryBtnText: { color: '#ffffff', fontWeight: '800' },
  secondaryBtn: { backgroundColor: '#e2e8f0', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 12 },
  secondaryBtnText: { color: '#0f172a', fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  strikePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8
  },
  strikePillWarn: { backgroundColor: '#fee2e2' },
  strikeText: { fontSize: 11, fontWeight: '800', color: '#0284c7' },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8
  },
  timerPillUrgent: { backgroundColor: '#fee2e2' },
  timerText: { fontSize: 12, fontWeight: '800', color: '#0284c7' },
  gridBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fee2e2',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#fecaca'
  },
  warnBannerText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#b91c1c' },
  body: { flex: 1 },
  bodyContent: { padding: 16, paddingBottom: 32 },
  qBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  subjPill: { backgroundColor: '#e0f2fe', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 },
  subjPillText: { fontSize: 11, fontWeight: '800', color: '#0284c7' },
  qCountText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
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
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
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
  navText: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  navTextDisabled: { color: '#94a3b8' },
  finishBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10b981',
    paddingVertical: 11,
    borderRadius: 12
  },
  finishBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    maxHeight: '70%'
  },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 20 },
  cell: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  cellAns: { backgroundColor: '#10b981', borderColor: '#10b981' },
  cellCur: { borderWidth: 2.5, borderColor: '#0284c7' },
  cellText: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  modalCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  confirmCard: { width: '100%', maxWidth: 400, backgroundColor: '#ffffff', borderRadius: 18, padding: 20 },
  confirmTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  confirmMsg: { fontSize: 14, color: '#475569', lineHeight: 20, marginBottom: 14 },
  summaryBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 4
  },
  summaryLine: { fontSize: 13, fontWeight: '600', color: '#334155' },
  errBanner: { backgroundColor: '#fee2e2', borderRadius: 10, padding: 10, marginBottom: 12 },
  errBannerText: { fontSize: 12, color: '#b91c1c', fontWeight: '600' },
  confirmActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9'
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  confirmBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#10b981'
  },
  confirmBtnText: { fontSize: 14, fontWeight: '800', color: '#ffffff' },
  strikeAlertIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#fef2f2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fca5a5'
  },
  proctorPillRow: {
    alignSelf: 'center',
    backgroundColor: '#fee2e2',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fca5a5',
    marginBottom: 8
  },
  proctorPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#991b1b'
  },
  autoSubmitNoticeBox: {
    backgroundColor: '#fef2f2',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fca5a5',
    marginVertical: 8
  },
  autoSubmitNoticeText: {
    fontSize: 12,
    color: '#991b1b',
    lineHeight: 17,
    textAlign: 'center'
  }
});
