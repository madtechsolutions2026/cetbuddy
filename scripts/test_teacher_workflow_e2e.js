// Automated End-to-End Test Suite for CetBuddy Teacher Registration & Approval Workflow
const http = require('http');

function request(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const postData = data ? JSON.stringify(data) : '';
    const headers = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (postData) {
      headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path,
        method,
        headers
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            resolve({ status: res.statusCode, data: parsed });
          } catch (e) {
            resolve({ status: res.statusCode, raw: body });
          }
        });
      }
    );

    req.on('error', reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function run() {
  console.log('===============================================================');
  console.log('🧪 Starting CetBuddy Teacher Registration & Approval E2E Tests');
  console.log('===============================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, name, errDetails = '') {
    if (condition) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} ${errDetails}`);
      failed++;
    }
  }

  try {
    const testTimestamp = Date.now();
    const teacherEmail = `prof_narayana_${testTimestamp}@chaitanya.edu.in`;
    const teacherPassword = 'Password@123';
    const teacherPhone = `98480${String(testTimestamp).slice(-5)}`;
    const studentEmail = `student_${testTimestamp}@gmail.com`;

    // 1. Admin login via /api/auth/admin/login
    console.log('1. Logging in as Admin...');
    const adminLoginRes = await request('POST', '/api/auth/admin/login', {
      email: 'admin@cetbuddy.com',
      password: 'Admin@123'
    });
    assert(
      adminLoginRes.status === 200 && adminLoginRes.data?.token,
      'Admin login succeeded',
      JSON.stringify(adminLoginRes.data)
    );
    const adminToken = adminLoginRes.data?.token;

    // 2. Student self-registration (for testing exam join)
    console.log('\n2. Creating test student account...');
    const studentPhone = '99' + Math.floor(10000000 + Math.random() * 90000000);
    const studentRegRes = await request('POST', '/api/auth/student/signup', {
      full_name: 'Vamsi Krishna',
      email: studentEmail,
      phone: studentPhone,
      password: 'StudentPassword@123',
      confirm_password: 'StudentPassword@123',
      class_year: 'INTER_2ND_YEAR',
      state: 'AP',
      district: 'Krishna'
    });
    console.log('Student reg response:', studentRegRes.status, studentRegRes.data);
    assert(
      studentRegRes.status === 201 && studentRegRes.data?.token,
      'Student registered successfully',
      JSON.stringify(studentRegRes.data)
    );
    const studentToken = studentRegRes.data?.token;

    // 3. Teacher Self-Registration
    console.log('\n3. Testing Teacher Self-Registration in Mobile App...');
    const regPayload = {
      full_name: 'Prof. K. Narayana Rao',
      email: teacherEmail,
      phone: teacherPhone,
      institute_name: 'Sri Chaitanya Junior College - Vijayawada',
      qualification: 'M.Sc (Mathematics), B.Ed',
      subjects_taught: 'Mathematics (Algebra, Calculus)',
      experience_years: 12,
      password: teacherPassword,
      confirm_password: teacherPassword
    };

    const teacherRegRes = await request('POST', '/api/auth/teacher/register', regPayload);
    assert(teacherRegRes.status === 201, 'Teacher registration returned HTTP 201');
    assert(teacherRegRes.data?.teacher_status === 'PENDING', 'Teacher status initialized to PENDING in MySQL');
    const teacherId = teacherRegRes.data?.teacher_id;
    assert(teacherId, `Created teacher ID: ${teacherId}`);

    // 4. Blocked Login Before Admin Approval
    console.log('\n4. Verifying Teacher Login Is Blocked Before Admin Approval...');
    const prematureLoginRes = await request('POST', '/api/auth/teacher/login', {
      email: teacherEmail,
      password: teacherPassword
    });
    assert(prematureLoginRes.status === 403, 'Login before approval returned HTTP 403 Forbidden');
    assert(
      prematureLoginRes.data?.message === 'Your registration is awaiting admin approval.',
      `Exact message returned: "${prematureLoginRes.data?.message}"`
    );

    // 5. Admin Sees Pending Teacher in Admin Portal
    console.log('\n5. Checking Admin Web Portal Teacher Management Directory...');
    const adminTeachersRes = await request('GET', '/api/admin/teachers', null, adminToken);
    assert(adminTeachersRes.status === 200, 'Admin successfully fetched teachers directory');
    const foundTeacher = adminTeachersRes.data?.teachers?.find((t) => t.email === teacherEmail);
    assert(foundTeacher !== undefined, 'Registered teacher found in Admin directory');
    assert(foundTeacher?.teacher_status === 'PENDING', 'Teacher is displayed as PENDING in Admin portal');
    assert(foundTeacher?.institute_name === 'Sri Chaitanya Junior College - Vijayawada', 'Institute name matches registration');
    assert(foundTeacher?.qualification === 'M.Sc (Mathematics), B.Ed', 'Qualification matches registration');

    // 6. Admin Approves Teacher
    console.log('\n6. Admin Approves Teacher Application...');
    const approveRes = await request(
      'PATCH',
      `/api/admin/teachers/${teacherId}/status`,
      {
        status: 'APPROVED',
        admin_notes: 'Verified college credentials with Vijayawada branch principal.'
      },
      adminToken
    );
    assert(approveRes.status === 200, 'Admin approval returned HTTP 200');

    // 7. Approved Teacher Login
    console.log('\n7. Teacher Logs In With Own Credentials After Admin Approval...');
    const approvedLoginRes = await request('POST', '/api/auth/teacher/login', {
      email: teacherEmail,
      password: teacherPassword
    });
    assert(approvedLoginRes.status === 200 && approvedLoginRes.data?.token, 'Teacher logged in successfully');
    assert(approvedLoginRes.data?.user?.role === 'teacher', 'User role is teacher');
    const teacherToken = approvedLoginRes.data?.token;

    // 8. Teacher Creates Proctored Exam
    console.log('\n8. Teacher Creates Proctored Exam via Mobile App...');
    const joinCode = `TG${Math.floor(1000 + Math.random() * 9000)}`;
    const createExamRes = await request(
      'POST',
      '/api/institute/exams/create',
      {
        title: 'Weekly EAPCET Mathematics Mock Drill #1',
        description: 'Proctored chapter test covering Matrices, Vectors, and Calculus.',
        instructions: 'Proctored exam. 3-strike policy applies for app backgrounding.',
        duration_minutes: 60,
        join_code: joinCode
      },
      teacherToken
    );
    assert(createExamRes.status === 201, 'Exam created with status 201');
    const examId = createExamRes.data?.exam?.id;
    assert(createExamRes.data?.exam?.join_code === joinCode, `Exam Join Code confirmed: ${joinCode}`);

    // 9. Teacher Adds Question Manually
    console.log('\n9. Teacher Adds Question Manually to Exam...');
    const manualQRes = await request(
      'POST',
      `/api/institute/exams/${examId}/questions`,
      {
        question_text: 'If A is a square matrix of order 3 and |A| = 5, what is |adj(A)|?',
        option_a: '5',
        option_b: '25',
        option_c: '125',
        option_d: '1/5',
        correct_option: 'B',
        explanation: 'For an n x n matrix, |adj(A)| = |A|^(n-1). Here n=3, so 5^(3-1) = 25.',
        subject: 'Mathematics',
        difficulty: 'medium',
        state_exam: 'BOTH'
      },
      teacherToken
    );
    assert(manualQRes.status === 201, 'Manual question added successfully to exam');

    // 10. Teacher Imports Bulk JSON Questions
    console.log('\n10. Teacher Imports Bulk JSON Questions...');
    const bulkJsonRes = await request(
      'POST',
      `/api/institute/exams/${examId}/bulk-import`,
      {
        questions: [
          {
            question_text: `The value of lim(x->0) (sin 5x) / x is (Drill ${testTimestamp}):`,
            option_a: '0',
            option_b: '1',
            option_c: '5',
            option_d: 'Does not exist',
            correct_option: 'C',
            explanation: 'Standard limit lim(t->0) (sin t)/t = 1. Multiply and divide by 5.',
            subject: 'Mathematics',
            difficulty: 'easy'
          },
          {
            question_text: `The rank of a 3x3 identity matrix is (Drill ${testTimestamp}):`,
            option_a: '1',
            option_b: '2',
            option_c: '3',
            option_d: '0',
            correct_option: 'C',
            explanation: 'An identity matrix of order n has full rank n.',
            subject: 'Mathematics',
            difficulty: 'easy'
          }
        ]
      },
      teacherToken
    );
    assert(bulkJsonRes.status === 200, 'Bulk JSON import returned 200');
    assert(bulkJsonRes.data?.imported_count === 2, `Bulk imported 2 questions successfully`);

    // 11. Teacher Verifies Exam Question List
    console.log('\n11. Teacher Verifies Exam Questions List...');
    const getQsRes = await request('GET', `/api/institute/exams/${examId}/questions`, null, teacherToken);
    assert(getQsRes.status === 200, 'Fetched questions successfully');
    assert(getQsRes.data?.questions?.length >= 3, `Exam has ${getQsRes.data?.questions?.length} questions`);

    // 12. Student Joins Exam Using Join Code
    console.log('\n12. Student Joins Exam using Join Code...');
    const joinRes = await request(
      'POST',
      '/api/institute/exams/join',
      {
        join_code: joinCode
      },
      studentToken
    );
    assert(joinRes.status === 200, 'Student joined exam successfully using Join Code', JSON.stringify(joinRes.data));
    const participantId = joinRes.data?.participant?.id;
    assert(participantId, `Participant ID generated: ${participantId}`);

    // 13. Student Proctoring: 3 Strikes & Auto-Submission
    console.log('\n13. Testing 3-Strike Proctoring Engine (App Switching)...');
    // Strike 1
    const strike1 = await request(
      'POST',
      '/api/institute/exams/violations',
      {
        participant_id: participantId,
        event_type: 'APP_BACKGROUNDED',
        details: 'Student switched away from CetBuddy application to WhatsApp.'
      },
      studentToken
    );
    assert(strike1.status === 200 && strike1.data?.strikes === 1, 'Strike 1 recorded with warning');

    // Strike 2
    const strike2 = await request(
      'POST',
      '/api/institute/exams/violations',
      {
        participant_id: participantId,
        event_type: 'APP_BACKGROUNDED',
        details: 'Student attempted split screen browser search.'
      },
      studentToken
    );
    assert(strike2.status === 200 && strike2.data?.strikes === 2, 'Strike 2 recorded with final warning');

    // Strike 3 (Breach Limit -> Auto-Submission Triggered)
    const strike3 = await request(
      'POST',
      '/api/institute/exams/violations',
      {
        participant_id: participantId,
        event_type: 'APP_BACKGROUNDED',
        details: 'Student left exam screen third time.'
      },
      studentToken
    );
    assert(strike3.status === 200 && strike3.data?.strikes === 3, 'Strike 3 recorded');
    assert(strike3.data?.auto_submitted === true, 'Auto-submission triggered immediately on 3rd strike');

    // 14. Teacher Inspects Results & Performance
    console.log('\n14. Teacher Inspects Student Results & Auto-Submit Status...');
    const resultsRes = await request('GET', `/api/institute/exams/${examId}/results`, null, teacherToken);
    assert(resultsRes.status === 200, 'Teacher fetched exam results');
    const studentResult = resultsRes.data?.participants?.find((p) => p.id === participantId);
    assert(studentResult !== undefined, 'Participant found in results table');
    assert(studentResult?.auto_submitted === 1, 'Participant correctly flagged as auto_submitted (3 strikes)');
    assert(studentResult?.status === 'submitted', 'Participant status marked submitted');

    // 15. Teacher Audits Violations
    console.log('\n15. Teacher Reviews Participant Violation Audit Trail...');
    const auditRes = await request(
      'GET',
      `/api/institute/exams/${examId}/violations/${participantId}`,
      null,
      teacherToken
    );
    assert(auditRes.status === 200, 'Fetched violation audit trail');
    assert(auditRes.data?.violations?.length === 3, `Audit log contains exactly 3 violation records`);

    // 15b. Student & Teacher Question-by-Question Paper Review with Explanations
    console.log('\n15b. Verifying Question-by-Question Paper Review & Explanations...');
    const studentPaperRes = await request(
      'GET',
      `/api/institute/exams/participants/${participantId}/results`,
      null,
      studentToken
    );
    assert(studentPaperRes.status === 200, 'Student fetched question-by-question review results');
    assert(
      studentPaperRes.data?.participant?.submission_reason?.includes('3 screen-focus violations'),
      `Submission reason confirms: "${studentPaperRes.data?.participant?.submission_reason}"`
    );
    assert(
      studentPaperRes.data?.questions?.length >= 3,
      `Student paper contains ${studentPaperRes.data?.questions?.length} detailed questions`
    );
    const q1 = studentPaperRes.data?.questions?.[0];
    assert(q1?.question_text, 'Question text is present in paper review');
    assert(q1?.option_a && q1?.option_b && q1?.option_c && q1?.option_d, 'All 4 options (A-D) are present in paper review');
    assert(q1?.correct_option, 'Correct option is present in paper review');
    assert(q1?.explanation, 'Explanation is present in paper review');

    // Teacher accesses same paper review
    const teacherPaperRes = await request(
      'GET',
      `/api/institute/exams/participants/${participantId}/results`,
      null,
      teacherToken
    );
    assert(teacherPaperRes.status === 200, 'Teacher fetched question-by-question student paper review');
    assert(teacherPaperRes.data?.questions?.length >= 3, 'Teacher sees all question breakdowns');

    // 16. Admin Web Portal Overview Updates
    console.log('\n16. Verifying Admin Web Portal Overview Metrics...');
    const adminOverviewRes = await request('GET', '/api/admin/teachers', null, adminToken);
    assert(adminOverviewRes.status === 200, 'Admin fetched updated teacher directory');
    const updatedTeacher = adminOverviewRes.data?.teachers?.find((t) => t.id === teacherId);
    assert(updatedTeacher?.exams_created >= 1, `Teacher shows ${updatedTeacher?.exams_created} exams created`);
    assert(updatedTeacher?.total_students_joined >= 1, `Teacher shows ${updatedTeacher?.total_students_joined} students joined`);

    // 17. Admin Suspend Teacher Action
    console.log('\n17. Admin Suspends Teacher Access...');
    const suspendRes = await request(
      'PATCH',
      `/api/admin/teachers/${teacherId}/status`,
      {
        status: 'SUSPENDED',
        admin_notes: 'Temporary suspension for audit.'
      },
      adminToken
    );
    console.log('Suspend response:', suspendRes.status, suspendRes.data);
    assert(suspendRes.status === 200, 'Admin suspension returned 200', JSON.stringify(suspendRes.data));

    const suspendedLoginRes = await request('POST', '/api/auth/teacher/login', {
      email: teacherEmail,
      password: teacherPassword
    });
    assert(suspendedLoginRes.status === 403, 'Suspended teacher login is blocked with HTTP 403');
    assert(
      suspendedLoginRes.data?.teacher_status === 'SUSPENDED',
      'Suspended teacher status confirmed'
    );

    // 18. Admin Re-Activates Teacher Action
    console.log('\n18. Admin Re-Activates Teacher Access...');
    const activateRes = await request(
      'PATCH',
      `/api/admin/teachers/${teacherId}/status`,
      {
        status: 'APPROVED',
        admin_notes: 'Re-activated.'
      },
      adminToken
    );
    assert(activateRes.status === 200, 'Admin re-activation returned 200');

    const reactivatedLoginRes = await request('POST', '/api/auth/teacher/login', {
      email: teacherEmail,
      password: teacherPassword
    });
    assert(reactivatedLoginRes.status === 200, 'Re-activated teacher can log in again');

    console.log('\n===============================================================');
    console.log(`📊 Test Summary: ${passed} PASSED, ${failed} FAILED`);
    console.log('===============================================================');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Fatal test error:', err);
    process.exit(1);
  }
}

run();
