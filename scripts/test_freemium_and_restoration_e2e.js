const http = require('http');

function post(path, body, token) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(data)
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path: `/api${path}`,
        method: 'POST',
        headers
      },
      (res) => {
        let respData = '';
        res.on('data', (chunk) => (respData += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(respData) });
          } catch {
            resolve({ status: res.statusCode, body: respData });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function get(path, token) {
  return new Promise((resolve, reject) => {
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path: `/api${path}`,
        method: 'GET',
        headers
      },
      (res) => {
        let respData = '';
        res.on('data', (chunk) => (respData += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(respData) });
          } catch {
            resolve({ status: res.statusCode, body: respData });
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failed++;
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('CETBUDDY FREEMIUM & UI RESTORATION VERIFICATION SUITE');
  console.log('====================================================\n');

  // 1. Student Signup
  const rand = Math.floor(Math.random() * 900000 + 100000);
  const studentEmail = `student_freemium_${rand}@cetbuddy.local`;
  const signupRes = await post('/auth/student/signup', {
    full_name: 'Suresh Kumar',
    email: studentEmail,
    password: 'Password123!',
    confirm_password: 'Password123!',
    phone: `9848${rand}`,
    class_year: 'Intermediate 2nd Year',
    state: 'AP',
    district: 'Visakhapatnam'
  });
  assert(signupRes.status === 201 || signupRes.status === 200, `Student signup success: ${signupRes.body.message || ''}`);
  const token = signupRes.body.token;

  // 2. Separate Subscription Plans (Student receives ONLY student plans)
  const studentPlans = await get('/payments/plans', token);
  assert(studentPlans.status === 200 && studentPlans.body.account_type === 'student', 'Student plans queried');
  const hasOnlyStudentPlans = studentPlans.body.plans.every((p) => p.account_type === 'student');
  assert(hasOnlyStudentPlans, 'Student sees 100% student plans, 0 tutor plans');

  // 3. Tutor Plans query check
  const tutorPlans = await get('/payments/plans?account_type=tutor', token);
  assert(tutorPlans.status === 200 && tutorPlans.body.account_type === 'tutor', 'Tutor plans queried');
  const hasOnlyTutorPlans = tutorPlans.body.plans.every((p) => p.account_type === 'tutor');
  assert(hasOnlyTutorPlans, 'Tutor endpoint returns 100% tutor plans');

  // 4. Study Material Freemium Access
  console.log('\n--- Testing Study Material Freemium (First Item Free) ---');
  // First item
  const sm1 = await post('/payments/check-freemium', { content_type: 'study_material', item_id: '101' }, token);
  assert(sm1.body.allowed === true && sm1.body.is_free_item === true, '1st Study Material is FREE');

  // Re-opening the same item
  const sm1Repeat = await post('/payments/check-freemium', { content_type: 'study_material', item_id: '101' }, token);
  assert(sm1Repeat.body.allowed === true, 'Re-opening 1st Study Material is allowed');

  // Second distinct item
  const sm2 = await post('/payments/check-freemium', { content_type: 'study_material', item_id: '102' }, token);
  assert(sm2.body.allowed === false, '2nd Study Material is LOCKED (requires subscription)');

  // 5. Formula Bank Freemium Access
  console.log('\n--- Testing Formula Bank Freemium (First Item Free) ---');
  const f1 = await post('/payments/check-freemium', { content_type: 'formula', item_id: '201' }, token);
  assert(f1.body.allowed === true && f1.body.is_free_item === true, '1st Formula PDF is FREE');

  const f1Repeat = await post('/payments/check-freemium', { content_type: 'formula', item_id: '201' }, token);
  assert(f1Repeat.body.allowed === true, 'Re-opening 1st Formula PDF is allowed');

  const f2 = await post('/payments/check-freemium', { content_type: 'formula', item_id: '202' }, token);
  assert(f2.body.allowed === false, '2nd Formula PDF is LOCKED');

  // 6. Previous Papers Freemium Access
  console.log('\n--- Testing Previous Papers Freemium (First Item Free) ---');
  const pp1 = await post('/payments/check-freemium', { content_type: 'previous_paper', item_id: '301' }, token);
  assert(pp1.body.allowed === true && pp1.body.is_free_item === true, '1st Previous Paper is FREE');

  const pp2 = await post('/payments/check-freemium', { content_type: 'previous_paper', item_id: '302' }, token);
  assert(pp2.body.allowed === false, '2nd Previous Paper is LOCKED');

  // 7. Tests Freemium Access (by Category)
  console.log('\n--- Testing Tests Freemium (First Test Free) ---');
  const tMock1 = await post('/payments/check-freemium', { content_type: 'test', item_id: '401', test_category: 'MOCK' }, token);
  assert(tMock1.body.allowed === true && tMock1.body.is_free_item === true, '1st Mock Test is FREE');

  const tMock2 = await post('/payments/check-freemium', { content_type: 'test', item_id: '402', test_category: 'MOCK' }, token);
  assert(tMock2.body.allowed === false, '2nd Mock Test is LOCKED');

  const tPyq1 = await post('/payments/check-freemium', { content_type: 'test', item_id: '501', test_category: 'PREVIOUS_YEAR' }, token);
  assert(tPyq1.body.allowed === true && tPyq1.body.is_free_item === true, '1st Previous Year Test is FREE');

  const tPyq2 = await post('/payments/check-freemium', { content_type: 'test', item_id: '502', test_category: 'PREVIOUS_YEAR' }, token);
  assert(tPyq2.body.allowed === false, '2nd Previous Year Test is LOCKED');

  // 8. Tutor Profile Freemium Access
  console.log('\n--- Testing Tutor Profile Freemium (First Profile Free) ---');
  const tut1 = await post('/payments/check-freemium', { content_type: 'tutor_profile', item_id: '601' }, token);
  assert(tut1.body.allowed === true && tut1.body.is_free_item === true, '1st Tutor Profile view is FREE');

  const tut1Repeat = await post('/payments/check-freemium', { content_type: 'tutor_profile', item_id: '601' }, token);
  assert(tut1Repeat.body.allowed === true, 'Re-viewing 1st Tutor Profile is allowed');

  const tut2 = await post('/payments/check-freemium', { content_type: 'tutor_profile', item_id: '602' }, token);
  assert(tut2.body.allowed === false, '2nd Tutor Profile view is LOCKED');

  // 9. Unlock with Student Subscription
  console.log('\n--- Testing Subscription Upgrade & Full Unlock ---');
  // Order creation
  const orderRes = await post('/payments/create-order', { plan_id: 'STUDENT_PREMIUM_199' }, token);
  assert(orderRes.status === 200 && orderRes.body.order_id, 'Subscription payment order created');

  // Verify payment
  const verifyRes = await post('/payments/verify', {
    order_id: orderRes.body.order_id,
    payment_id: `pay_test_${Date.now()}`,
    signature: 'mock_sig_pass',
    plan_id: 'STUDENT_PREMIUM_199',
    amount: 199
  }, token);
  assert(verifyRes.status === 200 && verifyRes.body.success, 'Payment verified & subscription activated');

  // Now check that all previously locked items are UNLOCKED for the subscribed student!
  const sm2Unlocked = await post('/payments/check-freemium', { content_type: 'study_material', item_id: '102' }, token);
  assert(sm2Unlocked.body.allowed === true && sm2Unlocked.body.is_subscriber === true, '2nd Study Material is now UNLOCKED');

  const f2Unlocked = await post('/payments/check-freemium', { content_type: 'formula', item_id: '202' }, token);
  assert(f2Unlocked.body.allowed === true && f2Unlocked.body.is_subscriber === true, '2nd Formula PDF is now UNLOCKED');

  const pp2Unlocked = await post('/payments/check-freemium', { content_type: 'previous_paper', item_id: '302' }, token);
  assert(pp2Unlocked.body.allowed === true && pp2Unlocked.body.is_subscriber === true, '2nd Previous Paper is now UNLOCKED');

  const tMock2Unlocked = await post('/payments/check-freemium', { content_type: 'test', item_id: '402', test_category: 'MOCK' }, token);
  assert(tMock2Unlocked.body.allowed === true && tMock2Unlocked.body.is_subscriber === true, '2nd Mock Test is now UNLOCKED');

  const tut2Unlocked = await post('/payments/check-freemium', { content_type: 'tutor_profile', item_id: '602' }, token);
  assert(tut2Unlocked.body.allowed === true && tut2Unlocked.body.is_subscriber === true, '2nd Tutor Profile is now UNLOCKED');

  // 10. Home Dashboard & Q&A
  console.log('\n--- Testing Home Dashboard & Q&A ---');
  const homeRes = await get('/home/dashboard', token);
  assert(homeRes.status === 200 && homeRes.body.countdown, 'Home Dashboard API returns countdown & target date');
  assert(homeRes.body.countdown.days_remaining > 0, `EAPCET 2027 Countdown shows ${homeRes.body.countdown.days_remaining} days left`);

  const qaRes = await get('/home/qa', token);
  assert(qaRes.status === 200 && qaRes.body.entries.length > 0, `Q&A App Help Centre returns ${qaRes.body.entries.length} guides (100% free)`);

  console.log('\n====================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
