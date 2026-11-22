import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
  Share,
  Linking
} from 'react-native';
import {
  Building2,
  Plus,
  Bell,
  Users,
  Clock,
  ShieldAlert,
  BarChart2,
  X,
  Copy,
  Share2,
  FileCode,
  FileText,
  CheckCircle2,
  AlertCircle,
  Trash2,
  HelpCircle,
  Eye,
  ChevronRight,
  GraduationCap,
  BookOpen,
  Calendar,
  SquarePen,
  Check
} from 'lucide-react-native';
import { API } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { NotificationsScreen } from '../student/NotificationsScreen';

export const TeacherPortalScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const [exams, setExams] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ================== CREATE EXAM COMPLETE FORM STATE ==================
  const [createVisible, setCreateVisible] = useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState<'MPC' | 'Mathematics' | 'Physics' | 'Chemistry'>('MPC');
  const [examState, setExamState] = useState<'BOTH' | 'AP_EAPCET' | 'TS_EAPCET'>('BOTH');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [examStartTime, setExamStartTime] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + 15);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [durationMins, setDurationMins] = useState('90');
  const [customCode, setCustomCode] = useState('');
  const [examInstructions, setExamInstructions] = useState(
    'Proctored CBT examination. 3-strike policy applies for app backgrounding/switching.'
  );
  const [creating, setCreating] = useState(false);

  // Staged Questions for Create Exam Form (both Bulk JSON and Manual entry add here)
  const [stagedQuestions, setStagedQuestions] = useState<any[]>([]);
  const [questionMethod, setQuestionMethod] = useState<'BULK_JSON' | 'MANUAL'>('BULK_JSON');

  // Bulk JSON state inside Create Exam form
  const [jsonInput, setJsonInput] = useState('');
  const [parsedPreview, setParsedPreview] = useState<any[] | null>(null);
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);

  // Manual Question state inside Create Exam form
  const [manualQText, setManualQText] = useState('');
  const [manualOptA, setManualOptA] = useState('');
  const [manualOptB, setManualOptB] = useState('');
  const [manualOptC, setManualOptC] = useState('');
  const [manualOptD, setManualOptD] = useState('');
  const [manualCorrectOpt, setManualCorrectOpt] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [manualExplanation, setManualExplanation] = useState('');
  const [manualSubject, setManualSubject] = useState<'Mathematics' | 'Physics' | 'Chemistry'>('Mathematics');
  const [manualImageUrl, setManualImageUrl] = useState('');

  // ================== SUCCESS POPUP & EDIT EXAM STATES ==================
  const [createdSuccessModal, setCreatedSuccessModal] = useState<any | null>(null);
  const [editExamModal, setEditExamModal] = useState<any | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // ================== VIEW QUESTIONS MODAL (FOR EXISTING EXAMS) ==================
  const [questionsExam, setQuestionsExam] = useState<any | null>(null);
  const [examQuestionsList, setExamQuestionsList] = useState<any[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  // ================== RESULTS & PROCTORING AUDIT STATES ==================
  const [resultsExam, setResultsExam] = useState<any | null>(null);
  const [examParticipants, setExamParticipants] = useState<any[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);

  const [violationParticipant, setViolationParticipant] = useState<any | null>(null);
  const [violationEvents, setViolationEvents] = useState<any[]>([]);
  const [loadingViolations, setLoadingViolations] = useState(false);

  const [selectedParticipantPaper, setSelectedParticipantPaper] = useState<any | null>(null);
  const [loadingPaper, setLoadingPaper] = useState(false);

  const [showNotifs, setShowNotifs] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Load teacher exams from backend
  const loadExams = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const res = await API.getMyTeacherExams();
      if (res.success) {
        setExams(res.exams || []);
        setSummary(res.summary || {});
      }
    } catch {
      // Clean fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadExams(false);
  }, [loadExams]);

  // Format Date and Time for Exam Cards
  const formatExamDateTime = (startsAtStr: string | null | undefined) => {
    if (!startsAtStr) return 'Immediate / Live';
    try {
      const d = new Date(startsAtStr);
      if (isNaN(d.getTime())) return String(startsAtStr);
      const dateFormatted = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      const timeFormatted = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      return `${dateFormatted} at ${timeFormatted}`;
    } catch {
      return String(startsAtStr);
    }
  };

  // Copy Join Code to Clipboard
  const handleCopyCode = (code: string) => {
    Alert.alert('Join Code Copied', `Code: ${code}\n\nShare this Join Code with your students to take this examination.`);
  };

  // Share via WhatsApp
  const handleShareWhatsApp = async (exam: any) => {
    const code = exam.join_code || exam.exam_code;
    const msg = `📢 *CetBuddy Proctored Exam Invitation*\n\nExam: *${exam.title}*\nSubject: *${exam.subject || 'MPC'}*\nDuration: *${exam.duration_minutes} Mins*\nJoin Code: *${code}*\n\nOpen the CetBuddy Student App, go to *Institute Exams*, enter Join Code *${code}*, and start your test!`;

    const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(msg)}`;
    const canOpen = await Linking.canOpenURL(whatsappUrl);
    if (canOpen) {
      await Linking.openURL(whatsappUrl);
    } else {
      await Share.share({ message: msg });
    }
  };

  // ================== BULK JSON TEMPLATE & VALIDATION ==================
  const handleLoadJsonTemplate = () => {
    const sampleTemplate = [
      {
        question_text: 'In a triangle ABC, if angles are in the ratio 1:2:3, find the ratio of their corresponding opposite sides.',
        option_a: '1 : sqrt(3) : 2',
        option_b: '1 : 2 : 3',
        option_c: 'sqrt(3) : 2 : 1',
        option_d: '2 : sqrt(3) : 1',
        correct_option: 'A',
        explanation: 'Using sine rule: a/sin A = b/sin B = c/sin C. Angles are 30°, 60°, 90°.',
        subject: 'Mathematics',
        marks: 1
      },
      {
        question_text: 'A block of mass 2 kg is pulled on a frictionless horizontal plane with a constant force of 10 N. The acceleration produced is:',
        option_a: '2 m/s²',
        option_b: '5 m/s²',
        option_c: '10 m/s²',
        option_d: '20 m/s²',
        correct_option: 'B',
        explanation: 'From Newton\'s second law: a = F / m = 10 N / 2 kg = 5 m/s².',
        subject: 'Physics',
        marks: 1
      },
      {
        question_text: 'Which molecule features sp2 hybridization of the central atom?',
        option_a: 'CH4',
        option_b: 'BF3',
        option_c: 'NH3',
        option_d: 'H2O',
        correct_option: 'B',
        explanation: 'BF3 has 3 bond pairs and 0 lone pairs (trigonal planar arrangement).',
        subject: 'Chemistry',
        marks: 1
      }
    ];
    setJsonInput(JSON.stringify(sampleTemplate, null, 2));
    setParsedPreview(null);
    setJsonErrors([]);
  };

  const handleValidateJson = () => {
    setJsonErrors([]);
    setParsedPreview(null);
    try {
      const trimmed = jsonInput.trim();
      if (!trimmed) {
        setJsonErrors(['Please paste JSON questions array.']);
        return;
      }
      const parsed = JSON.parse(trimmed);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setJsonErrors(['JSON must be a non-empty array of question objects [ { ... }, { ... } ].']);
        return;
      }
      const errs: string[] = [];
      parsed.forEach((q, idx) => {
        const num = idx + 1;
        if (!q.question_text || !String(q.question_text).trim()) {
          errs.push(`Question #${num}: Missing 'question_text'.`);
        }
        if (!q.option_a || !String(q.option_a).trim()) errs.push(`Question #${num}: Missing 'option_a'.`);
        if (!q.option_b || !String(q.option_b).trim()) errs.push(`Question #${num}: Missing 'option_b'.`);
        if (!q.option_c || !String(q.option_c).trim()) errs.push(`Question #${num}: Missing 'option_c'.`);
        if (!q.option_d || !String(q.option_d).trim()) errs.push(`Question #${num}: Missing 'option_d'.`);
        if (!q.correct_option || !['A', 'B', 'C', 'D'].includes(String(q.correct_option).toUpperCase())) {
          errs.push(`Question #${num}: 'correct_option' must be 'A', 'B', 'C', or 'D'.`);
        }
      });
      if (errs.length > 0) {
        setJsonErrors(errs);
      } else {
        setParsedPreview(parsed);
      }
    } catch (e: any) {
      setJsonErrors([`Invalid JSON syntax: ${e.message}`]);
    }
  };

  const handleAddJsonQuestionsToStaged = () => {
    if (!parsedPreview || parsedPreview.length === 0) return;
    setStagedQuestions((prev) => [...prev, ...parsedPreview]);
    Alert.alert('Questions Staged', `Successfully staged ${parsedPreview.length} questions for this exam.`);
    setJsonInput('');
    setParsedPreview(null);
    setJsonErrors([]);
  };

  // ================== MANUAL QUESTION ENTRY ==================
  const handleAddManualQuestionToStaged = () => {
    if (!manualQText.trim()) {
      Alert.alert('Incomplete Question', 'Please enter question text.');
      return;
    }
    if (!manualOptA.trim() || !manualOptB.trim() || !manualOptC.trim() || !manualOptD.trim()) {
      Alert.alert('Incomplete Question', 'Please enter all four options (A, B, C, D).');
      return;
    }
    const newQ = {
      question_text: manualQText.trim(),
      option_a: manualOptA.trim(),
      option_b: manualOptB.trim(),
      option_c: manualOptC.trim(),
      option_d: manualOptD.trim(),
      correct_option: manualCorrectOpt,
      explanation: manualExplanation.trim(),
      image_url: manualImageUrl.trim() || undefined,
      subject: manualSubject,
      state_exam: examState
    };
    setStagedQuestions((prev) => [...prev, newQ]);
    setManualQText('');
    setManualOptA('');
    setManualOptB('');
    setManualOptC('');
    setManualOptD('');
    setManualExplanation('');
    setManualImageUrl('');
    Alert.alert('Success', `Question #${stagedQuestions.length + 1} staged for this exam.`);
  };

  const handleRemoveStagedQuestion = (index: number) => {
    setStagedQuestions((prev) => prev.filter((_, idx) => idx !== index));
  };

  // ================== FINAL CREATE & PUBLISH EXAM ==================
  const handleFinalCreateExam = async () => {
    if (!examTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter an examination title.');
      return;
    }
    if (stagedQuestions.length === 0) {
      Alert.alert(
        'No Questions Staged',
        'Please add at least one question using Bulk JSON Upload or Manual Entry before publishing this examination.'
      );
      return;
    }

    setCreating(true);
    try {
      const res = await API.createExam({
        title: examTitle.trim(),
        subject: examSubject,
        state_exam: examState,
        exam_date: examDate,
        start_time: examStartTime,
        duration_minutes: parseInt(durationMins, 10) || 90,
        instructions: examInstructions.trim(),
        join_code: customCode.trim() ? customCode.trim().toUpperCase() : undefined,
        questions: stagedQuestions
      });

      if (res.success) {
        setCreateVisible(false);
        setExamTitle('');
        setCustomCode('');
        setStagedQuestions([]);
        setJsonInput('');
        setParsedPreview(null);
        setCreatedSuccessModal(res.exam);
        loadExams(true);
      }
    } catch (err: any) {
      Alert.alert('Error Creating Exam', err?.message || 'Failed creating and publishing examination.');
    } finally {
      setCreating(false);
    }
  };

  // ================== EDIT & DELETE EXAM ==================
  const handleSaveEditExam = async () => {
    if (!editExamModal) return;
    setSavingEdit(true);
    try {
      const res = await API.updateExam(editExamModal.id, {
        title: editExamModal.title,
        subject: editExamModal.subject,
        duration_minutes: parseInt(editExamModal.duration_minutes, 10) || 90,
        instructions: editExamModal.instructions,
        starts_at: editExamModal.starts_at
      });
      if (res.success) {
        Alert.alert('Updated', 'Examination parameters updated successfully.');
        setEditExamModal(null);
        loadExams(true);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed updating examination.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteExam = (exam: any) => {
    if (exam.participant_count > 0) {
      Alert.alert('Cannot Delete', `This examination already has ${exam.participant_count} student participant(s).`);
      return;
    }
    Alert.alert('Delete Exam', `Are you sure you want to delete "${exam.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await API.deleteExam(exam.id);
            Alert.alert('Deleted', 'Examination deleted.');
            loadExams(true);
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed deleting examination.');
          }
        }
      }
    ]);
  };

  // ================== VIEW QUESTIONS MODAL (PUBLISHED EXAM) ==================
  const openManageQuestions = async (ex: any, mode: 'VIEW' | 'MANUAL' | 'BULK_JSON' = 'VIEW') => {
    setQuestionsExam(ex);
    setLoadingQuestions(true);
    try {
      const res = await API.getExamQuestions(ex.id);
      if (res.success) {
        setExamQuestionsList(res.questions || []);
      }
    } catch {
      setExamQuestionsList([]);
    } finally {
      setLoadingQuestions(false);
    }
  };

  // ================== RESULTS & VIOLATION AUDIT ==================
  const openExamResults = async (ex: any) => {
    setResultsExam(ex);
    setLoadingResults(true);
    try {
      const res = await API.getExamResults(ex.id);
      if (res.success) {
        setExamParticipants(res.participants || []);
      }
    } catch {
      setExamParticipants([]);
    } finally {
      setLoadingResults(false);
    }
  };

  const openParticipantViolations = async (participant: any) => {
    setViolationParticipant(participant);
    setLoadingViolations(true);
    try {
      const res = await API.getParticipantViolations(resultsExam.id, participant.id);
      if (res.success) {
        setViolationEvents(res.violations || res.events || []);
      }
    } catch {
      setViolationEvents([]);
    } finally {
      setLoadingViolations(false);
    }
  };

  const openParticipantPaper = async (participant: any) => {
    setLoadingPaper(true);
    setSelectedParticipantPaper({ loading: true, participant });
    try {
      const res = await API.getParticipantExamResult(participant.id);
      if (res.success) {
        setSelectedParticipantPaper({
          loading: false,
          participant,
          summary: res.summary || participant,
          questions: res.questions || [],
          violations: res.violations || []
        });
      } else {
        Alert.alert('Paper Unavailable', res.message || 'Could not load student examination paper.');
        setSelectedParticipantPaper(null);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed loading student paper.');
      setSelectedParticipantPaper(null);
    } finally {
      setLoadingPaper(false);
    }
  };

  if (showNotifs) {
    return <NotificationsScreen onBack={() => setShowNotifs(false)} />;
  }

  return (
    <View style={styles.container}>
      {/* 1. Top Header Bar (Single Bell icon, NO duplicate Sign Out button) */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Institute Teacher Dashboard</Text>
          <Text style={styles.headerSub}>
            Welcome, {user?.full_name || 'Teacher'} • {user?.institute_name || 'Faculty'}
          </Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setShowNotifs(true)}>
          <Bell size={19} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{banner}</Text>
          <TouchableOpacity onPress={() => setBanner(null)}>
            <X size={15} color="#065f46" />
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadExams(true);
            }}
            colors={['#059669']}
          />
        }
      >
        {/* 1. Teacher Profile Banner with Single Prominent Sign Out Button */}
        <View style={styles.profileBanner}>
          <View style={styles.profileTopRow}>
            <View style={styles.profileAvatarBox}>
              <GraduationCap size={26} color="#ffffff" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {user?.full_name || 'Faculty Member'}
                </Text>
                <View style={styles.approvedBadge}>
                  <Text style={styles.approvedBadgeText}>APPROVED FACULTY</Text>
                </View>
              </View>
              <Text style={styles.profileInstituteSub} numberOfLines={1}>
                {user?.institute_name || 'Sri Chaitanya Educational Institute'} • {user?.qualification || 'Senior Faculty'}
              </Text>
            </View>
          </View>

          <View style={styles.profileBtnRow}>
            <TouchableOpacity
              style={styles.whiteCreateExamBtn}
              onPress={() => {
                setStagedQuestions([]);
                setExamTitle('');
                setCustomCode('');
                setCreateVisible(true);
              }}
              activeOpacity={0.85}
            >
              <Plus size={15} color="#4338ca" style={{ marginRight: 4 }} />
              <Text style={styles.whiteCreateExamBtnText}>Create Exam</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.translucentSignOutBtn}
              onPress={() => setLogoutModal(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.translucentSignOutBtnText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. KPI Summary Cards (3 Columns - Matching Screenshot 1) */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabelUppercase}>TOTAL EXAMS CREATED</Text>
            <Text style={styles.statNumBig}>{summary.total_exams || exams.length}</Text>
            <Text style={styles.statSubText}>Proctored CBT tests</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabelUppercase}>STUDENTS PARTICIPATED</Text>
            <Text style={[styles.statNumBig, { color: '#059669' }]}>
              {summary.total_students_joined || exams.reduce((sum, e) => sum + (Number(e.participant_count) || 0), 0)}
            </Text>
            <Text style={styles.statSubText}>Joined via Join Code</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabelUppercase}>PROCTORING PROTECTION</Text>
            <Text style={[styles.statNumBig, { color: '#4338ca' }]}>3 Strikes</Text>
            <Text style={styles.statSubText}>Auto-submit on 3rd violation</Text>
          </View>
        </View>

        {/* 3. My Institute Examinations Header */}
        <View style={styles.sectionHeaderRow}>
          <BookOpen size={16} color="#4338ca" style={{ marginRight: 6 }} />
          <Text style={styles.sectionTitle}>MY CREATED EXAMINATIONS ({exams.length})</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#059669" style={{ marginTop: 30 }} />
        ) : exams.length === 0 ? (
          <View style={styles.emptyCard}>
            <Building2 size={40} color="#cbd5e1" />
            <Text style={styles.emptyText}>No examinations created yet.</Text>
            <Text style={styles.emptySubText}>
              Tap the "+ Create Exam" button above to configure test specifications and upload questions.
            </Text>
          </View>
        ) : (
          exams.map((ex) => {
            const code = ex.join_code || ex.exam_code;
            const isLive = ex.status === 'live';
            const isScheduled = ex.status === 'scheduled';
            return (
              <View key={String(ex.id)} style={styles.examCard}>
                {/* Header Row: Title, Subject, Status Badge */}
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.examTitle}>{ex.title}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                      <View style={styles.subjectChip}>
                        <Text style={styles.subjectChipText}>{ex.subject || 'MPC'}</Text>
                      </View>
                      <Text style={styles.stateExamSub}>
                        {ex.state_exam === 'BOTH' ? 'AP & TS EAPCET' : (ex.state_exam || 'BOTH').replace('_', ' ')}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      isLive
                        ? styles.statusPillLive
                        : isScheduled
                        ? styles.statusPillScheduled
                        : styles.statusPillCompleted
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        isLive
                          ? styles.statusPillLiveText
                          : isScheduled
                          ? styles.statusPillScheduledText
                          : styles.statusPillCompletedText
                      ]}
                    >
                      {String(ex.status || 'LIVE').toUpperCase()}
                    </Text>
                  </View>
                </View>

                {/* Schedule & Duration details */}
                <View style={styles.scheduleInfoBox}>
                  <View style={styles.scheduleRowItem}>
                    <Calendar size={13} color="#4338ca" />
                    <Text style={styles.scheduleText}>{formatExamDateTime(ex.starts_at)}</Text>
                  </View>

                  <View style={styles.scheduleRowItem}>
                    <Clock size={13} color="#64748b" />
                    <Text style={styles.scheduleText}>
                      {ex.duration_minutes || 90} mins • {ex.total_questions || 0} Questions
                    </Text>
                  </View>
                </View>

                {/* Join Code Box */}
                <View style={styles.joinCodeContainer}>
                  <Text style={styles.joinCodeLabel}>STUDENT JOIN CODE:</Text>
                  <View style={styles.joinCodePillRow}>
                    <Text style={styles.joinCodeText}>{code}</Text>
                    <TouchableOpacity
                      style={styles.iconActionSmall}
                      onPress={() => handleCopyCode(code)}
                    >
                      <Copy size={13} color="#0284c7" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.iconActionSmall}
                      onPress={() => handleShareWhatsApp(ex)}
                    >
                      <Share2 size={13} color="#059669" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Student Participants Count */}
                <View style={styles.participantsRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Users size={13} color="#059669" />
                    <Text style={styles.participantsText}>
                      <Text style={{ fontWeight: '800', color: '#059669' }}>{ex.participant_count || 0}</Text> students joined
                    </Text>
                  </View>
                </View>

                {/* Action Buttons: Results & Proctoring, Edit, View Qs, Delete */}
                <View style={styles.cardActionsRow}>
                  <TouchableOpacity
                    style={styles.resultsBtn}
                    onPress={() => openExamResults(ex)}
                    activeOpacity={0.8}
                  >
                    <BarChart2 size={13} color="#ffffff" />
                    <Text style={styles.resultsBtnText}>Results &amp; Proctoring</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.editExamBtn}
                    onPress={() => setEditExamModal(ex)}
                    activeOpacity={0.8}
                  >
                    <SquarePen size={13} color="#4338ca" />
                    <Text style={styles.editExamBtnText}>Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.viewQuestionsBtn}
                    onPress={() => openManageQuestions(ex, 'VIEW')}
                    activeOpacity={0.8}
                  >
                    <Eye size={13} color="#0284c7" />
                    <Text style={styles.viewQuestionsBtnText}>View Qs</Text>
                  </TouchableOpacity>

                  {(!ex.participant_count || ex.participant_count === 0) && (
                    <TouchableOpacity
                      style={styles.deleteExamBtnSmall}
                      onPress={() => handleDeleteExam(ex)}
                      activeOpacity={0.8}
                    >
                      <Trash2 size={13} color="#dc2626" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ================= MODAL 1: COMPLETE CREATE EXAM WORKFLOW ================= */}
      <Modal visible={createVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '94%' }]}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.modalTitle}>Create &amp; Publish Exam</Text>
                <Text style={styles.modalSubTitle}>
                  Configure test specifications and upload questions before publishing
                </Text>
              </View>
              <TouchableOpacity onPress={() => setCreateVisible(false)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
              {/* SECTION 1: EXAM SPECIFICATIONS */}
              <View style={styles.sectionHeadingBox}>
                <Text style={styles.sectionHeadingText}>1. Examination Specifications</Text>
              </View>

              <Text style={styles.label}>Exam Title *</Text>
              <TextInput
                style={styles.input}
                value={examTitle}
                onChangeText={setExamTitle}
                placeholder="e.g., Week 4 EAPCET MPC Grand Test"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Subject *</Text>
              <View style={styles.pillSelector}>
                {(['MPC', 'Mathematics', 'Physics', 'Chemistry'] as const).map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.pill, examSubject === s && styles.pillActive]}
                    onPress={() => setExamSubject(s)}
                  >
                    <Text style={[styles.pillText, examSubject === s && styles.pillTextActive]}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Target State Exam *</Text>
              <View style={styles.pillSelector}>
                {[
                  { key: 'BOTH', label: 'Both (AP & TG)' },
                  { key: 'AP_EAPCET', label: 'AP EAPCET' },
                  { key: 'TS_EAPCET', label: 'TG EAPCET' }
                ].map((st) => (
                  <TouchableOpacity
                    key={st.key}
                    style={[styles.pill, examState === st.key && styles.pillActive]}
                    onPress={() => setExamState(st.key as any)}
                  >
                    <Text style={[styles.pillText, examState === st.key && styles.pillTextActive]}>
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Exam Date (YYYY-MM-DD) *</Text>
                  <TextInput
                    style={styles.input}
                    value={examDate}
                    onChangeText={setExamDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                  />
                  <View style={styles.presetRow}>
                    <TouchableOpacity
                      style={styles.presetChip}
                      onPress={() => setExamDate(new Date().toISOString().split('T')[0])}
                    >
                      <Text style={styles.presetChipText}>Today</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.presetChip}
                      onPress={() => {
                        const d = new Date();
                        d.setDate(d.getDate() + 1);
                        setExamDate(d.toISOString().split('T')[0]);
                      }}
                    >
                      <Text style={styles.presetChipText}>Tomorrow</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Start Time (HH:MM) *</Text>
                  <TextInput
                    style={styles.input}
                    value={examStartTime}
                    onChangeText={setExamStartTime}
                    placeholder="10:00"
                    placeholderTextColor="#94a3b8"
                  />
                  <View style={styles.presetRow}>
                    <TouchableOpacity
                      style={styles.presetChip}
                      onPress={() => setExamStartTime('10:00')}
                    >
                      <Text style={styles.presetChipText}>10:00 AM</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.presetChip}
                      onPress={() => setExamStartTime('14:00')}
                    >
                      <Text style={styles.presetChipText}>02:00 PM</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <Text style={styles.label}>Duration (Minutes) *</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={durationMins}
                onChangeText={setDurationMins}
                placeholder="90"
                placeholderTextColor="#94a3b8"
              />
              <View style={styles.presetRow}>
                {['60', '90', '180'].map((mins) => (
                  <TouchableOpacity
                    key={mins}
                    style={[styles.presetChip, durationMins === mins && styles.presetChipActive]}
                    onPress={() => setDurationMins(mins)}
                  >
                    <Text style={[styles.presetChipText, durationMins === mins && styles.presetChipTextActive]}>
                      {mins} mins
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Custom Join Code (Optional)</Text>
              <TextInput
                style={styles.input}
                autoCapitalize="characters"
                maxLength={8}
                value={customCode}
                onChangeText={setCustomCode}
                placeholder="e.g., MATH90 (Leave blank to auto-generate)"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Instructions &amp; Proctoring Rules</Text>
              <TextInput
                style={[styles.input, { height: 60, textAlignVertical: 'top' }]}
                multiline
                value={examInstructions}
                onChangeText={setExamInstructions}
                placeholderTextColor="#94a3b8"
              />

              <View style={styles.proctorHint}>
                <ShieldAlert size={14} color="#d97706" style={{ marginTop: 2 }} />
                <Text style={styles.proctorHintText}>
                  CetBuddy 3-Strike Security: App-switching and backgrounding will trigger live warnings and auto-submission on the 3rd attempt.
                </Text>
              </View>

              {/* SECTION 2: QUESTION UPLOAD METHOD */}
              <View style={styles.sectionHeadingBox}>
                <Text style={styles.sectionHeadingText}>2. Question Upload Method</Text>
              </View>

              <View style={styles.qSubTabRow}>
                <TouchableOpacity
                  style={[styles.qSubTab, questionMethod === 'BULK_JSON' && styles.qSubTabActive]}
                  onPress={() => setQuestionMethod('BULK_JSON')}
                >
                  <Text style={[styles.qSubTabText, questionMethod === 'BULK_JSON' && styles.qSubTabTextActive]}>
                    📥 Bulk JSON Upload
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.qSubTab, questionMethod === 'MANUAL' && styles.qSubTabActive]}
                  onPress={() => setQuestionMethod('MANUAL')}
                >
                  <Text style={[styles.qSubTabText, questionMethod === 'MANUAL' && styles.qSubTabTextActive]}>
                    ✍️ Manual Question Entry
                  </Text>
                </TouchableOpacity>
              </View>

              {/* METHOD A: BULK JSON UPLOAD */}
              {questionMethod === 'BULK_JSON' && (
                <View style={{ marginBottom: 12 }}>
                  <View style={styles.templateActionRow}>
                    <Text style={styles.jsonHint}>
                      Paste a JSON questions array, or load the official template:
                    </Text>
                    <TouchableOpacity style={styles.loadTemplateBtn} onPress={handleLoadJsonTemplate}>
                      <Text style={styles.loadTemplateBtnText}>Load Template</Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    style={styles.jsonTextArea}
                    multiline
                    value={jsonInput}
                    onChangeText={setJsonInput}
                    placeholder='[ { "question_text": "...", "option_a": "...", "option_b": "...", "option_c": "...", "option_d": "...", "correct_option": "A", "explanation": "..." } ]'
                    placeholderTextColor="#94a3b8"
                  />

                  {jsonErrors.length > 0 && (
                    <View style={styles.errorBox}>
                      <AlertCircle size={16} color="#dc2626" style={{ marginTop: 2 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.errorTitle}>Validation Errors ({jsonErrors.length})</Text>
                        {jsonErrors.slice(0, 5).map((err, i) => (
                          <Text key={i} style={styles.errorItem}>
                            • {err}
                          </Text>
                        ))}
                      </View>
                    </View>
                  )}

                  {parsedPreview && (
                    <View style={{ marginTop: 10 }}>
                      <View style={styles.previewBox}>
                        <CheckCircle2 size={16} color="#059669" />
                        <Text style={styles.previewText}>
                          ✓ READY TO STAGE: {parsedPreview.length} QUESTIONS VALIDATED
                        </Text>
                      </View>

                      <ScrollView
                        style={styles.previewListScroll}
                        nestedScrollEnabled={true}
                        showsVerticalScrollIndicator={true}
                      >
                        {parsedPreview.map((q, idx) => (
                          <View key={idx} style={styles.previewCard}>
                            <Text style={styles.previewQText}>
                              {idx + 1}. {q.question_text}
                            </Text>
                            <View style={styles.previewOptionsGrid}>
                              <Text style={[styles.previewOpt, q.correct_option === 'A' && styles.previewOptCorrect]}>
                                (A) {q.option_a}
                              </Text>
                              <Text style={[styles.previewOpt, q.correct_option === 'B' && styles.previewOptCorrect]}>
                                (B) {q.option_b}
                              </Text>
                              <Text style={[styles.previewOpt, q.correct_option === 'C' && styles.previewOptCorrect]}>
                                (C) {q.option_c}
                              </Text>
                              <Text style={[styles.previewOpt, q.correct_option === 'D' && styles.previewOptCorrect]}>
                                (D) {q.option_d}
                              </Text>
                            </View>
                          </View>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity style={styles.validateBtn} onPress={handleValidateJson}>
                      <Text style={styles.validateBtnText}>Validate JSON</Text>
                    </TouchableOpacity>

                    {parsedPreview && (
                      <TouchableOpacity
                        style={styles.stageActionBtn}
                        onPress={handleAddJsonQuestionsToStaged}
                      >
                        <Text style={styles.stageActionBtnText}>
                          Stage ({parsedPreview.length}) Questions
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}

              {/* METHOD B: MANUAL QUESTION ENTRY */}
              {questionMethod === 'MANUAL' && (
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.label}>Subject</Text>
                  <View style={styles.pillSelector}>
                    {(['Mathematics', 'Physics', 'Chemistry'] as const).map((s) => (
                      <TouchableOpacity
                        key={s}
                        style={[styles.pill, manualSubject === s && styles.pillActive]}
                        onPress={() => setManualSubject(s)}
                      >
                        <Text style={[styles.pillText, manualSubject === s && styles.pillTextActive]}>
                          {s}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>Question Text *</Text>
                  <TextInput
                    style={[styles.input, { height: 60, textAlignVertical: 'top' }]}
                    multiline
                    value={manualQText}
                    onChangeText={setManualQText}
                    placeholder="Enter question statement..."
                    placeholderTextColor="#94a3b8"
                  />

                  <Text style={styles.label}>Option A *</Text>
                  <TextInput
                    style={styles.input}
                    value={manualOptA}
                    onChangeText={setManualOptA}
                    placeholder="Option A"
                    placeholderTextColor="#94a3b8"
                  />

                  <Text style={styles.label}>Option B *</Text>
                  <TextInput
                    style={styles.input}
                    value={manualOptB}
                    onChangeText={setManualOptB}
                    placeholder="Option B"
                    placeholderTextColor="#94a3b8"
                  />

                  <Text style={styles.label}>Option C *</Text>
                  <TextInput
                    style={styles.input}
                    value={manualOptC}
                    onChangeText={setManualOptC}
                    placeholder="Option C"
                    placeholderTextColor="#94a3b8"
                  />

                  <Text style={styles.label}>Option D *</Text>
                  <TextInput
                    style={styles.input}
                    value={manualOptD}
                    onChangeText={setManualOptD}
                    placeholder="Option D"
                    placeholderTextColor="#94a3b8"
                  />

                  <Text style={styles.label}>Correct Option *</Text>
                  <View style={styles.pillSelector}>
                    {(['A', 'B', 'C', 'D'] as const).map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        style={[styles.optPill, manualCorrectOpt === opt && styles.optPillActive]}
                        onPress={() => setManualCorrectOpt(opt)}
                      >
                        <Text
                          style={[styles.optPillText, manualCorrectOpt === opt && styles.optPillTextActive]}
                        >
                          Option {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>Detailed Explanation (Optional)</Text>
                  <TextInput
                    style={[styles.input, { height: 50, textAlignVertical: 'top' }]}
                    multiline
                    value={manualExplanation}
                    onChangeText={setManualExplanation}
                    placeholder="Step-by-step formula or reasoning..."
                    placeholderTextColor="#94a3b8"
                  />

                  <Text style={styles.label}>Image / Diagram URL (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    value={manualImageUrl}
                    onChangeText={setManualImageUrl}
                    placeholder="https://example.com/diagram.png"
                    placeholderTextColor="#94a3b8"
                  />

                  <TouchableOpacity
                    style={styles.stageActionBtn}
                    onPress={handleAddManualQuestionToStaged}
                  >
                    <Text style={styles.stageActionBtnText}>+ Stage This Question</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* SECTION 3: STAGED QUESTIONS REVIEW */}
              <View style={styles.sectionHeadingBox}>
                <Text style={styles.sectionHeadingText}>
                  3. Staged Questions ({stagedQuestions.length})
                </Text>
              </View>

              {stagedQuestions.length === 0 ? (
                <View style={styles.emptyStagedCard}>
                  <AlertCircle size={24} color="#f59e0b" />
                  <Text style={styles.emptyStagedText}>
                    No questions staged yet. You must add at least one question using Bulk JSON Upload or Manual Entry above before creating this examination.
                  </Text>
                </View>
              ) : (
                stagedQuestions.map((sq, idx) => (
                  <View key={idx} style={styles.stagedQCard}>
                    <View style={styles.stagedQHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.stagedQNum}>Q{idx + 1}.</Text>
                        <Text style={styles.stagedQSubject}>{sq.subject || examSubject}</Text>
                      </View>
                      <TouchableOpacity onPress={() => handleRemoveStagedQuestion(idx)}>
                        <Trash2 size={15} color="#dc2626" />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.stagedQText}>{sq.question_text}</Text>
                    <View style={styles.stagedOptionsGrid}>
                      <Text style={[styles.stagedOpt, sq.correct_option === 'A' && styles.stagedOptCorrect]}>
                        A) {sq.option_a}
                      </Text>
                      <Text style={[styles.stagedOpt, sq.correct_option === 'B' && styles.stagedOptCorrect]}>
                        B) {sq.option_b}
                      </Text>
                      <Text style={[styles.stagedOpt, sq.correct_option === 'C' && styles.stagedOptCorrect]}>
                        C) {sq.option_c}
                      </Text>
                      <Text style={[styles.stagedOpt, sq.correct_option === 'D' && styles.stagedOptCorrect]}>
                        D) {sq.option_d}
                      </Text>
                    </View>
                    {sq.explanation ? (
                      <Text style={styles.stagedQExp}>💡 {sq.explanation}</Text>
                    ) : null}
                    {sq.image_url ? (
                      <Text style={styles.stagedImgHint}>🖼️ Diagram Attached</Text>
                    ) : null}
                  </View>
                ))
              )}

              {/* SECTION 4: FINAL CREATE & PUBLISH BUTTON */}
              <TouchableOpacity
                style={[
                  styles.finalPublishBtn,
                  stagedQuestions.length === 0 && { backgroundColor: '#94a3b8' }
                ]}
                disabled={creating}
                onPress={handleFinalCreateExam}
              >
                {creating ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.finalPublishBtnText}>
                    Create &amp; Publish Exam ({stagedQuestions.length} Questions)
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 1b: SUCCESS POPUP ================= */}
      <Modal visible={Boolean(createdSuccessModal)} transparent animationType="fade">
        <View style={styles.modalCenter}>
          <View style={styles.successCard}>
            <View style={styles.successIconBox}>
              <CheckCircle2 size={44} color="#059669" />
            </View>
            <Text style={styles.successTitle}>Exam Created &amp; Published!</Text>
            <Text style={styles.successSub}>
              {createdSuccessModal?.title} • {createdSuccessModal?.subject || 'MPC'}
            </Text>

            <View style={styles.successJoinCodeBox}>
              <Text style={styles.successJoinLabel}>STUDENT JOIN CODE</Text>
              <Text style={styles.successJoinCode}>
                {createdSuccessModal?.join_code || createdSuccessModal?.exam_code}
              </Text>
              <Text style={styles.successJoinHint}>
                Share this code with your students to take this test in the CetBuddy app
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginTop: 14 }}>
              <TouchableOpacity
                style={styles.successCopyBtn}
                onPress={() =>
                  handleCopyCode(createdSuccessModal?.join_code || createdSuccessModal?.exam_code)
                }
              >
                <Copy size={14} color="#0284c7" />
                <Text style={styles.successCopyBtnText}>Copy Code</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.successWaBtn}
                onPress={() => handleShareWhatsApp(createdSuccessModal)}
              >
                <Share2 size={14} color="#ffffff" />
                <Text style={styles.successWaBtnText}>Share</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.successDoneBtn}
              onPress={() => setCreatedSuccessModal(null)}
            >
              <Text style={styles.successDoneBtnText}>Done / Return to Dashboard</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 1c: EDIT EXAM MODAL ================= */}
      <Modal visible={Boolean(editExamModal)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '85%' }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Edit Examination</Text>
              <TouchableOpacity onPress={() => setEditExamModal(null)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
              <Text style={styles.label}>Exam Title *</Text>
              <TextInput
                style={styles.input}
                value={editExamModal?.title || ''}
                onChangeText={(t) => setEditExamModal((prev: any) => ({ ...prev, title: t }))}
              />

              <Text style={styles.label}>Subject</Text>
              <View style={styles.pillSelector}>
                {(['MPC', 'Mathematics', 'Physics', 'Chemistry'] as const).map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.pill, (editExamModal?.subject || 'MPC') === s && styles.pillActive]}
                    onPress={() => setEditExamModal((prev: any) => ({ ...prev, subject: s }))}
                  >
                    <Text style={[styles.pillText, (editExamModal?.subject || 'MPC') === s && styles.pillTextActive]}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Duration (Minutes) *</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={String(editExamModal?.duration_minutes || 90)}
                onChangeText={(t) => setEditExamModal((prev: any) => ({ ...prev, duration_minutes: t }))}
              />

              <Text style={styles.label}>Instructions</Text>
              <TextInput
                style={[styles.input, { height: 60, textAlignVertical: 'top' }]}
                multiline
                value={editExamModal?.instructions || ''}
                onChangeText={(t) => setEditExamModal((prev: any) => ({ ...prev, instructions: t }))}
              />

              <TouchableOpacity
                style={styles.saveBtn}
                disabled={savingEdit}
                onPress={handleSaveEditExam}
              >
                {savingEdit ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 2: VIEW QUESTIONS ON PUBLISHED EXAM ================= */}
      <Modal visible={Boolean(questionsExam)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {questionsExam?.title}
                </Text>
                <Text style={styles.modalSubTitle}>
                  Questions ({examQuestionsList.length}) • Join Code: {questionsExam?.join_code}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setQuestionsExam(null)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, marginTop: 10 }}>
              {loadingQuestions ? (
                <ActivityIndicator size="large" color="#059669" style={{ marginVertical: 30 }} />
              ) : examQuestionsList.length === 0 ? (
                <View style={styles.emptyCard}>
                  <HelpCircle size={36} color="#cbd5e1" />
                  <Text style={styles.emptyText}>No questions found for this exam.</Text>
                </View>
              ) : (
                examQuestionsList.map((q, idx) => (
                  <View key={String(q.id)} style={styles.qCard}>
                    <View style={styles.rowBetween}>
                      <View style={styles.qNumBadge}>
                        <Text style={styles.qNumText}>Q{idx + 1}</Text>
                        <Text style={styles.qSubjLabel}>• {q.subject_name || 'MPC'}</Text>
                      </View>
                    </View>
                    <Text style={styles.qText}>{q.question_text}</Text>
                    <View style={styles.optionsGrid}>
                      <Text style={[styles.optItem, q.correct_option === 'A' && styles.optCorrect]}>
                        A) {q.option_a}
                      </Text>
                      <Text style={[styles.optItem, q.correct_option === 'B' && styles.optCorrect]}>
                        B) {q.option_b}
                      </Text>
                      <Text style={[styles.optItem, q.correct_option === 'C' && styles.optCorrect]}>
                        C) {q.option_c}
                      </Text>
                      <Text style={[styles.optItem, q.correct_option === 'D' && styles.optCorrect]}>
                        D) {q.option_d}
                      </Text>
                    </View>
                    {q.explanation ? (
                      <Text style={styles.qExpText}>💡 {q.explanation}</Text>
                    ) : null}
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 3: EXAM RESULTS & PERFORMANCE ================= */}
      <Modal visible={Boolean(resultsExam)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {resultsExam?.title}
                </Text>
                <Text style={styles.modalSubTitle}>
                  Join Code: {resultsExam?.join_code} • Total Participants: {examParticipants.length}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setResultsExam(null)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            {loadingResults ? (
              <ActivityIndicator size="large" color="#0284c7" style={{ marginVertical: 30 }} />
            ) : examParticipants.length === 0 ? (
              <View style={styles.emptyCard}>
                <Users size={36} color="#cbd5e1" />
                <Text style={styles.emptyText}>No students have joined this exam yet.</Text>
                <Text style={styles.emptySubText}>
                  Share Join Code <Text style={{ fontWeight: '800' }}>{resultsExam?.join_code}</Text> with your class to begin testing.
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {examParticipants.map((p, idx) => {
                  const isSubmitted = p.status === 'submitted';
                  const isAutoSubmitted = p.auto_submitted === 1 || p.submission_reason?.includes('AUTO') || p.submission_reason?.includes('violation');
                  return (
                    <View key={String(p.id)} style={styles.partCard}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.partRank}>Rank #{idx + 1}</Text>
                          <Text style={styles.partName}>{p.student_name}</Text>
                          <Text style={styles.partEmail}>{p.student_email}</Text>
                        </View>

                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={styles.partScore}>
                            {p.score} <Text style={{ fontSize: 12, color: '#64748b' }}>pts</Text>
                          </Text>
                          <Text style={styles.partAcc}>{p.accuracy_percentage || 0}% Accuracy</Text>
                        </View>
                      </View>

                      {/* Performance Breakdown: Correct, Wrong, Unanswered */}
                      <View style={styles.partStatsRow}>
                        <Text style={[styles.partStat, { color: '#059669' }]}>
                          ✓ {p.correct_count || 0} Correct
                        </Text>
                        <Text style={[styles.partStat, { color: '#dc2626' }]}>
                          ✗ {p.wrong_count || 0} Wrong
                        </Text>
                        <Text style={[styles.partStat, { color: '#64748b' }]}>
                          - {p.unanswered_count || 0} Unanswered
                        </Text>
                      </View>

                      {/* Status & Actions Row */}
                      <View style={styles.partFooterRow}>
                        {isAutoSubmitted ? (
                          <View style={styles.autoSubBadge}>
                            <ShieldAlert size={12} color="#dc2626" />
                            <Text style={styles.autoSubText}>Auto-Submitted (3 Strikes)</Text>
                          </View>
                        ) : isSubmitted ? (
                          <View style={styles.normalSubBadge}>
                            <CheckCircle2 size={12} color="#059669" />
                            <Text style={styles.normalSubText}>Completed Normally</Text>
                          </View>
                        ) : (
                          <View style={styles.pendingBadge}>
                            <Clock size={12} color="#d97706" />
                            <Text style={styles.pendingText}>In Progress</Text>
                          </View>
                        )}

                        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                          <TouchableOpacity
                            style={styles.reviewPaperBtn}
                            onPress={() => openParticipantPaper(p)}
                          >
                            <FileText size={12} color="#4338ca" />
                            <Text style={styles.reviewPaperBtnText}>Review Paper</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.violationBtn}
                            onPress={() => openParticipantViolations(p)}
                          >
                            <ShieldAlert
                              size={12}
                              color={p.violations_count > 0 ? '#dc2626' : '#64748b'}
                            />
                            <Text style={styles.violationBtnText}>
                              {p.violations_count || 0} Strikes
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 4: PARTICIPANT VIOLATION AUDIT ================= */}
      <Modal visible={Boolean(violationParticipant)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Proctoring Violation Audit</Text>
                <Text style={styles.modalSubTitle}>
                  Student: {violationParticipant?.student_name}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setViolationParticipant(null)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            {loadingViolations ? (
              <ActivityIndicator size="large" color="#dc2626" style={{ marginVertical: 24 }} />
            ) : violationEvents.length === 0 ? (
              <View style={styles.cleanRecordBox}>
                <CheckCircle2 size={32} color="#059669" />
                <Text style={styles.cleanRecordTitle}>Clean Exam Session</Text>
                <Text style={styles.cleanRecordSub}>
                  No screen-focus loss or app-backgrounding violations recorded for this student.
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.violationsNotice}>
                  Detected violations logged in real-time during this examination:
                </Text>
                {violationEvents.map((ev, idx) => {
                  let parsedDetails: any = {};
                  try {
                    parsedDetails = typeof ev.details === 'string' ? JSON.parse(ev.details) : ev.details;
                  } catch {
                    parsedDetails = { raw: ev.details };
                  }
                  return (
                    <View key={String(ev.id || idx)} style={styles.violationCard}>
                      <View style={styles.rowBetween}>
                        <View style={styles.strikeBadge}>
                          <ShieldAlert size={12} color="#dc2626" />
                          <Text style={styles.strikeBadgeText}>Strike #{idx + 1}</Text>
                        </View>
                        <Text style={styles.violationTime}>
                          {ev.created_at ? new Date(ev.created_at).toLocaleTimeString() : 'Recorded'}
                        </Text>
                      </View>
                      <Text style={styles.violationType}>
                        {ev.event_type || 'APP_BACKGROUNDED'}
                      </Text>
                      <Text style={styles.violationDetail}>
                        {parsedDetails?.note || parsedDetails?.reason || 'Student left exam screen or backgrounded app.'}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 4b: PARTICIPANT DETAILED PAPER REVIEW ================= */}
      <Modal visible={Boolean(selectedParticipantPaper)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '92%' }]}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.modalTitle}>Student Paper Review</Text>
                <Text style={styles.modalSubTitle}>
                  Student: {selectedParticipantPaper?.participant?.student_name || 'Participant'} ({selectedParticipantPaper?.participant?.student_email || ''})
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedParticipantPaper(null)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            {selectedParticipantPaper?.loading ? (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#4338ca" />
                <Text style={{ marginTop: 12, fontSize: 13, color: '#64748b', fontWeight: '600' }}>
                  Loading student examination paper...
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
                {/* Summary Score Card */}
                <View style={styles.paperSummaryCard}>
                  <View style={styles.paperSummaryRow}>
                    <View style={styles.paperStatItem}>
                      <Text style={styles.paperStatVal}>
                        {selectedParticipantPaper?.participant?.score ?? selectedParticipantPaper?.summary?.score ?? 0}
                        <Text style={{ fontSize: 13, color: '#64748b' }}> / {selectedParticipantPaper?.summary?.total_marks || selectedParticipantPaper?.questions?.length || 0}</Text>
                      </Text>
                      <Text style={styles.paperStatLbl}>Score</Text>
                    </View>

                    <View style={styles.paperStatItem}>
                      <Text style={[styles.paperStatVal, { color: '#059669' }]}>
                        {selectedParticipantPaper?.participant?.accuracy_percentage ?? selectedParticipantPaper?.summary?.accuracy_percentage ?? 0}%
                      </Text>
                      <Text style={styles.paperStatLbl}>Accuracy</Text>
                    </View>

                    <View style={styles.paperStatItem}>
                      <Text style={[styles.paperStatVal, { color: '#0284c7' }]}>
                        {selectedParticipantPaper?.participant?.correct_count ?? selectedParticipantPaper?.summary?.correct_count ?? 0}
                      </Text>
                      <Text style={styles.paperStatLbl}>Correct</Text>
                    </View>

                    <View style={styles.paperStatItem}>
                      <Text style={[styles.paperStatVal, { color: '#dc2626' }]}>
                        {selectedParticipantPaper?.participant?.wrong_count ?? selectedParticipantPaper?.summary?.wrong_count ?? 0}
                      </Text>
                      <Text style={styles.paperStatLbl}>Wrong</Text>
                    </View>
                  </View>

                  {/* Auto-submission or proctoring strike alert banner */}
                  {(selectedParticipantPaper?.participant?.auto_submitted === 1 ||
                    selectedParticipantPaper?.participant?.submission_reason?.includes('AUTO') ||
                    selectedParticipantPaper?.participant?.submission_reason?.includes('violation')) && (
                    <View style={styles.paperStrikeBanner}>
                      <ShieldAlert size={14} color="#dc2626" style={{ marginTop: 1 }} />
                      <Text style={styles.paperStrikeBannerText}>
                        {selectedParticipantPaper?.participant?.submission_reason || 'Automatically submitted after 3 screen-focus violations.'}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Question-by-Question List */}
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a', marginVertical: 10 }}>
                  Question-by-Question Paper ({selectedParticipantPaper?.questions?.length || 0})
                </Text>

                {(!selectedParticipantPaper?.questions || selectedParticipantPaper.questions.length === 0) ? (
                  <View style={styles.emptyCard}>
                    <BookOpen size={32} color="#cbd5e1" />
                    <Text style={styles.emptyText}>No question records found for this submission.</Text>
                  </View>
                ) : (
                  selectedParticipantPaper.questions.map((q: any, idx: number) => {
                    const studentChoice = q.student_selected_option;
                    const correctChoice = q.correct_option;
                    const isCorrect = q.is_correct;
                    const isAnswered = q.is_answered;

                    return (
                      <View key={String(q.id || idx)} style={styles.paperQCard}>
                        {/* Question header */}
                        <View style={styles.paperQHeader}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={styles.paperQNum}>Q{idx + 1}.</Text>
                            <Text style={styles.paperQSubject}>{q.subject_name || 'MPC'}</Text>
                          </View>

                          {isCorrect ? (
                            <View style={[styles.paperQBadge, { backgroundColor: '#dcfce7' }]}>
                              <CheckCircle2 size={12} color="#15803d" />
                              <Text style={[styles.paperQBadgeText, { color: '#15803d' }]}>Correct (+1)</Text>
                            </View>
                          ) : isAnswered ? (
                            <View style={[styles.paperQBadge, { backgroundColor: '#fee2e2' }]}>
                              <X size={12} color="#dc2626" />
                              <Text style={[styles.paperQBadgeText, { color: '#dc2626' }]}>Incorrect</Text>
                            </View>
                          ) : (
                            <View style={[styles.paperQBadge, { backgroundColor: '#f1f5f9' }]}>
                              <Text style={[styles.paperQBadgeText, { color: '#64748b' }]}>Unanswered (0)</Text>
                            </View>
                          )}
                        </View>

                        {/* Question statement */}
                        <Text style={styles.paperQText}>{q.question_text}</Text>

                        {/* 4 Options */}
                        <View style={styles.paperOptionsList}>
                          {[
                            { key: 'A', text: q.option_a },
                            { key: 'B', text: q.option_b },
                            { key: 'C', text: q.option_c },
                            { key: 'D', text: q.option_d }
                          ].map((opt) => {
                            const isThisCorrect = correctChoice === opt.key;
                            const isStudentSelected = studentChoice === opt.key;

                            let optContainerStyle = styles.paperOptDefault;
                            let optTextStyle = styles.paperOptTextDefault;

                            if (isThisCorrect) {
                              optContainerStyle = styles.paperOptCorrect;
                              optTextStyle = styles.paperOptTextCorrect;
                            } else if (isStudentSelected && !isCorrect) {
                              optContainerStyle = styles.paperOptWrong;
                              optTextStyle = styles.paperOptTextWrong;
                            }

                            return (
                              <View key={opt.key} style={[styles.paperOptRow, optContainerStyle]}>
                                <View style={styles.paperOptKeyBox}>
                                  <Text style={styles.paperOptKeyText}>{opt.key}</Text>
                                </View>
                                <Text style={[styles.paperOptValText, optTextStyle]}>{opt.text}</Text>
                                {isThisCorrect && (
                                  <View style={styles.correctIndicator}>
                                    <Text style={styles.correctIndicatorText}>✓ Correct Answer</Text>
                                  </View>
                                )}
                                {isStudentSelected && !isThisCorrect && (
                                  <View style={styles.wrongIndicator}>
                                    <Text style={styles.wrongIndicatorText}>✗ Student Choice</Text>
                                  </View>
                                )}
                                {isStudentSelected && isThisCorrect && (
                                  <View style={styles.correctIndicator}>
                                    <Text style={styles.correctIndicatorText}>✓ Student Selected</Text>
                                  </View>
                                )}
                              </View>
                            );
                          })}
                        </View>

                        {/* Explanation Note */}
                        <View style={styles.paperExplBox}>
                          <Text style={styles.paperExplTitle}>💡 Explanation &amp; Solution Note:</Text>
                          <Text style={styles.paperExplContent}>
                            {q.explanation || 'Detailed explanation not provided for this question.'}
                          </Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 5: LOGOUT CONFIRMATION ================= */}
      <Modal visible={logoutModal} transparent animationType="fade">
        <View style={styles.modalCenter}>
          <View style={styles.confirmCard}>
            <Text style={styles.modalTitle}>Sign Out?</Text>
            <Text style={{ fontSize: 13, color: '#475569', marginBottom: 16 }}>
              Are you sure you want to log out of your Institute Teacher dashboard?
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setLogoutModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.okBtn, { backgroundColor: '#dc2626' }]}
                onPress={async () => {
                  setLogoutModal(false);
                  await logout();
                }}
              >
                <Text style={styles.okText}>Sign Out</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ecfdf5',
    borderBottomWidth: 1,
    borderBottomColor: '#a7f3d0',
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  bannerText: { fontSize: 12, fontWeight: '700', color: '#065f46', flex: 1 },
  content: { padding: 18, paddingBottom: 60 },

  // Teacher Profile Banner (Matching Reference Screenshot 1)
  profileBanner: {
    backgroundColor: '#4338ca',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#4338ca',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  profileAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#ffffff'
  },
  approvedBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  approvedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5
  },
  profileInstituteSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 3,
    fontWeight: '500'
  },
  profileBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    justifyContent: 'flex-end'
  },
  whiteCreateExamBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2
  },
  whiteCreateExamBtnText: {
    color: '#4338ca',
    fontSize: 12,
    fontWeight: '800'
  },
  translucentSignOutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)'
  },
  translucentSignOutBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center'
  },
  statNum: { fontSize: 20, fontWeight: '900', color: '#0f172a' },
  statNumBig: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    marginVertical: 4
  },
  statLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', marginTop: 2 },
  statLabelUppercase: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.3,
    textAlign: 'center'
  },
  statSubText: {
    fontSize: 9,
    color: '#94a3b8',
    textAlign: 'center'
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 4
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },

  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 8,
    marginTop: 10
  },
  emptyText: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  emptySubText: { fontSize: 12, color: '#64748b', textAlign: 'center', lineHeight: 18 },

  examCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  examTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  subjectChip: {
    backgroundColor: '#e0e7ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5
  },
  subjectChipText: { fontSize: 10, fontWeight: '800', color: '#4338ca' },
  stateExamSub: { fontSize: 11, color: '#64748b', fontWeight: '600' },

  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusPillLive: { backgroundColor: '#dcfce7' },
  statusPillLiveText: { fontSize: 10, fontWeight: '900', color: '#15803d' },
  statusPillScheduled: { backgroundColor: '#fef3c7' },
  statusPillScheduledText: { fontSize: 10, fontWeight: '900', color: '#b45309' },
  statusPillCompleted: { backgroundColor: '#f1f5f9' },
  statusPillCompletedText: { fontSize: 10, fontWeight: '900', color: '#475569' },
  statusPillText: { fontSize: 10, fontWeight: '900' },

  scheduleInfoBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 8,
    marginTop: 8,
    gap: 4
  },
  scheduleRowItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scheduleText: { fontSize: 11, color: '#334155', fontWeight: '600' },

  joinCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 10
  },
  joinCodeLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b'
  },
  joinCodePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  joinCodeText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0284c7',
    letterSpacing: 0.8
  },
  iconActionSmall: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#ffffff'
  },

  participantsRow: { marginTop: 8 },
  participantsText: { fontSize: 12, color: '#475569' },

  cardActionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  resultsBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#0284c7',
    paddingVertical: 8,
    borderRadius: 10
  },
  resultsBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },

  editExamBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10
  },
  editExamBtnText: { color: '#4338ca', fontSize: 11, fontWeight: '800' },

  viewQuestionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10
  },
  viewQuestionsBtnText: { color: '#0284c7', fontSize: 11, fontWeight: '800' },

  deleteExamBtnSmall: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center'
  },

  // Modal styles
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%'
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  modalSubTitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 12, marginBottom: 5 },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a'
  },
  proctorHint: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fef3c7',
    borderRadius: 10,
    padding: 10,
    marginTop: 14
  },
  proctorHintText: { fontSize: 11, color: '#92400e', flex: 1, lineHeight: 16 },

  sectionHeadingBox: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 14,
    marginBottom: 4
  },
  sectionHeadingText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },

  presetRow: { flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  presetChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  presetChipActive: { backgroundColor: '#e0e7ff', borderColor: '#818cf8' },
  presetChipText: { fontSize: 11, color: '#475569', fontWeight: '700' },
  presetChipTextActive: { color: '#4338ca', fontWeight: '800' },

  saveBtn: {
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    marginBottom: 20
  },
  saveBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },

  // Question Management Sub-tabs
  qSubTabRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
    marginVertical: 12
  },
  qSubTab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  qSubTabActive: { backgroundColor: '#ffffff', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, elevation: 2 },
  qSubTabText: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  qSubTabTextActive: { color: '#059669', fontWeight: '800' },

  qCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10
  },
  qNumBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qNumText: { fontSize: 12, fontWeight: '800', color: '#059669' },
  qSubjLabel: { fontSize: 11, color: '#64748b' },
  qText: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginVertical: 6 },
  optionsGrid: { gap: 4, marginTop: 4 },
  optItem: { fontSize: 12, color: '#475569', backgroundColor: '#ffffff', padding: 6, borderRadius: 6 },
  optCorrect: { backgroundColor: '#ecfdf5', color: '#059669', fontWeight: '700', borderWidth: 1, borderColor: '#a7f3d0' },
  qExpText: { fontSize: 11, color: '#64748b', marginTop: 6, fontStyle: 'italic' },

  pillSelector: { flexDirection: 'row', gap: 8, marginBottom: 4, flexWrap: 'wrap' },
  pill: { flex: 1, minWidth: 80, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  pillActive: { backgroundColor: '#ecfdf5', borderColor: '#059669' },
  pillText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  pillTextActive: { color: '#059669', fontWeight: '800' },

  optPill: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  optPillActive: { backgroundColor: '#eff6ff', borderColor: '#0284c7' },
  optPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  optPillTextActive: { color: '#0284c7', fontWeight: '800' },

  templateActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  jsonHint: { fontSize: 11, color: '#64748b', flex: 1 },
  loadTemplateBtn: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  loadTemplateBtnText: { fontSize: 11, fontWeight: '700', color: '#0284c7' },
  jsonTextArea: {
    backgroundColor: '#0f172a',
    color: '#38bdf8',
    fontFamily: 'monospace',
    fontSize: 12,
    borderRadius: 12,
    padding: 12,
    height: 140,
    textAlignVertical: 'top'
  },
  validateBtn: { flex: 1, backgroundColor: '#0284c7', paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  validateBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  stageActionBtn: { flex: 1, backgroundColor: '#4338ca', paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  stageActionBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },

  errorBox: { flexDirection: 'row', gap: 8, backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 10, padding: 10, marginTop: 10 },
  errorTitle: { fontSize: 12, fontWeight: '800', color: '#dc2626', marginBottom: 2 },
  errorItem: { fontSize: 11, color: '#b91c1c', lineHeight: 15 },
  previewBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', borderRadius: 10, padding: 10, marginTop: 10 },
  previewText: { fontSize: 12, fontWeight: '700', color: '#065f46', flex: 1 },
  previewListScroll: { maxHeight: 160, marginTop: 8 },
  previewCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 8,
    marginBottom: 6
  },
  previewQText: { fontSize: 12, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  previewOptionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  previewOpt: { fontSize: 11, color: '#475569', backgroundColor: '#f8fafc', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  previewOptCorrect: { backgroundColor: '#ecfdf5', color: '#059669', fontWeight: '700', borderWidth: 1, borderColor: '#a7f3d0' },

  // Staged Questions in Create Exam Form
  emptyStagedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fef3c7',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10
  },
  emptyStagedText: { fontSize: 12, color: '#92400e', flex: 1, lineHeight: 17 },
  stagedQCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8
  },
  stagedQHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  stagedQNum: { fontSize: 12, fontWeight: '900', color: '#4338ca' },
  stagedQSubject: { fontSize: 11, color: '#64748b' },
  stagedQText: { fontSize: 12, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
  stagedOptionsGrid: { gap: 3 },
  stagedOpt: { fontSize: 11, color: '#475569', backgroundColor: '#ffffff', padding: 5, borderRadius: 5 },
  stagedOptCorrect: { backgroundColor: '#ecfdf5', color: '#059669', fontWeight: '700', borderWidth: 1, borderColor: '#a7f3d0' },
  stagedQExp: { fontSize: 10, color: '#64748b', fontStyle: 'italic', marginTop: 4 },
  stagedImgHint: { fontSize: 10, color: '#0284c7', marginTop: 2 },
  finalPublishBtn: {
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    marginBottom: 20,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3
  },
  finalPublishBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '900' },

  // Success Popup Modal
  successCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center'
  },
  successIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  successTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a', textAlign: 'center' },
  successSub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 3 },
  successJoinCodeBox: {
    backgroundColor: '#f0f9ff',
    borderWidth: 1.5,
    borderColor: '#0284c7',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    width: '100%',
    marginTop: 14
  },
  successJoinLabel: { fontSize: 10, fontWeight: '800', color: '#0284c7', letterSpacing: 0.8 },
  successJoinCode: { fontSize: 26, fontWeight: '900', color: '#0369a1', letterSpacing: 3, marginVertical: 4 },
  successJoinHint: { fontSize: 11, color: '#64748b', textAlign: 'center' },
  successCopyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 10,
    borderRadius: 10
  },
  successCopyBtnText: { color: '#0284c7', fontSize: 12, fontWeight: '800' },
  successWaBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#25D366',
    paddingVertical: 10,
    borderRadius: 10
  },
  successWaBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  successDoneBtn: {
    width: '100%',
    backgroundColor: '#0f172a',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12
  },
  successDoneBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },

  // Results Styles
  partCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10
  },
  partRank: { fontSize: 10, fontWeight: '800', color: '#0284c7', textTransform: 'uppercase' },
  partName: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  partEmail: { fontSize: 11, color: '#64748b' },
  partScore: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  partAcc: { fontSize: 11, fontWeight: '700', color: '#059669' },
  partStatsRow: { flexDirection: 'row', gap: 12, marginTop: 8, backgroundColor: '#f8fafc', padding: 6, borderRadius: 8 },
  partStat: { fontSize: 11, fontWeight: '700' },
  partFooterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  autoSubBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fee2e2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  autoSubText: { fontSize: 11, fontWeight: '800', color: '#dc2626' },
  normalSubBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  normalSubText: { fontSize: 11, fontWeight: '700', color: '#15803d' },
  pendingBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  pendingText: { fontSize: 11, fontWeight: '700', color: '#b45309' },
  reviewPaperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8
  },
  reviewPaperBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4338ca'
  },
  violationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8
  },
  violationBtnText: { fontSize: 11, fontWeight: '700', color: '#475569' },

  // Violations Modal
  cleanRecordBox: { alignItems: 'center', padding: 24, gap: 8 },
  cleanRecordTitle: { fontSize: 16, fontWeight: '800', color: '#059669' },
  cleanRecordSub: { fontSize: 12, color: '#64748b', textAlign: 'center' },
  violationsNotice: { fontSize: 12, color: '#dc2626', fontWeight: '700', marginBottom: 12 },
  violationCard: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 10, padding: 10, marginBottom: 8 },
  strikeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  strikeBadgeText: { fontSize: 11, fontWeight: '800', color: '#dc2626' },
  violationTime: { fontSize: 11, color: '#991b1b', fontStyle: 'italic' },
  violationType: { fontSize: 12, fontWeight: '800', color: '#7f1d1d', marginTop: 4 },
  violationDetail: { fontSize: 11, color: '#991b1b', marginTop: 2 },

  // Paper Review Modal Styles
  paperSummaryCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8
  },
  paperSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center'
  },
  paperStatItem: {
    alignItems: 'center'
  },
  paperStatVal: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0f172a'
  },
  paperStatLbl: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 2
  },
  paperStrikeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    padding: 8,
    marginTop: 10
  },
  paperStrikeBannerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#dc2626',
    flex: 1
  },
  paperQCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12
  },
  paperQHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  paperQNum: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a'
  },
  paperQSubject: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b'
  },
  paperQBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6
  },
  paperQBadgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  paperQText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 19,
    marginBottom: 10
  },
  paperOptionsList: {
    gap: 6,
    marginBottom: 10
  },
  paperOptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1
  },
  paperOptDefault: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0'
  },
  paperOptCorrect: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0'
  },
  paperOptWrong: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca'
  },
  paperOptKeyBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8
  },
  paperOptKeyText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155'
  },
  paperOptValText: {
    flex: 1,
    fontSize: 12,
    color: '#334155'
  },
  paperOptTextDefault: {
    color: '#334155'
  },
  paperOptTextCorrect: {
    color: '#065f46',
    fontWeight: '700'
  },
  paperOptTextWrong: {
    color: '#991b1b',
    fontWeight: '700'
  },
  correctIndicator: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  correctIndicatorText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#15803d'
  },
  wrongIndicator: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  wrongIndicatorText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#dc2626'
  },
  paperExplBox: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 8,
    padding: 8,
    marginTop: 4
  },
  paperExplTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803d',
    marginBottom: 3
  },
  paperExplContent: {
    fontSize: 11,
    color: '#166534',
    lineHeight: 16
  },

  // Logout modal
  modalCenter: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  confirmCard: { backgroundColor: '#ffffff', borderRadius: 20, padding: 20, width: '100%', maxWidth: 360 },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#f1f5f9', alignItems: 'center' },
  cancelText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  okBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  okText: { fontSize: 13, fontWeight: '800', color: '#ffffff' }
});
