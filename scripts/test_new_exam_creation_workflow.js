// Comprehensive End-to-End Test Suite for CetBuddy Teacher Exam Creation Workflow
const http = require('http');

function request(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const postData = data ? JSON.stringify(data) : '';
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (postData) headers['Content-Length'] = Buffer.byteLength(postData);

    const req = http.request(
      { hostname: 'localhost', port: 5000, path, method, headers },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) });
          } catch {
            resolve({ status: res.statusCode, raw: body });
          }
        });
      }
    );
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function run() {
  console.log('========================================================================');
  console.log('🧪 Starting CetBuddy Complete Teacher Exam Creation Workflow Tests');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(cond, name, details = '') {
    if (cond) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} ${details}`);
      failed++;
    }
  }

  try {
    const ts = Date.now();
    const teacherEmail = `prof_satyanarayana_${ts}@chaitanya.edu.in`;
    const teacherPassword = 'Password@123';
    const teacherPhone = `98481${String(ts).slice(-5)}`;
    const studentEmail = `student_exam_${ts}@gmail.com`;

    // 1. Admin Login
    console.log('1. Admin Login...');
    const adminRes = await request('POST', '/api/auth/admin/login', {
      email: 'admin@cetbuddy.com',
      password: 'Admin@123'
    });
    assert(adminRes.status === 200 && adminRes.data?.token, 'Admin logged in');
    const adminToken = adminRes.data?.token;

    // 2. Teacher Registration & Approval
    console.log('\n2. Teacher Registration and Admin Approval...');
    const teacherRegRes = await request('POST', '/api/auth/teacher/register', {
      full_name: 'Prof. Satyanarayana Murthy',
      email: teacherEmail,
      phone: teacherPhone,
      institute_name: 'Sri Chaitanya Educational Institute - Hyderabad',
      qualification: 'M.Sc (Physics), Ph.D',
      subjects_taught: 'Physics & Mathematics',
      experience_years: 15,
      password: teacherPassword,
      confirm_password: teacherPassword
    });
    assert(teacherRegRes.status === 201, 'Teacher registered with status 201');
    const teacherId = teacherRegRes.data?.teacher_id;

    const approveRes = await request(
      'PATCH',
      `/api/admin/teachers/${teacherId}/status`,
      { status: 'APPROVED', admin_notes: 'Faculty credentials verified.' },
      adminToken
    );
    assert(approveRes.status === 200, 'Admin approved teacher registration');

    const teacherLoginRes = await request('POST', '/api/auth/teacher/login', {
      email: teacherEmail,
      password: teacherPassword
    });
    assert(teacherLoginRes.status === 200 && teacherLoginRes.data?.token, 'Teacher logged in successfully');
    const teacherToken = teacherLoginRes.data?.token;

    // 3. Test That Empty Exam Creation Is Blocked
    console.log('\n3. Verifying Empty Exam Creation Is Blocked...');
    const emptyExamRes = await request(
      'POST',
      '/api/institute/exams/create',
      {
        title: 'Empty Test Without Questions',
        subject: 'Physics',
        duration_minutes: 60,
        questions: []
      },
      teacherToken
    );
    assert(emptyExamRes.status === 400, 'Empty exam rejected with HTTP 400');
    assert(
      emptyExamRes.data?.message?.includes('Please add at least one question'),
      `Correct validation error: "${emptyExamRes.data?.message}"`
    );

    // 4. Test Invalid Questions Validation
    console.log('\n4. Verifying Question Structural Validation (No Silent Skipping)...');
    const invalidQRes = await request(
      'POST',
      '/api/institute/exams/create',
      {
        title: 'Incomplete Question Test',
        subject: 'Physics',
        duration_minutes: 60,
        questions: [
          {
            question_text: 'Incomplete question without option D',
            option_a: 'Opt A',
            option_b: 'Opt B',
            option_c: 'Opt C',
            // Missing option_d
            correct_option: 'A'
          }
        ]
      },
      teacherToken
    );
    assert(invalidQRes.status === 400, 'Incomplete question rejected with HTTP 400');
    assert(
      invalidQRes.data?.errors?.length > 0,
      `Reported question error: ${invalidQRes.data?.errors?.[0]}`
    );

    // 5. Stage Questions: Bulk JSON + Manual Entry Combined
    console.log('\n5. Creating Exam with Both Bulk JSON Questions and Manual Entry Questions...');
    const bulkJsonQuestions = [
      {
        question_text: 'What is the work done by a centripetal force on a particle moving in a circular path?',
        option_a: 'Positive',
        option_b: 'Negative',
        option_c: 'Zero',
        option_d: 'Infinite',
        correct_option: 'C',
        explanation: 'Work W = F * d * cos(90°) = 0 because centripetal force is always perpendicular to instantaneous displacement.',
        subject: 'Physics',
        marks: 1
      },
      {
        question_text: 'The dimensions of Planck\'s constant h are equal to that of:',
        option_a: 'Angular momentum',
        option_b: 'Linear momentum',
        option_c: 'Energy',
        option_d: 'Power',
        correct_option: 'A',
        explanation: '[h] = [E/v] = [M L^2 T^-1], which is identical to angular momentum L = r * p = [M L^2 T^-1].',
        subject: 'Physics',
        marks: 1
      }
    ];

    const manualQuestion = {
      question_text: 'An ideal transformer has a turn ratio Np/Ns = 10. If primary voltage is 220V, secondary voltage is:',
      option_a: '22V',
      option_b: '2200V',
      option_c: '220V',
      option_d: '0V',
      correct_option: 'A',
      explanation: 'Vs / Vp = Ns / Np => Vs = 220 * (1/10) = 22V.',
      subject: 'Physics',
      image_url: 'https://cetbuddy.app/diagrams/transformer.png',
      marks: 1
    };

    const allStagedQuestions = [...bulkJsonQuestions, manualQuestion];

    const nowDate = new Date();
    const todayDate = nowDate.toISOString().split('T')[0];
    const currentHour = String(nowDate.getHours()).padStart(2, '0');
    const currentMin = String(nowDate.getMinutes()).padStart(2, '0');
    const examPayload = {
      title: 'EAPCET Physics Grand Practice Test #1',
      subject: 'Physics',
      state_exam: 'BOTH',
      exam_date: todayDate,
      start_time: `${currentHour}:${currentMin}`,
      duration_minutes: 180,
      instructions: 'Strictly proctored EAPCET examination. 3-strike violation policy applies.',
      join_code: `PHY${Math.floor(100 + Math.random() * 900)}`,
      questions: allStagedQuestions
    };

    const createRes = await request('POST', '/api/institute/exams/create', examPayload, teacherToken);
    assert(createRes.status === 201, 'Exam created and published with HTTP 201');
    const createdExam = createRes.data?.exam;
    assert(createdExam?.id, `Exam ID: ${createdExam?.id}`);
    assert(createdExam?.join_code === examPayload.join_code, `Generated Join Code: ${createdExam?.join_code}`);
    assert(createdExam?.total_questions === 3, `Confirmed total questions: ${createdExam?.total_questions}`);
    assert(createdExam?.subject === 'Physics', 'Confirmed subject is Physics');
    const examId = createdExam.id;
    const joinCode = createdExam.join_code;

    // 6. Verify Dashboard Exam Card Data
    console.log('\n6. Checking Teacher Dashboard Exam Card Data...');
    const teacherExamsRes = await request('GET', '/api/institute/exams/my-exams', null, teacherToken);
    assert(teacherExamsRes.status === 200, 'Teacher exams fetched');
    const myExam = teacherExamsRes.data?.exams?.find((e) => e.id === examId);
    assert(myExam !== undefined, 'Created exam found in teacher dashboard list');
    assert(myExam?.title === examPayload.title, 'Title matches');
    assert(myExam?.subject === 'Physics', 'Subject is Physics');
    assert(myExam?.total_questions === 3, 'Question count is 3');
    assert(myExam?.join_code === joinCode, 'Join Code matches');
    assert(['scheduled', 'live'].includes(myExam?.status), `Exam status is ${myExam?.status}`);

    // 7. Test Student Joining Exam with Join Code
    console.log('\n7. Student Joins Exam using Join Code...');
    const studentRegRes = await request('POST', '/api/auth/student/signup', {
      full_name: 'Ananya Sharma',
      email: studentEmail,
      phone: '99' + Math.floor(10000000 + Math.random() * 90000000),
      password: 'Password@123',
      confirm_password: 'Password@123',
      class_year: 'INTER_2ND_YEAR',
      state: 'TG',
      district: 'Hyderabad'
    });
    assert(studentRegRes.status === 201 && studentRegRes.data?.token, 'Student registered');
    const studentToken = studentRegRes.data?.token;

    const joinRes = await request(
      'POST',
      '/api/institute/exams/join',
      { join_code: joinCode },
      studentToken
    );
    assert(joinRes.status === 200, 'Student joined exam successfully', JSON.stringify(joinRes.data));
    const participantId = joinRes.data?.participant?.id || joinRes.data?.participant_id;
    assert(participantId, `Participant ID: ${participantId}`);

    // 8. Test 3-Strike Security Warnings & Automatic Submission
    console.log('\n8. Testing 3-Strike Proctoring Engine...');
    // Strike 1
    const strike1 = await request(
      'POST',
      '/api/institute/exams/violations',
      {
        participant_id: participantId,
        event_type: 'APP_BACKGROUNDED',
        details: 'Warning 1: Student switched apps.'
      },
      studentToken
    );
    assert(strike1.status === 200 && strike1.data?.strikes === 1, 'Strike 1 recorded');

    // Strike 2
    const strike2 = await request(
      'POST',
      '/api/institute/exams/violations',
      {
        participant_id: participantId,
        event_type: 'APP_BACKGROUNDED',
        details: 'Warning 2: Final warning.'
      },
      studentToken
    );
    assert(strike2.status === 200 && strike2.data?.strikes === 2, 'Strike 2 recorded');

    // Strike 3 (Breach limit -> Auto-submission)
    const strike3 = await request(
      'POST',
      '/api/institute/exams/violations',
      {
        participant_id: participantId,
        event_type: 'APP_BACKGROUNDED',
        details: 'Strike 3: Exam automatically submitted.'
      },
      studentToken
    );
    assert(strike3.status === 200 && strike3.data?.strikes === 3, 'Strike 3 recorded');
    assert(strike3.data?.auto_submitted === true, 'Auto-submission triggered immediately on 3rd violation');

    // 9. Verify Question-by-Question Paper Review with Explanations
    console.log('\n9. Verifying Question-by-Question Paper Review with Explanations...');
    const paperRes = await request(
      'GET',
      `/api/institute/exams/participants/${participantId}/results`,
      null,
      teacherToken
    );
    assert(paperRes.status === 200, 'Teacher fetched student paper review');
    assert(
      paperRes.data?.participant?.submission_reason?.includes('3 screen-focus violations'),
      'Submission reason confirms 3 screen-focus violations'
    );
    assert(paperRes.data?.questions?.length === 3, `Paper has all 3 questions`);

    const q1 = paperRes.data?.questions?.find((q) => q.question_text?.includes('centripetal force'));
    assert(q1 !== undefined, 'Centripetal force question found in review');
    assert(q1?.correct_option === 'C', 'Correct option is C');
    assert(q1?.explanation?.includes('cos(90°)'), 'Detailed explanation is present');

    const q3 = paperRes.data?.questions?.find((q) => q.question_text?.includes('ideal transformer'));
    assert(q3 !== undefined, 'Transformer manual question found in review');
    assert(q3?.correct_option === 'A', 'Correct option is A');
    assert(q3?.explanation?.includes('Vs / Vp = Ns / Np'), 'Detailed transformer explanation is present');

    // 10. Test Exam Edit (Patch) Feature
    console.log('\n10. Testing Edit Exam Feature...');
    const editRes = await request(
      'PATCH',
      `/api/institute/exams/${examId}`,
      {
        title: 'EAPCET Physics Grand Practice Test #1 (Updated)',
        duration_minutes: 75,
        instructions: 'Updated instructions for session.'
      },
      teacherToken
    );
    assert(editRes.status === 200, 'Exam updated with status 200');
    assert(editRes.data?.exam?.duration_minutes === 75, 'Duration updated to 75');

    console.log('\n========================================================================');
    console.log(`📊 Test Summary: ${passed} PASSED, ${failed} FAILED`);
    console.log('========================================================================');

    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Fatal test error:', err);
    process.exit(1);
  }
}

run();
