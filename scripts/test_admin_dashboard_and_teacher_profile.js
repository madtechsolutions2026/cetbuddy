// Comprehensive E2E Verification Suite for CetBuddy Admin Dashboard & Complete Teacher Profile
const http = require('http');
const { query, initDatabase } = require('../backend/src/db/db');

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
  console.log('🧪 Starting CetBuddy Admin Dashboard & Teacher Profile E2E Tests');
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
    await initDatabase();

    // 1. Admin Login
    console.log('1. Admin Authentication...');
    const adminLogin = await request('POST', '/api/auth/admin/login', {
      email: 'admin@cetbuddy.com',
      password: 'Admin@123'
    });
    assert(adminLogin.status === 200 && adminLogin.data?.token, 'Admin logged in successfully');
    const adminToken = adminLogin.data?.token;

    // 2. Database direct queries vs Dashboard API numbers
    console.log('\n2. Verifying Main KPI Numbers Against Database Aggregations...');
    const [dbStudents] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'student'");
    const [dbTutors] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'tutor'");
    const [dbTeachers] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'teacher'");
    const [dbMockAttempts] = await query('SELECT COUNT(*) as c FROM mock_test_attempts');
    const [dbExamParts] = await query("SELECT COUNT(*) as c FROM exam_participants WHERE status = 'submitted'");
    const expectedAttempts = (dbMockAttempts.c || 0) + (dbExamParts.c || 0);

    const dashRes = await request('GET', '/api/admin/dashboard?range=this_month', null, adminToken);
    assert(dashRes.status === 200, 'Dashboard API returned HTTP 200');
    const kpi = dashRes.data?.stats?.kpi;

    assert(kpi?.total_students === dbStudents.c, `KPI Total Students (${kpi?.total_students}) matches DB (${dbStudents.c})`);
    assert(kpi?.total_tutors === dbTutors.c, `KPI Total Tutors (${kpi?.total_tutors}) matches DB (${dbTutors.c})`);
    assert(kpi?.total_teachers === dbTeachers.c, `KPI Total Teachers (${kpi?.total_teachers}) matches DB (${dbTeachers.c})`);
    assert(kpi?.total_test_attempts === expectedAttempts, `KPI Exam Attempts (${kpi?.total_test_attempts}) matches DB sum (${expectedAttempts})`);
    assert(kpi?.total_revenue_inr > 0, `Gross Revenue is positive (₹${kpi?.total_revenue_inr})`);
    assert(kpi?.active_subscriptions > 0, `Active Subscriptions count is positive (${kpi?.active_subscriptions})`);

    // 3. Testing Date Range Filters
    console.log('\n3. Testing Date Range Filters (Today, Yesterday, 7 Days, Last Month, Custom)...');
    const rangesToTest = ['today', 'yesterday', '7days', 'last_month', 'last_6_months'];
    for (const r of rangesToTest) {
      const res = await request('GET', `/api/admin/dashboard?range=${r}`, null, adminToken);
      assert(res.status === 200, `Filter range '${r}' returned HTTP 200`);
      assert(res.data?.stats?.filtered_analytics?.range === r, `Filter response confirmed range is '${r}'`);
    }

    // Custom date range
    const todayStr = new Date().toISOString().slice(0, 10);
    const customRes = await request('GET', `/api/admin/dashboard?range=custom&start_date=2026-11-01&end_date=${todayStr}`, null, adminToken);
    assert(customRes.status === 200, 'Custom date range returned HTTP 200');
    assert(customRes.data?.stats?.filtered_analytics?.range === 'custom', 'Custom date range confirmed');

    // 4. Pending Actions & Quick Insights
    console.log('\n4. Verifying Pending Actions & Quick Insights...');
    const pending = dashRes.data?.stats?.pending_actions;
    const insights = dashRes.data?.stats?.quick_insights;
    assert(pending !== undefined, 'Pending actions object present');
    assert(typeof pending?.pending_teachers === 'number', `Pending teachers is a number (${pending?.pending_teachers})`);
    assert(typeof pending?.pending_tutors === 'number', `Pending tutors is a number (${pending?.pending_tutors})`);
    assert(typeof pending?.pending_demos === 'number', `Pending demos is a number (${pending?.pending_demos})`);
    assert(typeof pending?.pending_payments === 'number', `Pending payments is a number (${pending?.pending_payments})`);

    assert(insights !== undefined, 'Quick insights object present');
    assert(typeof insights?.exams_completed === 'number', `Exams completed count is valid (${insights?.exams_completed})`);
    assert(typeof insights?.exams_scheduled === 'number', `Exams scheduled count is valid (${insights?.exams_scheduled})`);
    assert(typeof insights?.referral_redemptions === 'number', `Referral redemptions count is valid (${insights?.referral_redemptions})`);

    // 5. Recent Platform Activity
    console.log('\n5. Verifying Recent Activity Feed...');
    const recentActivity = dashRes.data?.stats?.recent_activity;
    assert(Array.isArray(recentActivity), 'Recent activity is an array');
    assert(recentActivity.length > 0, `Recent activity has records (${recentActivity.length} items)`);
    const firstAct = recentActivity[0];
    assert(firstAct?.activity_type !== undefined, `First activity has type: ${firstAct?.activity_type}`);
    assert(firstAct?.user_name !== undefined, `First activity has user_name: ${firstAct?.user_name}`);
    assert(firstAct?.description !== undefined, `First activity has description: ${firstAct?.description}`);
    assert(firstAct?.timestamp !== undefined, `First activity has timestamp: ${firstAct?.timestamp}`);

    // 6. Complete Teacher Profile Inspection
    console.log('\n6. Testing Teacher Complete Profile...');
    const teachersListRes = await request('GET', '/api/admin/teachers', null, adminToken);
    assert(teachersListRes.status === 200, 'Teachers directory list fetched');
    const teachers = teachersListRes.data?.teachers || [];
    assert(teachers.length > 0, `Found ${teachers.length} teachers in database`);

    const targetTeacher = teachers[0];
    const profileRes = await request('GET', `/api/admin/teachers/${targetTeacher.id}/profile`, null, adminToken);
    assert(profileRes.status === 200, 'Teacher profile endpoint returned HTTP 200');
    const profile = profileRes.data?.profile;
    assert(profile?.teacher !== undefined, 'Profile personal info present');
    assert(profile?.teacher?.full_name === targetTeacher.full_name, `Full name matches: ${profile?.teacher?.full_name}`);
    assert(profile?.teacher?.teacher_id !== undefined, `Teacher ID formatted: ${profile?.teacher?.teacher_id}`);
    assert(profile?.teacher?.email === targetTeacher.email, `Email matches: ${profile?.teacher?.email}`);
    assert(profile?.teacher?.password_hash === undefined, 'Security: password_hash is omitted');
    assert(profile?.teacher?.reset_token_hash === undefined, 'Security: reset_token_hash is omitted');

    // Academic & Institution info
    assert(profile?.teacher?.qualification !== undefined, `Qualification present: ${profile?.teacher?.qualification}`);
    assert(profile?.teacher?.subjects_taught !== undefined, `Subjects taught present: ${profile?.teacher?.subjects_taught}`);
    assert(profile?.teacher?.teaching_mode !== undefined, `Teaching mode present: ${profile?.teacher?.teaching_mode}`);
    assert(profile?.teacher?.languages_known !== undefined, `Languages known present: ${profile?.teacher?.languages_known}`);

    // Statistics
    console.log('\n7. Verifying Teacher Exam Statistics & Unique Students...');
    const stats = profile?.statistics;
    assert(typeof stats?.total_exams === 'number', `Total exams created: ${stats?.total_exams}`);
    assert(typeof stats?.draft_exams === 'number', `Draft exams: ${stats?.draft_exams}`);
    assert(typeof stats?.live_exams === 'number', `Live exams: ${stats?.live_exams}`);
    assert(typeof stats?.completed_exams === 'number', `Completed exams: ${stats?.completed_exams}`);
    assert(typeof stats?.upcoming_exams === 'number', `Upcoming exams: ${stats?.upcoming_exams}`);
    assert(typeof stats?.unique_students_joined === 'number', `Unique students joined: ${stats?.unique_students_joined}`);
    assert(typeof stats?.total_attempts === 'number', `Total test attempts: ${stats?.total_attempts}`);

    // Exam-wise Details
    console.log('\n8. Verifying Exam-Wise Details in Profile...');
    assert(Array.isArray(profile?.exams), 'Profile exams list is an array');
    if (profile?.exams?.length > 0) {
      const ex = profile.exams[0];
      assert(ex.title !== undefined, `Exam title: ${ex.title}`);
      assert(ex.join_code !== undefined, `Join code: ${ex.join_code}`);
      assert(ex.subject !== undefined, `Subject: ${ex.subject}`);
      assert(typeof ex.total_questions === 'number', `Questions: ${ex.total_questions}`);
      assert(typeof ex.students_joined === 'number', `Joined: ${ex.students_joined}`);
      assert(typeof ex.students_submitted === 'number', `Submitted: ${ex.students_submitted}`);
      assert(['scheduled', 'live', 'completed', 'draft'].includes(ex.status), `Exam dynamic status: ${ex.status}`);

      // 9. Inspect Student Results for this exam
      console.log('\n9. Testing Student Results for Exam...');
      const examResultsRes = await request('GET', `/api/institute/exams/${ex.id}/results`, null, adminToken);
      assert(examResultsRes.status === 200, `Exam results endpoint returned HTTP 200 for Exam ID ${ex.id}`);
      assert(examResultsRes.data?.exam_code === ex.join_code, `Exam code matches: ${examResultsRes.data?.exam_code}`);
      assert(Array.isArray(examResultsRes.data?.participants), 'Participants array present in results');
    }

    // 10. Testing Admin Actions (Approve, Suspend, Reactivate)
    console.log('\n10. Testing Admin Teacher Governance Actions...');
    // Create a new teacher to test state transitions cleanly
    const ts = Date.now();
    const testEmail = `prof_governance_${ts}@college.ac.in`;
    const regRes = await request('POST', '/api/auth/teacher/register', {
      full_name: 'Prof. Governance Test',
      email: testEmail,
      phone: `99${String(ts).slice(-8)}`,
      institute_name: 'Test Junior College',
      qualification: 'Ph.D Physics',
      subjects_taught: 'Physics',
      password: 'Password@123',
      confirm_password: 'Password@123'
    });
    assert(regRes.status === 201, 'Test teacher registered with PENDING status');
    const teacherId = regRes.data?.teacher_id || regRes.data?.user?.id;

    // Approve
    const appRes = await request('PATCH', `/api/admin/teachers/${teacherId}/status`, {
      status: 'APPROVED',
      admin_notes: 'Approved during automated test.'
    }, adminToken);
    assert(appRes.status === 200, 'Teacher approved successfully');

    // Verify status in profile
    const profApp = await request('GET', `/api/admin/teachers/${teacherId}/profile`, null, adminToken);
    assert(profApp.data?.profile?.teacher?.teacher_status === 'APPROVED', 'Profile confirms status is APPROVED');

    // Suspend
    const suspRes = await request('PATCH', `/api/admin/teachers/${teacherId}/status`, {
      status: 'SUSPENDED',
      admin_notes: 'Suspended during automated test.'
    }, adminToken);
    assert(suspRes.status === 200, 'Teacher suspended successfully');

    // Verify status in profile
    const profSusp = await request('GET', `/api/admin/teachers/${teacherId}/profile`, null, adminToken);
    assert(profSusp.data?.profile?.teacher?.teacher_status === 'SUSPENDED', 'Profile confirms status is SUSPENDED');
    assert(profSusp.data?.profile?.teacher?.is_active === 0, 'Profile confirms is_active = 0');

    // Reactivate
    const reactRes = await request('PATCH', `/api/admin/teachers/${teacherId}/status`, {
      status: 'APPROVED',
      admin_notes: 'Reactivated during automated test.'
    }, adminToken);
    assert(reactRes.status === 200, 'Teacher reactivated successfully');

    // 11. Confirm Teacher Mobile Login Works After Reactivation
    console.log('\n11. Confirming Teacher Mobile Login Works After Governance Workflow...');
    const teacherLogin = await request('POST', '/api/auth/teacher/login', {
      email: testEmail,
      password: 'Password@123'
    });
    assert(teacherLogin.status === 200 && teacherLogin.data?.token, 'Teacher logged in to mobile successfully');
    const teacherToken = teacherLogin.data?.token;

    const myExams = await request('GET', '/api/institute/exams/my-exams', null, teacherToken);
    assert(myExams.status === 200, 'Teacher mobile dashboard loaded exams successfully');

    console.log('\n========================================================================');
    console.log(`📊 Test Summary: ${passed} PASSED, ${failed} FAILED`);
    console.log('========================================================================');

    process.exit(failed === 0 ? 0 : 1);
  } catch (err) {
    console.error('Fatal test error:', err);
    process.exit(1);
  }
}

run();
