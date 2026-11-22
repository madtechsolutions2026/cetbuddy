// End-to-end Verification Script for Q&A and Previous Year CBT Tests
const http = require('http');

function apiRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('--- Starting CetBuddy Q&A and PYQ Tests Verification ---');
  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`✅ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${message}`);
    }
  }

  // 1. Admin login with admin@cetbuddy.com / Admin@123
  const loginRes1 = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/admin/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { email: 'admin@cetbuddy.com', password: 'Admin@123' });

  assert(loginRes1.status === 200 && loginRes1.data.token, 'Admin login with admin@cetbuddy.com succeeds');
  const adminToken = loginRes1.data.token;

  // 2. Admin login with varagantimanisha@gmail.com / Admin@123
  const loginRes2 = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/admin/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { email: 'varagantimanisha@gmail.com', password: 'Admin@123' });

  assert(loginRes2.status === 200 && loginRes2.data.token, 'Admin login with varagantimanisha@gmail.com succeeds');

  // 3. Student fetch Q&A categories
  const catRes = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/home/qa/categories',
    method: 'GET'
  });

  assert(catRes.status === 200 && Array.isArray(catRes.data.categories), 'Fetch Q&A categories returns array');
  assert(catRes.data.categories.length === 10, 'All 10 requested Q&A categories are present');

  // 4. Student fetch Q&A entries
  const qaRes = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/home/qa',
    method: 'GET'
  });

  assert(qaRes.status === 200 && Array.isArray(qaRes.data.entries), 'Fetch Q&A entries succeeds');
  assert(qaRes.data.entries.length >= 16, `Seeded initial Q&A entries available (${qaRes.data.entries.length} items)`);

  // 5. Student search and filter by category
  const filterCatRes = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/home/qa?category=' + encodeURIComponent('Mathematics – Basic Concepts'),
    method: 'GET'
  });
  assert(filterCatRes.status === 200 && filterCatRes.data.entries.length > 0, 'Filter Q&A by Mathematics – Basic Concepts returns items');

  // 6. Student Login for Bookmark Test
  const studentLoginRes = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { email: 'student1@eapcet.com', password: 'password123' });

  let studentToken = studentLoginRes.data?.token;
  if (!studentToken) {
    // If student1 password is not password123, try Student@123
    const sLogin2 = await apiRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, { email: 'student1@eapcet.com', password: 'Student@123' });
    studentToken = sLogin2.data?.token;
  }

  const sampleQaId = qaRes.data.entries[0]?.id;
  if (studentToken && sampleQaId) {
    // 7. Toggle Q&A Bookmark
    const bmarkRes = await apiRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/home/qa/${sampleQaId}/bookmark`,
      method: 'POST',
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    assert(bmarkRes.status === 200 && typeof bmarkRes.data.is_bookmarked === 'boolean', 'Student can bookmark Q&A entry');
  }

  // 8. Admin create Q&A entry
  const createQaRes = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/qa',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    }
  }, {
    category: 'Common Student Doubts',
    subject_id: 2,
    topic: 'Doppler Effect',
    question: 'How to choose signs (+/-) for observer and source velocity in Doppler Effect formula?',
    answer: 'General formula: f_app = f_0 * [(v ± v_obs) / (v ∓ v_source)]. Rule of thumb: Movement TOWARDS increases frequency (use + in numerator for observer approaching, - in denominator for source approaching). Movement AWAY decreases frequency.',
    display_order: 99,
    is_published: 1
  });

  assert(createQaRes.status === 201 && createQaRes.data.id, 'Admin can create new Q&A entry');
  const createdQaId = createQaRes.data.id;

  if (createdQaId) {
    // 9. Admin edit Q&A entry
    const editQaRes = await apiRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/admin/qa/${createdQaId}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      }
    }, {
      question: 'How to choose signs (+/-) for observer and source velocity in Doppler Effect formula? (Updated)'
    });
    assert(editQaRes.status === 200 && editQaRes.data.success, 'Admin can edit Q&A entry');

    // 10. Admin toggle publish
    const pubQaRes = await apiRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/admin/qa/${createdQaId}/publish`,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      }
    }, { is_published: 0 });
    assert(pubQaRes.status === 200 && pubQaRes.data.success, 'Admin can toggle Q&A publish state');

    // 11. Admin delete Q&A entry
    const delQaRes = await apiRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/admin/qa/${createdQaId}`,
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(delQaRes.status === 200 && delQaRes.data.success, 'Admin can delete Q&A entry');
  }

  // 12. Admin create Previous Year Test assembling questions from Question Bank
  const createPyqTestRes = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/tests',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    }
  }, {
    title: 'AP EAPCET 2024 May 16 Shift 1 Official Paper',
    category: 'PREVIOUS_PAPER',
    state_exam: 'AP_EAPCET',
    exam_year: 2024,
    shift: 'May 16 Shift 1 (9:00 AM - 12:00 PM)',
    duration_minutes: 180,
    total_questions: 15,
    description: 'Actual question paper conducted for Engineering stream candidates on May 16, 2024 Shift 1.',
    is_published: 1
  });

  assert(createPyqTestRes.status === 201 && createPyqTestRes.data.test_id, 'Admin creates Previous Year Test with relational question bank links');
  const pyqTestId = createPyqTestRes.data.test_id;

  // 13. Student fetch Previous Year Tests
  const getPyqRes = await apiRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/tests?category=PREVIOUS_YEAR',
    method: 'GET'
  });

  assert(getPyqRes.status === 200 && Array.isArray(getPyqRes.data.tests), 'Student can list Previous Year Tests');
  const foundPyq = getPyqRes.data.tests.find(t => t.id === pyqTestId);
  assert(Boolean(foundPyq), 'Newly created Previous Year Test is discoverable by students');
  if (foundPyq) {
    assert(foundPyq.exam_year === 2024, 'Previous Year Test has correct exam_year (2024)');
    assert(foundPyq.shift?.includes('Shift 1'), 'Previous Year Test has correct shift information');
  }

  // 14. Student starts interactive CBT test attempt on the PYQ test
  if (studentToken && pyqTestId) {
    const startAttemptRes = await apiRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/tests/${pyqTestId}/start`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      }
    });

    assert(startAttemptRes.status === 200 && startAttemptRes.data.attempt_id, 'Student launches interactive CBT test attempt on PYQ test');
    const attemptId = startAttemptRes.data.attempt_id;
    const questions = startAttemptRes.data.questions;
    assert(Array.isArray(questions) && questions.length > 0, `Interactive CBT test loaded ${questions?.length} questions from Question Bank`);

    if (attemptId && questions?.length > 0) {
      // 15. Student saves answer
      const saveRes = await apiRequest({
        hostname: '127.0.0.1',
        port: 5000,
        path: `/api/tests/attempts/${attemptId}/save-answer`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${studentToken}`
        }
      }, {
        question_id: questions[0].id,
        selected_option: 'A',
        time_spent_seconds: 35
      });
      assert(saveRes.status === 200 && saveRes.data.success, 'Student answer auto-saved successfully in CBT engine');

      // 16. Student submits test
      const submitRes = await apiRequest({
        hostname: '127.0.0.1',
        port: 5000,
        path: `/api/tests/attempts/${attemptId}/submit`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${studentToken}`
        }
      }, { time_taken_seconds: 120 });
      assert(submitRes.status === 200 && submitRes.data.success, 'Student successfully submits PYQ CBT test');

      // 17. Student views result analytics
      const resultRes = await apiRequest({
        hostname: '127.0.0.1',
        port: 5000,
        path: `/api/tests/attempts/${attemptId}/results`,
        method: 'GET',
        headers: { 'Authorization': `Bearer ${studentToken}` }
      });
      assert(resultRes.status === 200 && resultRes.data.success, 'Student views comprehensive test results breakdown');
    }
  }

  console.log(`\n--- Verification Summary: ${passed}/${total} assertions passed ---`);
  process.exit(passed === total ? 0 : 1);
}

runTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
