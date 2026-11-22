import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Building2,
  PlusCircle,
  FileUp,
  Users,
  Clock,
  ShieldAlert,
  Copy,
  Check,
  Award,
  AlertTriangle,
  LogIn,
  UserPlus,
  CheckCircle2,
  FileCheck2,
  RefreshCw,
  Search,
  BookOpen
} from 'lucide-react';

interface QuestionImportPayload {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: 'A' | 'B' | 'C' | 'D';
  subject?: string;
  chapter?: string;
  marks?: number;
  explanation?: string;
}

export const TeacherPortal: React.FC = () => {
  const [teacherToken, setTeacherToken] = useState<string | null>(
    localStorage.getItem('cetbuddy_teacher_token')
  );
  const [teacherProfile, setTeacherProfile] = useState<any>(null);

  // Auth form states
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Register form fields
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regInstitute, setRegInstitute] = useState('Sri Chaitanya Educational Institute');
  const [regQualification, setRegQualification] = useState('M.Sc Mathematics');
  const [regSubjects, setRegSubjects] = useState('Mathematics, Physics');
  const [regExperience, setRegExperience] = useState('6');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  // Teacher Dashboard data
  const [myExams, setMyExams] = useState<any[]>([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create Exam modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamSubject, setNewExamSubject] = useState('Full Mock Test (MPC)');
  const [newExamDuration, setNewExamDuration] = useState('60');
  const [newExamQuestionsCount, setNewExamQuestionsCount] = useState('30');
  const [newExamInstructions, setNewExamInstructions] = useState(
    'Three-strike proctoring is active. Switching tabs or exiting the app 3 times will automatically submit your exam.'
  );
  const [creatingExam, setCreatingExam] = useState(false);

  // Bulk Import modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedExamForImport, setSelectedExamForImport] = useState<any | null>(null);
  const [rawJson, setRawJson] = useState('');
  const [parsedQuestions, setParsedQuestions] = useState<QuestionImportPayload[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [importingQuestions, setImportingQuestions] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  // Results & Proctoring modal
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [inspectingExam, setInspectingExam] = useState<any | null>(null);
  const [examResults, setExamResults] = useState<any[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);

  // Proctoring audit details modal
  const [selectedParticipantAudit, setSelectedParticipantAudit] = useState<any | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Helper fetch with teacher authorization
  const teacherFetch = async (endpoint: string, options: RequestInit = {}) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {})
    };
    if (teacherToken) {
      headers['Authorization'] = `Bearer ${teacherToken}`;
    }
    const res = await fetch(endpoint, { ...options, headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || `Request failed with code ${res.status}`);
    }
    return data;
  };

  const loadMyExams = async () => {
    if (!teacherToken) return;
    setLoadingExams(true);
    try {
      const res = await teacherFetch('/api/institute/exams/my-exams');
      if (res.success) {
        setMyExams(res.exams || []);
      }
    } catch (err: any) {
      console.error('Failed loading teacher exams:', err);
    } finally {
      setLoadingExams(false);
    }
  };

  // Verify stored session on mount
  useEffect(() => {
    const savedProfile = localStorage.getItem('cetbuddy_teacher_profile');
    if (savedProfile) {
      try {
        setTeacherProfile(JSON.parse(savedProfile));
      } catch (e) {}
    }
    if (teacherToken) {
      loadMyExams();
    }
  }, [teacherToken]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/teacher/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Login failed');
      }
      setTeacherToken(data.token);
      setTeacherProfile(data.user);
      localStorage.setItem('cetbuddy_teacher_token', data.token);
      localStorage.setItem('cetbuddy_teacher_profile', JSON.stringify(data.user));
      setAuthSuccess('Welcome back, ' + data.user.full_name);
    } catch (err: any) {
      setAuthError(err.message || 'Unable to sign in as teacher.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    if (regPassword !== regConfirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    if (regPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/teacher/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: regFullName.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim(),
          institute_name: regInstitute.trim(),
          qualification: regQualification.trim(),
          subjects_taught: regSubjects.trim(),
          experience_years: parseInt(regExperience, 10) || 0,
          password: regPassword
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Registration failed');
      }
      setAuthSuccess(
        data.message ||
          'Registration submitted successfully! Your account is in PENDING review. Admin will approve your account shortly.'
      );
      setAuthMode('login');
      setLoginEmail(regEmail);
    } catch (err: any) {
      setAuthError(err.message || 'Failed submitting teacher registration.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('cetbuddy_teacher_token');
    localStorage.removeItem('cetbuddy_teacher_profile');
    setTeacherToken(null);
    setTeacherProfile(null);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingExam(true);
    try {
      const res = await teacherFetch('/api/institute/exams/create', {
        method: 'POST',
        body: JSON.stringify({
          title: newExamTitle.trim(),
          subject: newExamSubject,
          duration_minutes: parseInt(newExamDuration, 10) || 60,
          total_questions: parseInt(newExamQuestionsCount, 10) || 30,
          instructions: newExamInstructions.trim(),
          status: 'published'
        })
      });
      if (res.success) {
        setShowCreateModal(false);
        setNewExamTitle('');
        loadMyExams();
        alert(`Exam Created Successfully! Join Code: ${res.exam?.join_code}`);
      }
    } catch (err: any) {
      alert(err.message || 'Failed creating exam');
    } finally {
      setCreatingExam(false);
    }
  };

  const validateJson = (jsonString: string) => {
    setValidationError(null);
    setParsedQuestions([]);
    if (!jsonString.trim()) return;

    try {
      const parsed = JSON.parse(jsonString);
      if (!Array.isArray(parsed)) {
        setValidationError('Invalid format: Root element must be a JSON array of question objects [ ... ].');
        return;
      }
      if (parsed.length === 0) {
        setValidationError('JSON array is empty. Please include at least one question.');
        return;
      }

      for (let i = 0; i < parsed.length; i++) {
        const item = parsed[i];
        if (!item.question_text || typeof item.question_text !== 'string') {
          setValidationError(`Question #${i + 1} is missing a valid "question_text".`);
          return;
        }
        if (!item.option_a || !item.option_b || !item.option_c || !item.option_d) {
          setValidationError(`Question #${i + 1} must provide all 4 options: option_a, option_b, option_c, option_d.`);
          return;
        }
        const opt = String(item.correct_option || '').trim().toUpperCase();
        if (!['A', 'B', 'C', 'D'].includes(opt)) {
          setValidationError(`Question #${i + 1} "correct_option" must be 'A', 'B', 'C', or 'D'. Received: "${item.correct_option}"`);
          return;
        }
      }

      setParsedQuestions(parsed);
    } catch (e: any) {
      setValidationError('Syntax Error: ' + e.message);
    }
  };

  const handleBulkImportQuestions = async () => {
    if (!selectedExamForImport || parsedQuestions.length === 0) return;
    setImportingQuestions(true);
    setImportSuccessMsg(null);
    try {
      const res = await teacherFetch(`/api/institute/exams/${selectedExamForImport.id}/bulk-import`, {
        method: 'POST',
        body: JSON.stringify({ questions: parsedQuestions })
      });
      if (res.success) {
        setImportSuccessMsg(
          `Successfully imported ${res.imported_count} questions into "${selectedExamForImport.title}"!`
        );
        loadMyExams();
        setTimeout(() => {
          setShowImportModal(false);
          setRawJson('');
          setParsedQuestions([]);
          setImportSuccessMsg(null);
        }, 1500);
      }
    } catch (err: any) {
      alert(err.message || 'Failed importing questions into exam.');
    } finally {
      setImportingQuestions(false);
    }
  };

  const handleOpenResults = async (exam: any) => {
    setInspectingExam(exam);
    setShowResultsModal(true);
    setLoadingResults(true);
    try {
      const res = await teacherFetch(`/api/institute/exams/${exam.id}/results`);
      if (res.success) {
        setExamResults(res.participants || []);
      }
    } catch (err: any) {
      alert(err.message || 'Failed loading exam results.');
    } finally {
      setLoadingResults(false);
    }
  };

  const handleOpenProctoringAudit = async (participant: any) => {
    if (!inspectingExam) return;
    setSelectedParticipantAudit(participant);
    setLoadingAudit(true);
    try {
      const res = await teacherFetch(
        `/api/institute/exams/${inspectingExam.id}/violations/${participant.participant_id}`
      );
      if (res.success) {
        setAuditLogs(res.violations || []);
      }
    } catch (err: any) {
      alert(err.message || 'Failed loading proctoring logs.');
    } finally {
      setLoadingAudit(false);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const sampleJsonTemplate = `[
  {
    "question_text": "In a triangle ABC, if angles are in the ratio 1:2:3, find the ratio of their corresponding opposite sides.",
    "option_a": "1 : sqrt(3) : 2",
    "option_b": "1 : 2 : 3",
    "option_c": "sqrt(3) : 2 : 1",
    "option_d": "2 : sqrt(3) : 1",
    "correct_option": "A",
    "subject": "Mathematics",
    "chapter": "Properties of Triangles",
    "marks": 1,
    "explanation": "Angles are 30°, 60°, 90°. By Sine Rule, a:b:c = sin(30°):sin(60°):sin(90°) = 1/2 : sqrt(3)/2 : 1 = 1 : sqrt(3) : 2."
  },
  {
    "question_text": "A block of mass 2 kg is pulled on a frictionless horizontal plane with a constant force of 10 N. The acceleration produced is:",
    "option_a": "2 m/s²",
    "option_b": "5 m/s²",
    "option_c": "10 m/s²",
    "option_d": "20 m/s²",
    "correct_option": "B",
    "subject": "Physics",
    "chapter": "Laws of Motion",
    "marks": 1,
    "explanation": "a = F / m = 10 N / 2 kg = 5 m/s²."
  }
]`;

  // -------------------------------------------------------------
  // If Not Authenticated as Teacher: Display Login / Register Card
  // -------------------------------------------------------------
  if (!teacherToken) {
    return (
      <div className="max-w-2xl mx-auto py-10 px-4">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xl overflow-hidden">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-sky-600 to-indigo-700 p-8 text-white text-center">
            <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-3 backdrop-blur-sm">
              <Building2 className="w-8 h-8 text-sky-200" />
            </div>
            <h2 className="text-2xl font-black">Teacher &amp; Faculty Web Portal</h2>
            <p className="text-sky-100 text-xs mt-1">
              Create proctored examinations, bulk import questions via JSON, and monitor real-time 3-strike student submissions.
            </p>

            <div className="flex justify-center space-x-2 mt-6">
              <button
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`px-5 py-2 rounded-xl text-xs font-bold transition flex items-center ${
                  authMode === 'login'
                    ? 'bg-white text-sky-700 shadow-md'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 mr-1.5" />
                Teacher Sign In
              </button>
              <button
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`px-5 py-2 rounded-xl text-xs font-bold transition flex items-center ${
                  authMode === 'register'
                    ? 'bg-white text-sky-700 shadow-md'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                Faculty Registration
              </button>
            </div>
          </div>

          <div className="p-8">
            {authError && (
              <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start space-x-3 text-rose-800 text-xs">
                <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Authentication Notice</div>
                  <div>{authError}</div>
                </div>
              </div>
            )}

            {authSuccess && (
              <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start space-x-3 text-emerald-800 text-xs">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Status Update</div>
                  <div>{authSuccess}</div>
                </div>
              </div>
            )}

            {authMode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Teacher Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="e.g. anand.rao@srichaitanya.edu.in"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your teacher password"
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500 font-medium"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-sky-600/30 transition"
                  >
                    {authLoading ? 'Verifying Faculty Credentials...' : 'Sign In to Teacher Dashboard'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="e.g. Dr. K. Venkatesh"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="faculty@college.edu.in"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Junior College / Institute Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regInstitute}
                      onChange={(e) => setRegInstitute(e.target.value)}
                      placeholder="Sri Chaitanya / Narayana Junior College"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Qualification
                    </label>
                    <input
                      type="text"
                      required
                      value={regQualification}
                      onChange={(e) => setRegQualification(e.target.value)}
                      placeholder="e.g. M.Sc, Ph.D, B.Tech"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Subjects Handled
                    </label>
                    <input
                      type="text"
                      required
                      value={regSubjects}
                      onChange={(e) => setRegSubjects(e.target.value)}
                      placeholder="Mathematics, Physics"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Experience (Years)
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={regExperience}
                      onChange={(e) => setRegExperience(e.target.value)}
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Choose Password
                    </label>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800">
                  ⚠️ Note: Teacher registrations are set to <strong>PENDING</strong> status. An administrator must approve your application before you can publish exams.
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition"
                  >
                    {authLoading ? 'Submitting Application...' : 'Register Teacher Account'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // If Authenticated: Display Full Teacher Dashboard & Exam Manager
  // -------------------------------------------------------------
  const totalParticipantsJoined = myExams.reduce(
    (acc, ex) => acc + (parseInt(ex.participant_count, 10) || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Teacher Profile Banner */}
      <div className="bg-gradient-to-r from-sky-700 via-indigo-700 to-purple-800 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md border border-white/20">
            <GraduationCap className="w-8 h-8 text-sky-200" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-black">
                {teacherProfile?.full_name || teacherProfile?.name || 'Faculty Member'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-400/20 text-emerald-200 border border-emerald-400/40">
                Approved Faculty
              </span>
            </div>
            <p className="text-xs text-sky-100 mt-1">
              {teacherProfile?.institute_name || 'Sri Chaitanya Educational Institute'} •{' '}
              {teacherProfile?.qualification || 'Senior Faculty'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 bg-white text-sky-800 hover:bg-sky-50 text-xs font-extrabold rounded-xl shadow-md transition flex items-center"
          >
            <PlusCircle className="w-4 h-4 mr-1.5 text-sky-600" />
            Create Exam
          </button>
          <button
            onClick={handleLogout}
            className="px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl transition"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">
            Total Exams Created
          </div>
          <div className="text-3xl font-black text-slate-800 mt-2">{myExams.length}</div>
          <div className="text-xs text-slate-400 mt-1">Proctored CBT tests</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">
            Students Participated
          </div>
          <div className="text-3xl font-black text-emerald-600 mt-2">
            {totalParticipantsJoined}
          </div>
          <div className="text-xs text-slate-400 mt-1">Joined via Join Code</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">
            Proctoring Protection
          </div>
          <div className="text-3xl font-black text-indigo-600 mt-2">3 Strikes</div>
          <div className="text-xs text-slate-400 mt-1">Auto-submit on 3rd violation</div>
        </div>
      </div>

      {/* Exams List & Management */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <BookOpen className="w-4 h-4 text-sky-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              My Created Examinations ({myExams.length})
            </span>
          </div>
          <button
            onClick={loadMyExams}
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200/60 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loadingExams ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="text-xs uppercase font-bold text-slate-400 border-b border-slate-100">
              <tr>
                <th className="px-6 py-3">Exam Title &amp; Subject</th>
                <th className="px-6 py-3">Join Code (For Students)</th>
                <th className="px-6 py-3">Duration &amp; Qs</th>
                <th className="px-6 py-3">Participants</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingExams ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400 text-xs">
                    Loading your exams...
                  </td>
                </tr>
              ) : myExams.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-xs">
                    You haven't created any exams yet. Click "Create Exam" above to get started!
                  </td>
                </tr>
              ) : (
                myExams.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{ex.title}</div>
                      <div className="text-xs text-sky-600 font-semibold">{ex.subject || 'MPC'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-sm font-black bg-sky-50 text-sky-700 px-3 py-1 rounded-lg border border-sky-200">
                          {ex.join_code}
                        </span>
                        <button
                          onClick={() => copyCode(ex.join_code)}
                          title="Copy join code to share with students"
                          className="p-1.5 text-slate-400 hover:text-sky-600 rounded hover:bg-slate-100"
                        >
                          {copiedCode === ex.join_code ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div className="font-semibold text-slate-700">
                        {ex.duration_minutes || 60} mins
                      </div>
                      <div className="text-slate-400">
                        {ex.total_questions || 30} Qs ({ex.total_marks || 30} marks)
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <span className="font-bold text-slate-800">
                        {ex.participant_count || 0}
                      </span>{' '}
                      students
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {ex.status || 'PUBLISHED'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setSelectedExamForImport(ex);
                          setShowImportModal(true);
                          setRawJson(sampleJsonTemplate);
                          validateJson(sampleJsonTemplate);
                        }}
                        className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg border border-indigo-200 transition"
                      >
                        <FileUp className="w-3.5 h-3.5 inline mr-1" />
                        Bulk Import JSON
                      </button>
                      <button
                        onClick={() => handleOpenResults(ex)}
                        className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-lg shadow-sm transition"
                      >
                        Results &amp; Proctoring
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Create Exam Modal */}
      {/* ------------------------------------------------------------------ */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">Create New Proctored Exam</h4>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Exam Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Weekly Grand Test - Mathematics Trigonometry"
                  value={newExamTitle}
                  onChange={(e) => setNewExamTitle(e.target.value)}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Subject</label>
                  <select
                    value={newExamSubject}
                    onChange={(e) => setNewExamSubject(e.target.value)}
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500 font-medium"
                  >
                    <option value="Full Mock Test (MPC)">Full Mock Test (MPC)</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    required
                    min="10"
                    max="180"
                    value={newExamDuration}
                    onChange={(e) => setNewExamDuration(e.target.value)}
                    className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Total Questions Count
                </label>
                <input
                  type="number"
                  required
                  min="5"
                  max="160"
                  value={newExamQuestionsCount}
                  onChange={(e) => setNewExamQuestionsCount(e.target.value)}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500 font-medium"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Student Instructions
                </label>
                <textarea
                  rows={3}
                  value={newExamInstructions}
                  onChange={(e) => setNewExamInstructions(e.target.value)}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                />
              </div>

              <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-[11px] text-sky-800">
                ℹ️ Once created, a unique 6-character <strong>Join Code</strong> will be generated. You can share this code with your classroom or junior college students.
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingExam}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md transition"
                >
                  {creatingExam ? 'Generating Join Code...' : 'Create & Publish Exam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Bulk JSON Import Modal */}
      {/* ------------------------------------------------------------------ */}
      {showImportModal && selectedExamForImport && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h4 className="font-extrabold text-slate-900 text-lg flex items-center">
                  <FileUp className="w-5 h-5 mr-2 text-indigo-600" />
                  Bulk Import Questions from JSON
                </h4>
                <p className="text-xs text-slate-500">
                  Import into: <span className="font-bold text-slate-700">{selectedExamForImport.title}</span> (Code: {selectedExamForImport.join_code})
                </p>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {importSuccessMsg && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center space-x-3 text-emerald-800 text-xs font-bold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <div>{importSuccessMsg}</div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">Paste JSON Questions Array</label>
                  <button
                    onClick={() => {
                      setRawJson(sampleJsonTemplate);
                      validateJson(sampleJsonTemplate);
                    }}
                    className="text-[11px] font-bold text-indigo-600 hover:underline"
                  >
                    Load Sample Template
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={rawJson}
                  onChange={(e) => {
                    setRawJson(e.target.value);
                    validateJson(e.target.value);
                  }}
                  placeholder="Paste JSON array [ { question_text, option_a, option_b, option_c, option_d, correct_option }, ... ]"
                  className="w-full font-mono text-xs p-3 bg-slate-900 text-sky-300 border border-slate-700 rounded-xl outline-none focus:border-indigo-500"
                />
              </div>

              {validationError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold flex items-start space-x-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <div>{validationError}</div>
                </div>
              )}

              {parsedQuestions.length > 0 && !validationError && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                      ✓ Ready to Import: {parsedQuestions.length} Questions Validated
                    </span>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 rounded-xl p-3 bg-slate-50">
                    {parsedQuestions.map((q, idx) => (
                      <div key={idx} className="bg-white p-3 rounded-lg border border-slate-200 text-xs space-y-1">
                        <div className="font-bold text-slate-800">
                          {idx + 1}. {q.question_text}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1">
                          <span className={q.correct_option === 'A' ? 'font-bold text-emerald-700' : ''}>
                            (A) {q.option_a}
                          </span>
                          <span className={q.correct_option === 'B' ? 'font-bold text-emerald-700' : ''}>
                            (B) {q.option_b}
                          </span>
                          <span className={q.correct_option === 'C' ? 'font-bold text-emerald-700' : ''}>
                            (C) {q.option_c}
                          </span>
                          <span className={q.correct_option === 'D' ? 'font-bold text-emerald-700' : ''}>
                            (D) {q.option_d}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importingQuestions || parsedQuestions.length === 0 || !!validationError}
                onClick={handleBulkImportQuestions}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md transition"
              >
                {importingQuestions ? 'Importing...' : `Import ${parsedQuestions.length} Questions`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Results & Proctoring Submissions Modal */}
      {/* ------------------------------------------------------------------ */}
      {showResultsModal && inspectingExam && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h4 className="font-extrabold text-slate-900 text-lg">
                  Student Results &amp; Proctoring Logs
                </h4>
                <p className="text-xs text-slate-500">
                  Exam: <span className="font-bold text-slate-700">{inspectingExam.title}</span> • Join Code: <span className="font-mono text-sky-700 font-bold">{inspectingExam.join_code}</span>
                </p>
              </div>
              <button
                onClick={() => setShowResultsModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingResults ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Loading participant results...
                </div>
              ) : examResults.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No students have joined or submitted this exam yet.
                </div>
              ) : (
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="text-xs uppercase font-bold text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-3">Rank &amp; Student</th>
                      <th className="px-4 py-3">Score &amp; Accuracy</th>
                      <th className="px-4 py-3">Time Taken</th>
                      <th className="px-4 py-3">Submission Type</th>
                      <th className="px-4 py-3 text-right">Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {examResults.map((p, idx) => (
                      <tr key={p.participant_id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center space-x-2">
                            <span className="w-6 h-6 rounded-full bg-slate-100 font-bold text-xs flex items-center justify-center text-slate-700">
                              #{idx + 1}
                            </span>
                            <div>
                              <div className="font-bold text-slate-900">{p.student_name}</div>
                              <div className="text-[11px] text-slate-400">{p.student_email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <div className="font-bold text-emerald-700">
                            {p.score ?? p.correct_count ?? 0} Marks
                          </div>
                          <div className="text-slate-400">
                            {p.correct_count || 0} Correct • {p.incorrect_count || 0} Wrong
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          {p.time_taken_seconds
                            ? `${Math.floor(p.time_taken_seconds / 60)}m ${p.time_taken_seconds % 60}s`
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          {p.submission_reason === 'AUTO_SUBMITTED_AFTER_3_VIOLATIONS' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                              <ShieldAlert className="w-3 h-3 mr-1" />
                              Auto-Submitted (3 Strikes)
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Submitted Normally
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            onClick={() => handleOpenProctoringAudit(p)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                          >
                            Violations Log
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Detailed Proctoring 3-Strike Audit Modal */}
      {/* ------------------------------------------------------------------ */}
      {selectedParticipantAudit && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg flex items-center">
                <ShieldAlert className="w-5 h-5 text-amber-600 mr-2" />
                Proctoring Audit Log
              </h4>
              <button
                onClick={() => setSelectedParticipantAudit(null)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
              <div>
                <span className="font-bold text-slate-700">Student:</span>{' '}
                {selectedParticipantAudit.student_name} ({selectedParticipantAudit.student_email})
              </div>
              <div>
                <span className="font-bold text-slate-700">Exam:</span> {inspectingExam?.title}
              </div>
              <div>
                <span className="font-bold text-slate-700">Final Status:</span>{' '}
                <span
                  className={
                    selectedParticipantAudit.submission_reason ===
                    'AUTO_SUBMITTED_AFTER_3_VIOLATIONS'
                      ? 'text-rose-600 font-bold'
                      : 'text-emerald-600 font-bold'
                  }
                >
                  {selectedParticipantAudit.submission_reason || 'SUBMITTED_NORMALLY'}
                </span>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {loadingAudit ? (
                <div className="py-6 text-center text-slate-400 text-xs">Loading audit entries...</div>
              ) : auditLogs.length === 0 ? (
                <div className="py-6 text-center text-emerald-600 text-xs font-semibold">
                  ✓ Clean Exam: No tab switches or proctoring violations recorded for this student.
                </div>
              ) : (
                auditLogs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-rose-800">
                        Violation #{log.violation_count || idx + 1}: {log.violation_type || 'Tab Switch / App Backgrounded'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : 'Recorded'}
                      </span>
                    </div>
                    <div className="text-[11px] text-rose-600">
                      {log.details || `Strike ${idx + 1} logged on proctoring server.`}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedParticipantAudit(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
