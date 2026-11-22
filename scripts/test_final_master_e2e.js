const path = require('path');
const dotenv = require(path.resolve(__dirname, '../backend/node_modules/dotenv'));
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

const http = require('http');
const app = require('../backend/src/server');
const { query } = require('../backend/src/db/db');

const TEST_PORT = 5055;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

async function req(method, endpoint, body = null, token = null) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

async function runTest() {
  console.log('--- STARTING CETBUDDY FINAL MASTER END-TO-END VERIFICATION ---');
  let server;

  try {
    await app.initDatabase();
    server = app.listen(TEST_PORT);
    console.log(`[Test Server] Running on ${BASE_URL}`);

    // -------------------------------------------------------------------------
    // Phase 1: Health Check
    // -------------------------------------------------------------------------
    console.log('\n[Phase 1] Testing /api/health...');
    const health = await req('GET', '/api/health');
    if (!health.ok || health.data.status !== 'healthy') {
      throw new Error(`Health check failed: ${JSON.stringify(health.data)}`);
    }
    console.log('✓ API Health Check Passed: service is healthy.');

    // -------------------------------------------------------------------------
    // Phase 2: Admin Login & Dashboard KPIs
    // -------------------------------------------------------------------------
    console.log('\n[Phase 2] Testing Admin Login & Dashboard KPIs...');
    const adminLogin = await req('POST', '/api/auth/admin/login', {
      email: 'admin@cetbuddy.com',
      password: 'Admin@123'
    });
    if (!adminLogin.ok || !adminLogin.data.token) {
      throw new Error(`Admin login failed: ${JSON.stringify(adminLogin.data)}`);
    }
    const adminToken = adminLogin.data.token;
    console.log('✓ Admin login successful. Token acquired.');

    const adminDash = await req('GET', '/api/admin/dashboard', null, adminToken);
    if (!adminDash.ok || !adminDash.data.stats?.kpi) {
      throw new Error(`Admin dashboard query failed: ${JSON.stringify(adminDash.data)}`);
    }
    const kpi = adminDash.data.stats.kpi;
    console.log('✓ Admin Dashboard KPIs loaded:', {
      total_students: kpi.total_students,
      total_teachers: kpi.total_teachers,
      pending_teachers: kpi.pending_teachers,
      total_questions: kpi.total_questions,
      total_papers: kpi.total_papers,
      total_revenue_inr: kpi.total_revenue_inr
    });

    // -------------------------------------------------------------------------
    // Phase 3: Student Signup with Referral Code
    // -------------------------------------------------------------------------
    console.log('\n[Phase 3] Testing Student Signup with Referral Code...');
    const testStudentEmail = `student_master_${Date.now()}@test.com`;
    const randPhone1 = '9' + Math.floor(100000000 + Math.random() * 900000000);
    const randPhone2 = '9' + Math.floor(100000000 + Math.random() * 900000000);

    const signupRes = await req('POST', '/api/auth/student/signup', {
      name: 'Aditya Varma',
      email: testStudentEmail,
      phone: randPhone1,
      password: 'Password@123',
      target_year: 2027,
      class_year: 'Intermediate 2nd Year',
      state: 'AP',
      district: 'Krishna'
    });
    if (!signupRes.ok || !signupRes.data.user) {
      throw new Error(`Student signup failed: ${JSON.stringify(signupRes.data)}`);
    }
    const studentToken = signupRes.data.token;
    const studentReferralCode = signupRes.data.user.referral_code;
    console.log(`✓ Student signed up successfully. Assigned referral_code: ${studentReferralCode}`);

    // Signup a friend using this referral code
    const friendEmail = `student_friend_${Date.now()}@test.com`;
    const friendSignup = await req('POST', '/api/auth/student/signup', {
      name: 'Bhavana Reddy',
      email: friendEmail,
      phone: randPhone2,
      password: 'Password@123',
      target_year: 2027,
      class_year: 'Intermediate 2nd Year',
      state: 'Telangana',
      district: 'Hyderabad',
      referral_code: studentReferralCode
    });
    if (!friendSignup.ok) {
      throw new Error(`Friend signup with referral failed: ${JSON.stringify(friendSignup.data)}`);
    }
    console.log('✓ Referred student registered successfully with referral code link.');

    // -------------------------------------------------------------------------
    // Phase 4: Teacher Web Registration (PENDING Approval)
    // -------------------------------------------------------------------------
    console.log('\n[Phase 4] Testing Teacher Registration (PENDING state)...');
    const teacherEmail = `faculty_master_${Date.now()}@college.edu.in`;
    const randTeacherPhone = '9' + Math.floor(100000000 + Math.random() * 900000000);
    const teacherReg = await req('POST', '/api/auth/teacher/register', {
      full_name: 'Prof. R. K. Sharma',
      email: teacherEmail,
      phone: randTeacherPhone,
      institute_name: 'Sri Chaitanya Junior College, Vijayawada',
      qualification: 'M.Sc Mathematics, B.Ed',
      subjects_taught: 'Mathematics',
      experience_years: 12,
      password: 'TeacherPassword@123'
    });
    if (!teacherReg.ok || teacherReg.data.teacher_status !== 'PENDING') {
      throw new Error(`Teacher registration failed: ${JSON.stringify(teacherReg.data)}`);
    }
    const teacherUserId = teacherReg.data.teacher_id;
    console.log(`✓ Teacher registered. Status is PENDING (ID: ${teacherUserId}).`);

    // Verify teacher CANNOT log in while PENDING
    const blockedLogin = await req('POST', '/api/auth/teacher/login', {
      email: teacherEmail,
      password: 'TeacherPassword@123'
    });
    if (blockedLogin.status !== 403 || !/pending/i.test(blockedLogin.data.message)) {
      throw new Error(`Pending teacher was not blocked: ${JSON.stringify(blockedLogin.data)}`);
    }
    console.log('✓ Pending teacher successfully blocked from login with message: "' + blockedLogin.data.message + '"');

    // -------------------------------------------------------------------------
    // Phase 5: Admin Approves Teacher via Admin Portal
    // -------------------------------------------------------------------------
    console.log('\n[Phase 5] Testing Admin Teacher Status Update (Approve)...');
    const approveRes = await req('PATCH', `/api/admin/teachers/${teacherUserId}/status`, {
      status: 'APPROVED',
      admin_notes: 'Verified credentials with Junior College Principal.'
    }, adminToken);
    if (!approveRes.ok) {
      throw new Error(`Admin approval failed: ${JSON.stringify(approveRes.data)}`);
    }
    console.log('✓ Admin successfully approved teacher application.');

    // Verify teacher CAN now log in
    const teacherLogin = await req('POST', '/api/auth/teacher/login', {
      email: teacherEmail,
      password: 'TeacherPassword@123'
    });
    if (!teacherLogin.ok || !teacherLogin.data.token) {
      throw new Error(`Approved teacher login failed: ${JSON.stringify(teacherLogin.data)}`);
    }
    const teacherToken = teacherLogin.data.token;
    console.log('✓ Approved teacher signed in successfully and received JWT token.');

    // -------------------------------------------------------------------------
    // Phase 6: Teacher Creates Proctored Exam & Bulk Imports JSON Questions
    // -------------------------------------------------------------------------
    console.log('\n[Phase 6] Teacher creates exam & Bulk Imports JSON questions...');
    const createExamRes = await req('POST', '/api/institute/exams/create', {
      title: 'Grand Mock Test - Trigonometry & Calculus',
      subject: 'Mathematics',
      duration_minutes: 45,
      total_questions: 2,
      instructions: 'Proctored examination. Three strikes will auto-submit.',
      status: 'published'
    }, teacherToken);
    if (!createExamRes.ok || !createExamRes.data.exam?.join_code) {
      throw new Error(`Teacher exam creation failed: ${JSON.stringify(createExamRes.data)}`);
    }
    const examId = createExamRes.data.exam.id;
    const joinCode = createExamRes.data.exam.join_code;
    console.log(`✓ Exam created with ID ${examId} and unique Join Code: "${joinCode}"`);

    // Bulk Import Questions from JSON into this institute exam
    const sampleQuestions = [
      {
        question_text: "What is the value of sin(30°) + cos(60°)?",
        option_a: "0.5",
        option_b: "1.0",
        option_c: "1.5",
        option_d: "2.0",
        correct_option: "B",
        subject: "Mathematics",
        chapter: "Trigonometry",
        marks: 1,
        explanation: "sin(30°) = 0.5 and cos(60°) = 0.5. Sum = 1.0."
      },
      {
        question_text: "The derivative of sin(x) with respect to x is:",
        option_a: "-cos(x)",
        option_b: "cos(x)",
        option_c: "tan(x)",
        option_d: "-sin(x)",
        correct_option: "B",
        subject: "Mathematics",
        chapter: "Calculus",
        marks: 1,
        explanation: "d/dx[sin(x)] = cos(x)."
      }
    ];

    const bulkImportRes = await req('POST', `/api/institute/exams/${examId}/bulk-import`, {
      questions: sampleQuestions
    }, teacherToken);
    if (!bulkImportRes.ok || bulkImportRes.data.imported_count !== 2) {
      throw new Error(`Bulk import questions failed: ${JSON.stringify(bulkImportRes.data)}`);
    }
    console.log(`✓ Bulk imported ${bulkImportRes.data.imported_count} questions into Institute Exam ${examId}.`);

    // -------------------------------------------------------------------------
    // Phase 7: Student Joins via Join Code (Private Access)
    // -------------------------------------------------------------------------
    console.log('\n[Phase 7] Student verifies & joins exam with Join Code...');
    const lookupRes = await req('GET', `/api/institute/exams/code/${joinCode}`);
    if (!lookupRes.ok || !lookupRes.data.exam) {
      throw new Error(`Exam lookup by code failed: ${JSON.stringify(lookupRes.data)}`);
    }
    console.log(`✓ Exam verified by student: "${lookupRes.data.exam.title}" (Duration: ${lookupRes.data.exam.duration_minutes} mins).`);

    const joinExamRes = await req('POST', '/api/institute/exams/join', {
      join_code: joinCode
    }, studentToken);
    if (!joinExamRes.ok || !joinExamRes.data.participant_id) {
      throw new Error(`Student join exam failed: ${JSON.stringify(joinExamRes.data)}`);
    }
    const participantId = joinExamRes.data.participant_id;
    console.log(`✓ Student joined exam. Participant ID: ${participantId}. Questions loaded: ${joinExamRes.data.questions?.length}`);

    // -------------------------------------------------------------------------
    // Phase 8: Three-Strike Proctoring Enforcement
    // -------------------------------------------------------------------------
    console.log('\n[Phase 8] Testing Three-Strike Proctoring Enforcement...');
    // Strike 1
    const strike1 = await req('POST', '/api/institute/exams/violations', {
      participant_id: participantId,
      event_type: 'TAB_SWITCH',
      details: 'User switched to browser tab'
    }, studentToken);
    if (!strike1.ok || strike1.data.strikes !== 1 || !/Warning 1 of 3/i.test(strike1.data.message)) {
      throw new Error(`Strike 1 message unexpected: ${JSON.stringify(strike1.data)}`);
    }
    console.log('✓ Strike 1 received exact required warning:', strike1.data.message);

    // Strike 2
    const strike2 = await req('POST', '/api/institute/exams/violations', {
      participant_id: participantId,
      event_type: 'APP_BACKGROUND',
      details: 'Mobile app moved to background'
    }, studentToken);
    if (!strike2.ok || strike2.data.strikes !== 2 || !/Warning 2 of 3/i.test(strike2.data.message)) {
      throw new Error(`Strike 2 message unexpected: ${JSON.stringify(strike2.data)}`);
    }
    console.log('✓ Strike 2 received exact required final warning:', strike2.data.message);

    // Strike 3 (AUTO-SUBMISSION)
    const strike3 = await req('POST', '/api/institute/exams/violations', {
      participant_id: participantId,
      event_type: 'APP_BACKGROUND',
      details: 'Mobile app minimized third time'
    }, studentToken);
    if (!strike3.ok || !strike3.data.auto_submitted || strike3.data.action !== 'AUTO_SUBMIT') {
      throw new Error(`Strike 3 auto-submit failed: ${JSON.stringify(strike3.data)}`);
    }
    console.log('✓ Strike 3 triggered AUTO_SUBMIT with message:', strike3.data.message);

    // Verify submission_reason in MySQL database
    const [partRow] = await query('SELECT status, submission_reason, score FROM exam_participants WHERE id = ?', [participantId]);
    if (partRow?.submission_reason !== 'AUTO_SUBMITTED_AFTER_3_VIOLATIONS') {
      throw new Error(`Database submission_reason mismatch: expected AUTO_SUBMITTED_AFTER_3_VIOLATIONS, got ${partRow?.submission_reason}`);
    }
    console.log(`✓ Database verified: exam_participants.submission_reason = "${partRow.submission_reason}" (Status: ${partRow.status})`);

    // -------------------------------------------------------------------------
    // Phase 9: Teacher Inspects Results & Proctoring Audit Log
    // -------------------------------------------------------------------------
    console.log('\n[Phase 9] Teacher inspects exam results & proctoring audit log...');
    const resultsRes = await req('GET', `/api/institute/exams/${examId}/results`, null, teacherToken);
    if (!resultsRes.ok || resultsRes.data.participants?.length === 0) {
      throw new Error(`Teacher results query failed: ${JSON.stringify(resultsRes.data)}`);
    }
    console.log(`✓ Teacher retrieved ${resultsRes.data.participants.length} participant result(s). Student: ${resultsRes.data.participants[0].student_name}, Submission: ${resultsRes.data.participants[0].submission_reason}`);

    const auditRes = await req('GET', `/api/institute/exams/${examId}/violations/${participantId}`, null, teacherToken);
    if (!auditRes.ok || auditRes.data.violations?.length !== 3) {
      throw new Error(`Audit log count mismatch: expected 3 strikes, got ${auditRes.data.violations?.length}`);
    }
    console.log(`✓ Teacher verified complete 3-strike violation audit log (${auditRes.data.violations.length} logged violations with timestamps).`);

    // -------------------------------------------------------------------------
    // Phase 10: Admin Central Bulk Import
    // -------------------------------------------------------------------------
    console.log('\n[Phase 10] Testing Admin Central Bulk Import...');
    const [existingMockTest] = await query('SELECT id, title FROM mock_tests LIMIT 1');
    const validTestId = existingMockTest?.id || 14;

    const adminBulk = await req('POST', '/api/admin/tests/bulk-import', {
      test_id: validTestId,
      target_type: 'mock_test',
      questions: [
        {
          question_text: "What is the unit of electric capacitance?",
          option_a: "Henry",
          option_b: "Farad",
          option_c: "Tesla",
          option_d: "Weber",
          correct_option: "B",
          subject: "Physics",
          chapter: "Electrostatics",
          marks: 1,
          explanation: "Capacitance is measured in Farads (F)."
        }
      ]
    }, adminToken);
    if (!adminBulk.ok || adminBulk.data.imported_count !== 1) {
      throw new Error(`Admin bulk import failed: ${JSON.stringify(adminBulk.data)}`);
    }
    console.log(`✓ Admin central bulk import imported ${adminBulk.data.imported_count} question(s) successfully.`);

    // -------------------------------------------------------------------------
    // Phase 11: Real Password Reset OTP Flow
    // -------------------------------------------------------------------------
    console.log('\n[Phase 11] Testing Forgot Password OTP generation...');
    const forgotRes = await req('POST', '/api/auth/forgot-password', {
      email: testStudentEmail
    });
    if (!forgotRes.ok || !forgotRes.data.success) {
      throw new Error(`Forgot password failed: ${JSON.stringify(forgotRes.data)}`);
    }
    console.log('✓ Password reset OTP generated and email dispatched via emailService.');

    const [resetRow] = await query('SELECT * FROM password_resets WHERE email = ? ORDER BY id DESC LIMIT 1', [testStudentEmail]);
    if (!resetRow) {
      throw new Error('password_resets record not found in database.');
    }
    console.log(`✓ Verified password_resets row in MySQL: ID ${resetRow.id}, Expires at: ${resetRow.expires_at}`);

    console.log('\n=============================================================');
    console.log('🎉 ALL 11 END-TO-END VERIFICATION PHASES PASSED WITH ZERO ERRORS!');
    console.log('=============================================================');

  } catch (err) {
    console.error('\n❌ Test Failure:', err);
    process.exitCode = 1;
  } finally {
    if (server) {
      server.close();
      console.log('[Test Server] Stopped.');
    }
    process.exit(process.exitCode || 0);
  }
}

runTest();
