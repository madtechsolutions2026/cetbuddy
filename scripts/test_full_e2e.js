const assert = require('assert');
const http = require('http');
const crypto = require('crypto');
const path = require('path');
const backendModulesPath = path.resolve(__dirname, '../backend');
const bcrypt = require(require.resolve('bcryptjs', { paths: [backendModulesPath] }));
const dotenv = require(require.resolve('dotenv', { paths: [backendModulesPath] }));

dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });
const app = require('../backend/src/server');
const { query, getPool } = require('../backend/src/db/db');

const PORT = 5099;
const BASE = `http://127.0.0.1:${PORT}/api`;

async function api(endpoint, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

function futureDateStr(daysAhead = 5) {
  const d = new Date(Date.now() + daysAhead * 86400 * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function dayShortFromDate(dateStr) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[new Date(dateStr).getDay()];
}

async function main() {
  const ts = Date.now();
  const tempUserIds = [];
  const cleanup = {
    questionIds: [],
    testIds: [],
    paperIds: [],
    formulaIds: [],
    materialIds: [],
    updateIds: [],
    examIds: [],
    slotIds: [],
    demoIds: [],
    requestIds: []
  };

  await app.initDatabase();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`\n=== E2E Test Server listening on http://127.0.0.1:${PORT} ===`);

  const passed = [];
  const check = (name) => {
    passed.push(name);
    console.log(`  [PASS] ${name}`);
  };

  try {
    // -------------------------------------------------------------------------
    // 0. Health & Public Home Dashboard
    // -------------------------------------------------------------------------
    const health = await api('/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.success, true);
    check('Health endpoint connected to MySQL eapcet');

    // Create temporary Admin & Teacher test users directly in DB with ephemeral runtime secrets
    const testPwd = `E2E_${crypto.randomBytes(6).toString('hex')}!9`;
    const pwdHash = await bcrypt.hash(testPwd, 10);

    const adminEmail = `e2e_admin_${ts}@cetbuddy.test`;
    const insAdm = await query(
      "INSERT INTO users (name, email, phone, password_hash, role, state_exam, is_active) VALUES (?, ?, ?, ?, 'admin', 'AP_EAPCET', 1)",
      [`E2E Admin ${ts}`, adminEmail, `9100${String(ts).slice(-6)}`, pwdHash]
    );
    tempUserIds.push(insAdm.insertId);

    const teacherEmail = `e2e_teacher_${ts}@cetbuddy.test`;
    const insTeach = await query(
      "INSERT INTO users (name, email, phone, password_hash, role, state_exam, is_active) VALUES (?, ?, ?, ?, 'teacher', 'TS_EAPCET', 1)",
      [`E2E Teacher ${ts}`, teacherEmail, `9200${String(ts).slice(-6)}`, pwdHash]
    );
    tempUserIds.push(insTeach.insertId);

    // -------------------------------------------------------------------------
    // 1. Auth: Student Signup, Validation, Duplicate Check, Forgot/Reset, Teacher/Admin Login
    // -------------------------------------------------------------------------
    const badSignup = await api('/auth/student/signup', {
      method: 'POST',
      body: { full_name: 'Incomplete' }
    });
    assert.strictEqual(badSignup.status, 400);
    check('Student signup rejects missing required fields');

    const studentEmail = `e2e_student_${ts}@cetbuddy.test`;
    const studentPhone = `9300${String(ts).slice(-6)}`;
    const stSignup = await api('/auth/student/signup', {
      method: 'POST',
      body: {
        full_name: `E2E Student ${ts}`,
        phone: studentPhone,
        email: studentEmail,
        password: testPwd,
        class_year: 'Intermediate 2nd Year',
        state: 'AP',
        district: 'Guntur'
      }
    });
    assert.strictEqual(stSignup.status, 201);
    assert.ok(stSignup.data.token);
    tempUserIds.push(stSignup.data.user.id);
    check('Student signup creates account & returns JWT');

    const dupSignup = await api('/auth/student/signup', {
      method: 'POST',
      body: {
        full_name: 'Duplicate Test',
        phone: studentPhone,
        email: studentEmail,
        password: testPwd,
        class_year: 'Intermediate 1st Year',
        state: 'TS',
        district: 'Hyderabad'
      }
    });
    assert.strictEqual(dupSignup.status, 409);
    check('Duplicate email/mobile signup rejected with 409');

    // Second student for double-booking & 3-strike auto-submit tests
    const st2Email = `e2e_student2_${ts}@cetbuddy.test`;
    const st2Phone = `9400${String(ts).slice(-6)}`;
    const st2Signup = await api('/auth/student/signup', {
      method: 'POST',
      body: {
        full_name: `E2E StudentTwo ${ts}`,
        phone: st2Phone,
        email: st2Email,
        password: testPwd,
        class_year: 'EAPCET Long Term',
        state: 'TS',
        district: 'Warangal'
      }
    });
    assert.strictEqual(st2Signup.status, 201);
    tempUserIds.push(st2Signup.data.user.id);
    const student2Token = st2Signup.data.token;

    // Forgot & Reset Password flow
    const fp = await api('/auth/forgot-password', { method: 'POST', body: { email: studentEmail } });
    assert.strictEqual(fp.status, 200);
    assert.ok(fp.data.verification_code);
    const newStudentPwd = `New_${testPwd}`;
    const rp = await api('/auth/reset-password', {
      method: 'POST',
      body: { email: studentEmail, reset_code: fp.data.verification_code, new_password: newStudentPwd }
    });
    assert.strictEqual(rp.status, 200);

    const stLogin = await api('/auth/student/login', {
      method: 'POST',
      body: { email: studentEmail, password: newStudentPwd }
    });
    assert.strictEqual(stLogin.status, 200);
    const studentToken = stLogin.data.token;
    check('Forgot Password + Reset + Student Login flow works');

    const meRes = await api('/auth/me', { token: studentToken });
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.data.user.district, 'Guntur');

    // Update student profile
    const profUpd = await api('/auth/profile', {
      method: 'PUT',
      token: studentToken,
      body: { full_name: `E2E Student Updated`, district: 'Vijayawada' }
    });
    assert.strictEqual(profUpd.status, 200);
    assert.strictEqual(profUpd.data.user.district, 'Vijayawada');
    check('Profile update persists in MySQL');

    // Tutor signup
    const tutorEmail = `e2e_tutor_${ts}@cetbuddy.test`;
    const tutorPhone = `9500${String(ts).slice(-6)}`;
    const tutSignup = await api('/auth/tutor/signup', {
      method: 'POST',
      body: {
        full_name: `E2E Tutor ${ts}`,
        phone: tutorPhone,
        email: tutorEmail,
        password: testPwd,
        qualification: 'M.Tech IIT Hyderabad',
        college_university: 'IIT Hyderabad',
        subjects: ['Physics', 'Mathematics'],
        experience_years: 7,
        gender: 'female',
        state: 'TS',
        district: 'Hyderabad',
        languages: ['English', 'Telugu'],
        classes_taught: ['Intermediate 2nd Year', 'EAPCET Long Term'],
        teaching_mode: 'both'
      }
    });
    assert.strictEqual(tutSignup.status, 201);
    tempUserIds.push(tutSignup.data.user.id);
    const tutorToken = tutSignup.data.token;
    const tutorUserId = tutSignup.data.user.id;
    check('Tutor signup creates pending tutor profile');

    // Admin & Teacher login
    const admLogin = await api('/auth/admin/login', { method: 'POST', body: { email: adminEmail, password: testPwd } });
    assert.strictEqual(admLogin.status, 200);
    const adminToken = admLogin.data.token;

    const teachLogin = await api('/auth/teacher/login', { method: 'POST', body: { email: teacherEmail, password: testPwd } });
    assert.strictEqual(teachLogin.status, 200);
    const teacherToken = teachLogin.data.token;
    check('Admin & Teacher dedicated logins verified');

    // RBAC Check: Student cannot access Admin or Tutor dashboards
    const rbac1 = await api('/admin/dashboard', { token: studentToken });
    assert.strictEqual(rbac1.status, 403);
    const rbac2 = await api('/tutors/dashboard/overview', { token: studentToken });
    assert.strictEqual(rbac2.status, 403);
    check('RBAC blocks student access to Admin & Tutor routes');

    // -------------------------------------------------------------------------
    // 2. Admin Content Publishing -> Mobile Reflection (Section 11)
    // -------------------------------------------------------------------------
    const [mathChapter] = await query("SELECT id FROM chapters WHERE subject_id = 1 ORDER BY id ASC LIMIT 1");
    const mathChapId = mathChapter?.id || null;

    // Create 6 Math, 5 Physics, 2 Chemistry questions for analytics classification testing
    const qSpecs = [
      ...Array.from({ length: 6 }, (_, i) => ({ subject_id: 1, chapter_id: mathChapId, correct_option: 'A', question_text: `E2E Math Q${i + 1} (${ts})` })),
      ...Array.from({ length: 5 }, (_, i) => ({ subject_id: 2, chapter_id: null, correct_option: 'B', question_text: `E2E Physics Q${i + 1} (${ts})` })),
      ...Array.from({ length: 2 }, (_, i) => ({ subject_id: 3, chapter_id: null, correct_option: 'C', question_text: `E2E Chemistry Q${i + 1} (${ts})` }))
    ];
    for (const qs of qSpecs) {
      const qRes = await api('/admin/questions', {
        method: 'POST',
        token: adminToken,
        body: {
          ...qs,
          option_a: 'Alpha',
          option_b: 'Beta',
          option_c: 'Gamma',
          option_d: 'Delta',
          explanation: 'Verified E2E solution',
          difficulty: 'medium',
          is_published: true
        }
      });
      assert.strictEqual(qRes.status, 201);
      cleanup.questionIds.push(qRes.data.question_id);
    }

    const mockRes = await api('/admin/tests', {
      method: 'POST',
      token: adminToken,
      body: {
        title: `E2E Comprehensive MPC Test ${ts}`,
        category: 'MOCK',
        state_exam: 'BOTH',
        duration_minutes: 60,
        question_ids: cleanup.questionIds,
        is_published: true
      }
    });
    assert.strictEqual(mockRes.status, 201);
    cleanup.testIds.push(mockRes.data.test_id);

    const fRes = await api('/admin/formulas', {
      method: 'POST',
      token: adminToken,
      body: {
        subject_id: 1,
        chapter_id: mathChapId,
        title: `E2E Euler Identity ${ts}`,
        formula_latex: 'e^(i*pi) + 1 = 0',
        explanation: 'Published via admin portal',
        is_published: true
      }
    });
    assert.strictEqual(fRes.status, 201);
    const fId = fRes.data.id || fRes.data.formula_id;
    cleanup.formulaIds.push(fId);

    const mRes = await api('/admin/study-materials', {
      method: 'POST',
      token: adminToken,
      body: {
        subject_id: 2,
        title: `E2E Optics Notes ${ts}`,
        description: 'Ray optics revision sheet',
        material_type: 'notes',
        file_url: '/uploads/papers/test.pdf',
        is_published: true
      }
    });
    assert.strictEqual(mRes.status, 201);
    const mId = mRes.data.id || mRes.data.material_id;
    cleanup.materialIds.push(mId);

    const pRes = await api('/admin/previous-papers', {
      method: 'POST',
      token: adminToken,
      body: {
        paper_code: `E2E_AP_${ts}`,
        state: 'AP',
        year: 2026,
        exam_name: `E2E AP EAPCET ${ts} Shift 1`,
        shift: 'Shift 1',
        session: 'Morning',
        pdf_url: '/uploads/papers/demo.pdf',
        answer_key_url: '/uploads/papers/demo_key.pdf',
        mock_test_id: mockRes.data.test_id,
        is_published: true
      }
    });
    assert.strictEqual(pRes.status, 201);
    const pId = pRes.data.id || pRes.data.paper_id;
    cleanup.paperIds.push(pId);

    const gRes = await api('/admin/government-updates', {
      method: 'POST',
      token: adminToken,
      body: {
        title: `E2E Notification Schedule ${ts}`,
        summary: 'E2E EAPCET official circular',
        category: 'EXAM_SCHEDULE',
        state_exam: 'BOTH',
        source_url: 'https://cets.apsche.ap.gov.in',
        status: 'published'
      }
    });
    assert.strictEqual(gRes.status, 201);
    const gId = gRes.data.update_id || gRes.data.id;
    cleanup.updateIds.push(gId);

    // Check Mobile endpoints immediately reflect all admin-published records
    const mobTests = await api('/tests?category=MOCK', { token: studentToken });
    assert.ok(mobTests.data.tests.some((t) => t.id === mockRes.data.test_id));

    const mobFormulas = await api(`/home/formulas?search=${ts}`, { token: studentToken });
    assert.ok(mobFormulas.data.formulas.some((f) => f.id === fId));

    const mobMaterials = await api(`/home/study-materials?search=${ts}`, { token: studentToken });
    assert.ok(mobMaterials.data.materials.some((m) => m.id === mId));

    const mobPapers = await api(`/home/previous-papers?search=${ts}`, { token: studentToken });
    assert.ok(mobPapers.data.papers.some((p) => p.id === pId));

    const mobUpdates = await api('/home/government-updates', { token: studentToken });
    assert.ok(mobUpdates.data.updates.some((u) => u.id === gId));
    check('All Admin uploads (Questions, Tests, Formulas, Materials, Papers, Govt Updates) reflect immediately in Mobile APIs');

    // -------------------------------------------------------------------------
    // 3. Student Bookmarks + Test Runner + Submit + Analytics Classification (Sections 2 & 7)
    // -------------------------------------------------------------------------
    const bmF = await api('/home/bookmarks/toggle', {
      method: 'POST',
      token: studentToken,
      body: { item_type: 'FORMULA', formula_id: fId }
    });
    assert.strictEqual(bmF.data.is_bookmarked, true);

    const bmQ = await api('/home/bookmarks/toggle', {
      method: 'POST',
      token: studentToken,
      body: { question_id: cleanup.questionIds[0] }
    });
    assert.strictEqual(bmQ.data.is_bookmarked, true);

    // Start test
    const startRes = await api(`/tests/${mockRes.data.test_id}/start`, { method: 'POST', token: studentToken });
    assert.strictEqual(startRes.status, 200);
    const attemptId = startRes.data.attempt_id;
    assert.strictEqual(startRes.data.questions.length, 13);
    assert.strictEqual(startRes.data.questions[0].correct_option, undefined);
    check('Test start strips answer key & initiates server timer');

    // Math (6 Qs): 5 correct (A), 1 wrong (D) => 83.33% >= 80% => "Strong"
    // Physics (5 Qs): 3 correct (B), 2 wrong (A) => 60% => "Good"
    // Chemistry (2 Qs): 2 correct (C) => 100% accuracy BUT 2 < 5 min sample => "Not enough data"
    const answersPayload = {};
    const qList = startRes.data.questions;
    qList.slice(0, 5).forEach((q) => { answersPayload[q.id] = 'A'; });
    answersPayload[qList[5].id] = 'D';
    qList.slice(6, 9).forEach((q) => { answersPayload[q.id] = 'B'; });
    qList.slice(9, 11).forEach((q) => { answersPayload[q.id] = 'A'; });
    qList.slice(11, 13).forEach((q) => { answersPayload[q.id] = 'C'; });

    const autoSaveRes = await api(`/tests/attempts/${attemptId}/save-answer`, {
      method: 'POST',
      token: studentToken,
      body: { question_id: qList[0].id, selected_option: 'A', current_question_index: 1, time_spent_seconds: 15 }
    });
    assert.strictEqual(autoSaveRes.status, 200);

    const submitTestRes = await api(`/tests/attempts/${attemptId}/submit`, {
      method: 'POST',
      token: studentToken,
      body: { answers: answersPayload, time_taken_seconds: 420 }
    });
    assert.strictEqual(submitTestRes.status, 200);
    assert.strictEqual(submitTestRes.data.result.correct_count, 10);
    assert.strictEqual(submitTestRes.data.result.wrong_count, 3);
    assert.strictEqual(submitTestRes.data.result.total_questions, 13);

    // Duplicate submission protection
    const dupSubmit = await api(`/tests/attempts/${attemptId}/submit`, {
      method: 'POST',
      token: studentToken,
      body: { answers: answersPayload }
    });
    assert.strictEqual(dupSubmit.status, 409);
    assert.strictEqual(dupSubmit.data.already_submitted, true);
    check('Test submit calculates verified marks, stores MySQL result & blocks duplicate submission');

    const resultDetail = await api(`/tests/attempts/${attemptId}/results`, { token: studentToken });
    assert.strictEqual(resultDetail.status, 200);
    assert.strictEqual(resultDetail.data.summary.subject_breakdown.length, 3);

    const analyticsRes = await api('/profile/analytics', { token: studentToken });
    assert.strictEqual(analyticsRes.status, 200);
    const subjPerf = analyticsRes.data.analytics.subject_performance;
    const mathStat = subjPerf.find((s) => s.subject_name === 'Mathematics');
    const phyStat = subjPerf.find((s) => s.subject_name === 'Physics');
    const chemStat = subjPerf.find((s) => s.subject_name === 'Chemistry');

    assert.strictEqual(mathStat.classification, 'Strong');
    assert.strictEqual(phyStat.classification, 'Good');
    assert.strictEqual(chemStat.classification, 'Not enough data');
    assert.strictEqual(analyticsRes.data.analytics.strongest_subject.subject_name, 'Mathematics');
    assert.strictEqual(analyticsRes.data.analytics.weakest_subject.subject_name, 'Physics');
    check('Subject-wise MPC accuracy + minimum sample "Not enough data" guard verified');

    const savedBank = await api('/profile/saved-questions', { token: studentToken });
    assert.ok(savedBank.data.questions.length >= 1 && savedBank.data.formulas.length >= 1);
    const wrongBank = await api('/profile/wrong-questions', { token: studentToken });
    assert.strictEqual(wrongBank.data.questions.length, 3);

    // Home dashboard reflects EAPCET 2027 countdown + subject progress + continue learning
    const homeDash = await api('/home/dashboard', { token: studentToken });
    assert.strictEqual(homeDash.status, 200);
    assert.strictEqual(homeDash.data.countdown.exam_name, 'EAPCET 2027');
    assert.ok(homeDash.data.countdown.days_remaining > 0);
    assert.strictEqual(homeDash.data.strongest_subject.subject_name, 'Mathematics');
    check('EAPCET 2027 Home Dashboard returns real MySQL progress & countdown');

    // -------------------------------------------------------------------------
    // 4. Institute Exam: Join, Auto-Save, 3-Strike Proctoring, Submit & Teacher Notification (Section 3)
    // -------------------------------------------------------------------------
    const createExamRes = await api('/institute/exams/create', {
      method: 'POST',
      token: teacherToken,
      body: {
        title: `E2E Institute Exam ${ts}`,
        duration_minutes: 45,
        question_ids: cleanup.questionIds.slice(0, 4)
      }
    });
    assert.strictEqual(createExamRes.status, 201);
    const examId = createExamRes.data.exam.id;
    const joinCode = createExamRes.data.exam.join_code;
    cleanup.examIds.push(examId);

    const joinRes = await api('/institute/exams/join', {
      method: 'POST',
      token: studentToken,
      body: { exam_code: joinCode }
    });
    assert.strictEqual(joinRes.status, 200);
    const pid = joinRes.data.participant_id;
    assert.strictEqual(joinRes.data.questions.length, 4);

    const saveExAns = await api('/institute/exams/save-answer', {
      method: 'POST',
      token: studentToken,
      body: { participant_id: pid, question_id: joinRes.data.questions[0].id, selected_option: 'A' }
    });
    assert.strictEqual(saveExAns.status, 200);

    const submitExRes = await api('/institute/exams/submit', {
      method: 'POST',
      token: studentToken,
      body: { participant_id: pid, answers: { [joinRes.data.questions[1].id]: 'A' }, time_taken_seconds: 90 }
    });
    assert.strictEqual(submitExRes.status, 200);
    assert.strictEqual(submitExRes.data.result.score, 2);

    // Post-submit lock check
    const postEdit = await api('/institute/exams/save-answer', {
      method: 'POST',
      token: studentToken,
      body: { participant_id: pid, question_id: joinRes.data.questions[2].id, selected_option: 'B' }
    });
    assert.strictEqual(postEdit.status, 409);

    const teacherNotifs = await api('/home/notifications', { token: teacherToken });
    assert.ok(teacherNotifs.data.notifications.some((n) => String(n.title).includes(`Exam Submission:`)));
    check('Institute exam join/save/submit locks answers post-submit & notifies teacher');

    // Verify 3-strike auto-submit with student 2
    const join2 = await api('/institute/exams/join', {
      method: 'POST',
      token: student2Token,
      body: { exam_code: joinCode }
    });
    const pid2 = join2.data.participant_id;
    await api('/institute/exams/violations', { method: 'POST', token: student2Token, body: { participant_id: pid2, event_type: 'tab_switch' } });
    await api('/institute/exams/violations', { method: 'POST', token: student2Token, body: { participant_id: pid2, event_type: 'tab_switch' } });
    const v3 = await api('/institute/exams/violations', { method: 'POST', token: student2Token, body: { participant_id: pid2, event_type: 'tab_switch' } });
    assert.strictEqual(v3.data.action, 'AUTO_SUBMIT');
    assert.strictEqual(v3.data.strikes, 3);
    check('Institute exam 3-strike proctoring auto-submits cleanly');

    // -------------------------------------------------------------------------
    // 5. Find a Tutor: Approval, Privacy, 12-Filter Query & Demo Booking Lifecycle (Sections 4, 8, 10)
    // -------------------------------------------------------------------------
    // Pending tutor must NOT appear publicly
    const beforeApproveList = await api(`/tutors?search=${ts}`);
    assert.strictEqual(beforeApproveList.data.tutors.some((t) => t.user_id === tutorUserId), false);

    // Admin approves tutor
    const verifyTutorRes = await api(`/admin/tutors/${tutorUserId}/verify`, {
      method: 'PUT',
      token: adminToken,
      body: { status: 'approved' }
    });
    assert.strictEqual(verifyTutorRes.status, 200);

    const slotDate = futureDateStr(5);
    const slotDay = dayShortFromDate(slotDate);
    const slotCreate = await api('/tutors/slots', {
      method: 'POST',
      token: tutorToken,
      body: { slot_date: slotDate, start_time: '18:00:00', end_time: '19:00:00', is_demo_slot: true }
    });
    assert.strictEqual(slotCreate.status, 201);
    const slotId = slotCreate.data.slot_id;
    cleanup.slotIds.push(slotId);

    // Test 12 filters + sorting
    const filteredTutors = await api(
      `/tutors?subject=Physics&location=Hyderabad&state=TS&district=Hyderabad&gender=female&qualification=IIT&min_experience=5&class_level=EAPCET&language=Telugu&mode=online&day=${slotDay}&time_slot=18:00&sort=experience_desc`
    );
    assert.strictEqual(filteredTutors.status, 200);
    const matchedTutor = filteredTutors.data.tutors.find((t) => t.user_id === tutorUserId);
    assert.ok(matchedTutor);
    assert.strictEqual(matchedTutor.email, undefined);
    assert.strictEqual(matchedTutor.phone, undefined);

    const tutorDetail = await api(`/tutors/${tutorUserId}`);
    assert.strictEqual(tutorDetail.status, 200);
    assert.strictEqual(tutorDetail.data.tutor.college_university, 'IIT Hyderabad');
    assert.strictEqual(tutorDetail.data.tutor.email, undefined);
    assert.strictEqual(tutorDetail.data.tutor.phone, undefined);
    assert.ok(tutorDetail.data.tutor.available_slots.some((s) => s.id === slotId));
    check('Verified Tutor 12-filter search & private profile isolation verified');

    // Student 1 books demo slot
    const book1 = await api(`/tutors/${tutorUserId}/demo-bookings`, {
      method: 'POST',
      token: studentToken,
      body: {
        slot_id: slotId,
        subject: 'Physics',
        class_level: 'Intermediate 2nd Year',
        notes: 'Ray Optics demo'
      }
    });
    assert.strictEqual(book1.status, 201);
    const bookingId = book1.data.booking.id;
    cleanup.demoIds.push(bookingId);

    // Student 2 double-booking attempt MUST fail with 409
    const book2 = await api(`/tutors/${tutorUserId}/demo-bookings`, {
      method: 'POST',
      token: student2Token,
      body: {
        slot_id: slotId,
        subject: 'Physics',
        class_level: 'EAPCET Long Term'
      }
    });
    assert.strictEqual(book2.status, 409);
    check('Demo slot transactional double-booking prevention (409) works');

    // Tutor sees hidden student email while PENDING
    const tutorDemos = await api('/tutors/demo-bookings', { token: tutorToken });
    const pendingDemo = tutorDemos.data.bookings.find((b) => b.id === bookingId);
    assert.strictEqual(pendingDemo.student_email, 'Hidden until accepted');

    // Tutor proposes reschedule -> Student accepts -> ACCEPTED -> Tutor evaluates DEMO_SUCCESSFUL
    const reschedDate = futureDateStr(6);
    const decResched = await api(`/tutors/demo-bookings/${bookingId}/decide`, {
      method: 'POST',
      token: tutorToken,
      body: {
        decision: 'RESCHEDULE',
        proposed_date: reschedDate,
        proposed_start_time: '19:00:00',
        proposed_end_time: '20:00:00',
        reschedule_note: 'Shifted by 1 hour'
      }
    });
    assert.strictEqual(decResched.status, 200);

    const accResched = await api(`/tutors/demo-bookings/${bookingId}/respond-reschedule`, {
      method: 'POST',
      token: studentToken,
      body: { accept: true }
    });
    assert.strictEqual(accResched.status, 200);

    const compDemo = await api(`/tutors/demo-bookings/${bookingId}/complete`, {
      method: 'POST',
      token: tutorToken,
      body: { demo_result: 'DEMO_SUCCESSFUL', tutor_remarks: 'Student grasped concepts rapidly.' }
    });
    assert.strictEqual(compDemo.status, 200);

    // Admin demo monitoring sees full record & history
    const adminDemos = await api('/admin/demo-bookings?status=DEMO_SUCCESSFUL', { token: adminToken });
    const tracked = adminDemos.data.bookings.find((b) => (b.demo_booking_id || b.id) === bookingId);
    assert.ok(tracked);
    assert.strictEqual(tracked.demo_result, 'DEMO_SUCCESSFUL');
    assert.strictEqual(tracked.tutor_remarks, 'Student grasped concepts rapidly.');

    // Student notification for Demo Result
    const stNotifs = await api('/home/notifications', { token: studentToken });
    assert.ok(stNotifs.data.notifications.some((n) => String(n.title).includes('Demo Result: Demo Successful')));
    check('End-to-end Demo Booking workflow (Book -> Reschedule -> Complete -> Notifications -> Admin Monitor) verified');

    // Admin CSV Report Export & Subject Overview
    const ovRes = await api('/admin/reports/overview', { token: adminToken });
    assert.strictEqual(ovRes.status, 200);
    assert.ok(Array.isArray(ovRes.data.subjects));

    const csvDemoRes = await api(`/admin/reports/export?type=demo_bookings`, { token: adminToken });
    assert.strictEqual(csvDemoRes.status, 200);
    assert.ok(String(csvDemoRes.data).includes('Booking ID,Student ID,Student Name,Tutor ID,Tutor Name'));

    const csvStuRes = await api(`/admin/reports/export?type=students`, { token: adminToken });
    assert.strictEqual(csvStuRes.status, 200);
    assert.ok(String(csvStuRes.data).includes('ID,Name,Email'));
    check('Admin CSV report exports (demo_bookings & students) & MPC overview work');

    // Logout test
    const loRes = await api('/auth/logout', { method: 'POST', token: studentToken });
    assert.strictEqual(loRes.status, 200);
    check('Logout endpoint succeeds cleanly');

    console.log(`\nALL ${passed.length} E2E ASSERTIONS PASSED!\n`);
  } finally {
    // Clean up all synthetic e2e records cleanly so eapcet remains pristine
    try {
      if (cleanup.demoIds.length) {
        await query(`DELETE FROM demo_bookings WHERE id IN (${cleanup.demoIds.map(() => '?').join(',')})`, cleanup.demoIds);
      }
      if (cleanup.slotIds.length) {
        await query(`DELETE FROM tutor_availability_slots WHERE id IN (${cleanup.slotIds.map(() => '?').join(',')})`, cleanup.slotIds);
      }
      if (cleanup.examIds.length) {
        await query(`DELETE FROM institute_exams WHERE id IN (${cleanup.examIds.map(() => '?').join(',')})`, cleanup.examIds);
      }
      if (cleanup.paperIds.length) {
        await query(`DELETE FROM previous_papers WHERE id IN (${cleanup.paperIds.map(() => '?').join(',')})`, cleanup.paperIds);
      }
      if (cleanup.testIds.length) {
        await query(`DELETE FROM mock_tests WHERE id IN (${cleanup.testIds.map(() => '?').join(',')})`, cleanup.testIds);
      }
      if (cleanup.formulaIds.length) {
        await query(`DELETE FROM formulas WHERE id IN (${cleanup.formulaIds.map(() => '?').join(',')})`, cleanup.formulaIds);
      }
      if (cleanup.materialIds.length) {
        await query(`DELETE FROM study_materials WHERE id IN (${cleanup.materialIds.map(() => '?').join(',')})`, cleanup.materialIds);
      }
      if (cleanup.updateIds.length) {
        await query(`DELETE FROM government_updates WHERE id IN (${cleanup.updateIds.map(() => '?').join(',')})`, cleanup.updateIds);
      }
      if (cleanup.questionIds.length) {
        await query(`DELETE FROM questions WHERE id IN (${cleanup.questionIds.map(() => '?').join(',')})`, cleanup.questionIds);
      }
      await query(`DELETE FROM previous_papers WHERE paper_code LIKE 'E2E_AP_%'`);
      await query(`DELETE FROM formulas WHERE title LIKE 'E2E Euler Identity%'`);
      await query(`DELETE FROM study_materials WHERE title LIKE 'E2E Optics Notes%'`);
      await query(`DELETE FROM government_updates WHERE title LIKE 'E2E Notification Schedule%'`);
      await query(`DELETE FROM mock_tests WHERE title LIKE 'E2E Comprehensive%'`);
      await query(`DELETE FROM questions WHERE question_text LIKE 'E2E %'`);
      if (tempUserIds.length) {
        const ph = tempUserIds.map(() => '?').join(',');
        await query(`DELETE FROM notifications WHERE user_id IN (${ph})`, tempUserIds);
        await query(`DELETE FROM notifications WHERE type IN ('govt_update', 'demo_admin') AND title LIKE 'E2E%'`);
        await query(`DELETE FROM attempt_subject_results WHERE user_id IN (${ph})`, tempUserIds);
        await query(`DELETE FROM student_chapter_performance WHERE user_id IN (${ph})`, tempUserIds);
        await query(`DELETE FROM results WHERE user_id IN (${ph})`, tempUserIds);
        await query(`DELETE FROM bookmarks WHERE user_id IN (${ph})`, tempUserIds);
        await query(`DELETE FROM formula_bookmarks WHERE user_id IN (${ph})`, tempUserIds);
        await query(`DELETE FROM users WHERE id IN (${ph})`, tempUserIds);
      }
      console.log('=== E2E temporary test records cleaned up ===');
    } catch (cleanErr) {
      console.error('Cleanup error:', cleanErr);
    }

    await new Promise((resolve) => server.close(resolve));
    const activePool = getPool();
    if (activePool) await activePool.end();
  }
}

main().catch((err) => {
  console.error('\n[E2E FAILURE]', err);
  process.exit(1);
});
