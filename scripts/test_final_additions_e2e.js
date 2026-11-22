/**
 * End-to-End Test Suite: CETBUDDY - FINAL REQUIREMENT ADDITIONS AND CORRECTIONS
 * Tests:
 * 1. Previous Year Tests CBT (Tests section, not separate Home card)
 * 2. Q&A App Help Centre FAQs (Dynamic loading, categories, bookmarking)
 * 3. Strict Student vs Tutor Subscription Separation
 * 4. Tutor Approval + Mandatory Subscription Payment Activation Workflow
 * 5. Feature Access Rules & Subscription Gating
 * 6. Referral Codes Validation, Role-gating & Redemptions
 * 7. Admin Dashboard Separated Student & Tutor Revenue
 * 8. Admin Referral & Offers Management CRUD
 */

const http = require('http');

const BASE_URL = 'http://127.0.0.1:5000/api';

function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path.startsWith('http') ? path : `${BASE_URL}${path}`);
    const reqOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    const req = http.request(reqOptions, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);

    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

let studentToken = null;
let studentUser = null;
let tutorToken = null;
let tutorUser = null;
let adminToken = null;

async function runTests() {
  console.log('================================================================');
  console.log(' CETBUDDY E2E VERIFICATION: FINAL REQUIREMENT ADDITIONS & FIXES ');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${testName} ${details ? '(' + details + ')' : ''}`);
      failed++;
    }
  }

  try {
    // -------------------------------------------------------------
    // Step 0: Authenticate Admin & Test Users
    // -------------------------------------------------------------
    console.log('[Step 0] Authenticating Admin, Student and Tutor...');
    
    // Admin login with Admin@123
    const adminRes = await request('/auth/admin/login', {
      method: 'POST',
      body: { email: 'admin@cetbuddy.com', password: 'Admin@123' }
    });
    assert(adminRes.data.success && adminRes.data.token, 'Admin Login Successful');
    adminToken = adminRes.data.token;

    // Student signup
    const testEmail = `student_test_${Date.now()}@cetbuddy.com`;
    const studentSignupRes = await request('/auth/student/signup', {
      method: 'POST',
      body: {
        full_name: 'Test Student',
        email: testEmail,
        phone: `987${Math.floor(1000000 + Math.random() * 9000000)}`,
        password: 'Password123!',
        confirm_password: 'Password123!',
        class_year: 'Intermediate 2nd Year',
        state: 'TG',
        district: 'Hyderabad'
      }
    });
    assert(studentSignupRes.data.success && studentSignupRes.data.token, 'Student Registered & Logged In');
    studentToken = studentSignupRes.data.token;
    studentUser = studentSignupRes.data.user;

    // -------------------------------------------------------------
    // Step 1: Previous Year Tests (Tests Section CBT)
    // -------------------------------------------------------------
    console.log('\n[Step 1] Previous Year Tests CBT Verification...');
    const pyqTestsRes = await request('/tests?category=PREVIOUS_YEAR', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(pyqTestsRes.data.success, 'Fetch PREVIOUS_YEAR Tests in Tests Section');
    console.log(`    Total Previous Year tests available: ${pyqTestsRes.data.tests?.length || 0}`);

    // Verify test details have shift, year, and timed CBT metadata
    if (pyqTestsRes.data.tests?.length > 0) {
      const firstPyq = pyqTestsRes.data.tests[0];
      assert(firstPyq.duration_minutes > 0, 'Previous Year test has timed duration (CBT mode)');
      assert(firstPyq.category === 'PREVIOUS_PAPER' || firstPyq.category === 'PREVIOUS_YEAR',
        'Category strictly tagged as Previous Year / Previous Paper');
    }

    // -------------------------------------------------------------
    // Step 2: Q&A - App Help Centre FAQs
    // -------------------------------------------------------------
    console.log('\n[Step 2] Q&A App Help Centre FAQs Verification...');
    const faqRes = await request('/home/qa', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(faqRes.data.success && Array.isArray(faqRes.data.entries), 'Fetch App Help Centre FAQs');
    const faqs = faqRes.data.entries || [];
    console.log(`    Total App FAQs returned: ${faqs.length}`);
    
    // Check that questions are about using CetBuddy
    const appQuestions = faqs.filter(f => /CetBuddy|subscribe|account|mock test|tutor|password/i.test(f.question));
    assert(appQuestions.length >= 5, 'FAQs contain official CetBuddy app guidance questions', `Found ${appQuestions.length}`);

    // Test bookmarking an FAQ
    if (faqs.length > 0) {
      const targetFaqId = faqs[0].id;
      const bRes = await request(`/home/qa/${targetFaqId}/bookmark`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(bRes.data.success, 'Student can bookmark Help Centre FAQ');
    }

    // -------------------------------------------------------------
    // Step 3: Strict Separation of Student & Tutor Subscriptions
    // -------------------------------------------------------------
    console.log('\n[Step 3] Strict Separation of Student vs Tutor Plans...');
    
    // Student requests plans: MUST return ONLY student plans
    const studentPlansRes = await request('/payments/plans', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentPlansRes.data.success, 'Student queried plans endpoint');
    const studentPlans = studentPlansRes.data.plans || [];
    const hasAnyTutorPlanForStudent = studentPlans.some(p => p.account_type === 'tutor' || p.id.includes('TUTOR'));
    assert(!hasAnyTutorPlanForStudent, 'Strict Separation: NO Tutor plans visible to Student');
    assert(studentPlans.every(p => p.account_type === 'student'), 'All returned plans are strictly student plans');
    console.log(`    Student plans returned: ${studentPlans.map(p => p.id + ' (₹' + p.price_inr + ')').join(', ')}`);

    // Public / Query explicitly requesting tutor plans: MUST return ONLY tutor plans
    const tutorPlansRes = await request('/payments/plans?account_type=tutor');
    assert(tutorPlansRes.data.success, 'Queried tutor plans endpoint');
    const tutorPlans = tutorPlansRes.data.plans || [];
    const hasAnyStudentPlanInTutor = tutorPlans.some(p => p.account_type === 'student' || p.id.includes('STUDENT'));
    assert(!hasAnyStudentPlanInTutor, 'Strict Separation: NO Student plans returned in Tutor query');
    assert(tutorPlans.every(p => p.account_type === 'tutor'), 'All returned plans are strictly tutor plans');
    console.log(`    Tutor plans returned: ${tutorPlans.map(p => p.id + ' (₹' + p.price_inr + ')').join(', ')}`);

    // -------------------------------------------------------------
    // Step 4: Tutor Approval + Mandatory Subscription Activation Flow
    // -------------------------------------------------------------
    console.log('\n[Step 4] Tutor Approval & Subscription Activation Flow...');
    
    // Register new tutor
    const tutorEmail = `tutor_test_${Date.now()}@cetbuddy.com`;
    const tutorPass = 'TutorPass123!';
    const regTutorRes = await request('/auth/tutor/signup', {
      method: 'POST',
      body: {
        full_name: 'Dr. Test Tutor',
        email: tutorEmail,
        phone: `912${Math.floor(1000000 + Math.random() * 9000000)}`,
        password: tutorPass,
        confirm_password: tutorPass,
        qualification: 'M.Sc., B.Ed Physics',
        experience_years: 6,
        subjects: ['Physics']
      }
    });
    assert(regTutorRes.data.success, 'New Tutor Registered Successfully');
    const registeredTutorId = regTutorRes.data.user?.id;

    // Attempt login BEFORE approval: Must be blocked with PENDING_VERIFICATION
    const loginPreApprove = await request('/auth/tutor/login', {
      method: 'POST',
      body: { email: tutorEmail, password: tutorPass }
    });
    assert(loginPreApprove.status === 403 && loginPreApprove.data.status === 'PENDING_VERIFICATION',
      'Unapproved Tutor blocked with PENDING_VERIFICATION');

    // Admin approves tutor via PUT /admin/tutors/:id/verify
    const approveRes = await request(`/admin/tutors/${registeredTutorId}/verify`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { status: 'approved', admin_notes: 'Credentials verified and approved by Admin' }
    });
    assert(approveRes.data.success, 'Admin Approved Tutor Profile');

    // Attempt login AFTER approval but BEFORE subscription payment: Must return NEEDS_SUBSCRIPTION_PAYMENT
    const loginPrePaid = await request('/auth/tutor/login', {
      method: 'POST',
      body: { email: tutorEmail, password: tutorPass }
    });
    assert(loginPrePaid.status === 403 && loginPrePaid.data.status === 'NEEDS_SUBSCRIPTION_PAYMENT',
      'Approved Tutor blocked until subscription payment (NEEDS_SUBSCRIPTION_PAYMENT)');
    assert(Array.isArray(loginPrePaid.data.tutor_plans) && loginPrePaid.data.tutor_plans.length > 0,
      'Login response provides available Tutor Subscription plans');
    const tutorActivationToken = loginPrePaid.data.token;

    // Tutor validates promo code (e.g. TUTOR100)
    const tutorPromoRes = await request('/payments/validate-promo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tutorActivationToken}` },
      body: { code: 'TUTOR100', plan_id: 'TUTOR_PRO_499', account_type: 'tutor' }
    });
    const tutorDisc = Number(tutorPromoRes.data.discount_amount || tutorPromoRes.data.promo?.discount_amount || 0);
    assert(tutorPromoRes.data.valid && tutorDisc === 100,
      'Tutor promo code TUTOR100 validated (₹100 discount applied)');

    // Tutor pays annual subscription
    const tutorOrderRes = await request('/payments/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tutorActivationToken}` },
      body: { plan_id: 'TUTOR_PRO_499', referral_code: 'TUTOR100' }
    });
    assert(tutorOrderRes.data.success && tutorOrderRes.data.order_id, 'Tutor Subscription Order Created');

    const tutorVerifyRes = await request('/payments/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tutorActivationToken}` },
      body: {
        order_id: tutorOrderRes.data.order_id,
        payment_id: `pay_tutor_${Date.now()}`,
        plan_id: 'TUTOR_PRO_499',
        referral_code: 'TUTOR100'
      }
    });
    assert(tutorVerifyRes.data.success, 'Tutor Subscription Payment Verified & Activated');

    // Attempt login AFTER subscription payment: MUST SUCCEED cleanly!
    const loginPostPaid = await request('/auth/tutor/login', {
      method: 'POST',
      body: { email: tutorEmail, password: tutorPass }
    });
    assert(loginPostPaid.data.success && loginPostPaid.data.token,
      'Fully Activated Tutor can now log in to Tutor Dashboard');
    tutorToken = loginPostPaid.data.token;

    // -------------------------------------------------------------
    // Step 5: Feature Access Control & Student Subscription
    // -------------------------------------------------------------
    console.log('\n[Step 5] Feature Access Control & Student Subscription...');
    
    // Check access to mock_tests before student subscribes
    const accessPre = await request('/payments/feature-access/mock_tests', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(accessPre.data.success, 'Feature access checked for mock_tests');
    console.log(`    Mock tests access before subscription: allowed = ${accessPre.data.allowed}`);

    // Student validates WELCOME10 promo code
    const studPromoRes = await request('/payments/validate-promo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { code: 'WELCOME10', plan_id: 'STUDENT_PLUS_299', account_type: 'student' }
    });
    const studDisc = Number(studPromoRes.data.discount_amount || studPromoRes.data.promo?.discount_amount || 0);
    assert(studPromoRes.data.valid && studDisc > 0,
      'Student promo code WELCOME10 validated (Percentage discount applied)');

    // Student tries to use tutor-only promo TUTOR100: MUST BE REJECTED!
    const rejectPromoRes = await request('/payments/validate-promo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { code: 'TUTOR100', plan_id: 'STUDENT_PLUS_299', account_type: 'student' }
    });
    assert(!rejectPromoRes.data.success, 'Strict Role Eligibility: Tutor-only promo rejected for Student');

    // Student creates payment order with WELCOME10
    const studOrderRes = await request('/payments/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { plan_id: 'STUDENT_PLUS_299', referral_code: 'WELCOME10' }
    });
    assert(studOrderRes.data.success && studOrderRes.data.order_id, 'Student Subscription Order Created');

    // Student verifies payment
    const studVerifyRes = await request('/payments/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        order_id: studOrderRes.data.order_id,
        payment_id: `pay_stud_${Date.now()}`,
        plan_id: 'STUDENT_PLUS_299',
        referral_code: 'WELCOME10'
      }
    });
    assert(studVerifyRes.data.success, 'Student Payment Verified & Plan Activated');

    // Check feature access after subscription: MUST BE ALLOWED!
    const accessPost = await request('/payments/feature-access/mock_tests', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(accessPost.data.allowed === true, 'Mock Tests unlocked after Student Subscription');

    // Check my-subscription returns details
    const mySubRes = await request('/payments/my-subscription', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(mySubRes.data.success && mySubRes.data.has_active_subscription === true,
      'Student profile reflects Active Subscription with days remaining');

    // -------------------------------------------------------------
    // Step 6: Admin Dashboard Revenue Separation
    // -------------------------------------------------------------
    console.log('\n[Step 6] Admin Dashboard Separated Analytics...');
    const dashRes = await request('/admin/dashboard', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(dashRes.data.success, 'Admin Dashboard API response received');
    const kpi = dashRes.data.stats?.kpi || {};
    assert(typeof kpi.student_revenue_inr === 'number', 'Student revenue separated in dashboard KPI');
    assert(typeof kpi.tutor_revenue_inr === 'number', 'Tutor revenue separated in dashboard KPI');
    assert(kpi.active_student_subscriptions > 0, 'Active student subscriptions logged');
    assert(kpi.active_tutor_subscriptions > 0, 'Active tutor subscriptions logged');
    assert(typeof kpi.referral_discounts_total === 'number', 'Referral discounts total tracked');
    assert(typeof kpi.net_revenue_after_discounts === 'number', 'Net revenue after discounts tracked');
    console.log(`    Student Revenue:  ₹${kpi.student_revenue_inr}`);
    console.log(`    Tutor Revenue:    ₹${kpi.tutor_revenue_inr}`);
    console.log(`    Active Students:  ${kpi.active_student_subscriptions}`);
    console.log(`    Active Tutors:    ${kpi.active_tutor_subscriptions}`);
    console.log(`    Referral Savings: ₹${kpi.referral_discounts_total}`);
    console.log(`    Net Revenue:      ₹${kpi.net_revenue_after_discounts}`);

    // -------------------------------------------------------------
    // Step 7: Admin Referral Codes & Offers Management CRUD
    // -------------------------------------------------------------
    console.log('\n[Step 7] Admin Referral Codes & Offers CRUD...');
    const testCode = `PROMO${Math.floor(100 + Math.random() * 900)}`;
    const createPromoRes = await request('/admin/referrals', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        name: 'Festive Student Promo',
        code: testCode,
        discount_type: 'PERCENTAGE',
        discount_value: 15,
        applicable_account_type: 'STUDENT',
        max_redemptions: 250
      }
    });
    assert(createPromoRes.data.success, 'Admin Created New Referral Promo Code');
    const createdOfferId = createPromoRes.data.offer_id;

    // Toggle active status
    const toggleRes = await request(`/admin/referrals/${createdOfferId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { is_active: 0 }
    });
    assert(toggleRes.data.success, 'Admin Toggled Referral Offer Status to Inactive');

    // Delete offer
    const deleteRes = await request(`/admin/referrals/${createdOfferId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(deleteRes.data.success, 'Admin Deleted Test Referral Offer');

    // -------------------------------------------------------------
    // Final Summary
    // -------------------------------------------------------------
    console.log('\n================================================================');
    console.log(` RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed === 0) {
      console.log('🎉 ALL FINAL REQUIREMENT ADDITIONS AND CORRECTIONS VERIFIED 100%!');
      process.exit(0);
    } else {
      console.error('❌ Some tests failed. Please review the output above.');
      process.exit(1);
    }

  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runTests();
