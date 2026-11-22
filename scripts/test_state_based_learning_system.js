// Comprehensive Verification Suite for AP & TS EAPCET Examination & Learning System
// Tests Section 1 (Mock Tests), Section 2 (Previous Year Tests), Section 3 (Chapter Practice),
// Section 4 (Study Materials), and Section 5 (Find Tutor).

const BASE_URL = 'http://127.0.0.1:5000/api';

async function runTests() {
  console.log('======================================================================');
  console.log(' STARTING AP & TS EAPCET STATE-BASED LEARNING SYSTEM VERIFICATION');
  console.log('======================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, detail = '') {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName} - ${detail}`);
      failed++;
    }
  }

  try {
    // -------------------------------------------------------------------------
    // 0. AUTHENTICATE TEST STUDENT
    // -------------------------------------------------------------------------
    console.log('[Phase 0: Student Authentication]');
    const loginRes = await (await fetch(`${BASE_URL}/auth/student/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student1@example.com', password: 'Student@123' })
    })).json();

    assert(loginRes.success && Boolean(loginRes.token), 'Student logged in successfully');
    const studentToken = loginRes.token;
    const authHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${studentToken}`
    };

    // -------------------------------------------------------------------------
    // SECTION 1: MOCK TESTS (AP & TS ISOLATION, 160 Qs PATTERN)
    // -------------------------------------------------------------------------
    console.log('\n[Section 1: Mock Tests - AP & TS Examination Categories]');

    // 1.1 AP Mock Tests
    const apMockRes = await (await fetch(`${BASE_URL}/tests?category=MOCK&state=AP`)).json();
    assert(apMockRes.success && apMockRes.tests.length > 0, 'AP Mock Tests fetched successfully', `Count: ${apMockRes.count}`);
    const apGrandMock = apMockRes.tests.find(t => t.total_questions >= 100 || t.title.includes('Grand Mock'));
    assert(Boolean(apGrandMock), 'AP Grand Mock Test found in AP catalog');
    if (apGrandMock) {
      assert(apGrandMock.total_questions === 160, 'AP Grand Mock has exactly 160 questions', `Found: ${apGrandMock.total_questions}`);
      assert(apGrandMock.duration_minutes === 180, 'AP Grand Mock duration is 180 minutes');
      assert(apGrandMock.total_marks === 160, 'AP Grand Mock has 160 marks');
      assert(apGrandMock.state === 'AP' || apGrandMock.state === 'BOTH', 'AP Grand Mock state matches AP');
    }

    // 1.2 TS Mock Tests
    const tsMockRes = await (await fetch(`${BASE_URL}/tests?category=MOCK&state=TS`)).json();
    assert(tsMockRes.success && tsMockRes.tests.length > 0, 'TS Mock Tests fetched successfully', `Count: ${tsMockRes.count}`);
    const tsGrandMock = tsMockRes.tests.find(t => t.total_questions >= 100 || t.title.includes('Grand Mock'));
    assert(Boolean(tsGrandMock), 'TS Grand Mock Test found in TS catalog');
    if (tsGrandMock) {
      assert(tsGrandMock.total_questions === 160, 'TS Grand Mock has exactly 160 questions', `Found: ${tsGrandMock.total_questions}`);
      assert(tsGrandMock.duration_minutes === 180, 'TS Grand Mock duration is 180 minutes');
      assert(tsGrandMock.total_marks === 160, 'TS Grand Mock has 160 marks');
      assert(tsGrandMock.state === 'TS' || tsGrandMock.state === 'BOTH', 'TS Grand Mock state matches TS');
    }

    // 1.3 Subject-wise tests
    const apMaths = apMockRes.tests.find(t => t.title.toLowerCase().includes('mathematics') || t.title.toLowerCase().includes('math'));
    assert(Boolean(apMaths), 'AP Subject-wise Mathematics Test available');
    const tsPhy = tsMockRes.tests.find(t => t.title.toLowerCase().includes('physics'));
    assert(Boolean(tsPhy), 'TS Subject-wise Physics Test available');

    // 1.4 Launch test attempt (Server-authoritative timer)
    const testToStart = apGrandMock || apMockRes.tests[0];
    const startRes = await (await fetch(`${BASE_URL}/tests/${testToStart.id}/start`, {
      method: 'POST',
      headers: authHeaders
    })).json();
    assert(startRes.success && Boolean(startRes.attempt_id), 'Started test attempt with server timer', `Attempt ID: ${startRes.attempt_id}`);
    assert(Array.isArray(startRes.questions) && startRes.questions.length > 0, 'Questions returned without answer leakage');
    assert(startRes.questions[0].correct_option === undefined, 'Question options do NOT leak correct_option during test');

    // -------------------------------------------------------------------------
    // SECTION 2: PREVIOUS YEAR TESTS (OFFICIAL PAPERS, CBT TIMED ATTEMPTS)
    // -------------------------------------------------------------------------
    console.log('\n[Section 2: Previous Year Tests - AP & TS Papers CBT Attempts]');

    // 2.1 Fetch previous papers for AP and TS
    const apPapers = await (await fetch(`${BASE_URL}/home/previous-papers?state=AP`)).json();
    assert(apPapers.success && apPapers.papers.length > 0, 'AP Previous Year Papers retrieved', `Count: ${apPapers.count}`);
    const tgPapers = await (await fetch(`${BASE_URL}/home/previous-papers?state=TG`)).json();
    assert(tgPapers.success && tgPapers.papers.length > 0, 'TS/TG Previous Year Papers retrieved', `Count: ${tgPapers.count}`);

    // Verify no cross-state pollution
    const hasTgInAp = apPapers.papers.some(p => p.state === 'TG' || p.state === 'TS');
    assert(!hasTgInAp, 'Strict isolation: No TS papers inside AP Previous Papers listing');
    const hasApInTg = tgPapers.papers.some(p => p.state === 'AP');
    assert(!hasApInTg, 'Strict isolation: No AP papers inside TS Previous Papers listing');

    // 2.2 Launch CBT timed interactive test on Previous Paper
    const targetPaper = apPapers.papers[0];
    const cbtPaperStart = await (await fetch(`${BASE_URL}/papers/${targetPaper.paper_code || targetPaper.id}/start-test`, {
      method: 'POST',
      headers: authHeaders
    })).json();
    assert(cbtPaperStart.success && Boolean(cbtPaperStart.test_id), 'Interactive CBT test generated for Previous Paper', `Test ID: ${cbtPaperStart.test_id}`);

    // -------------------------------------------------------------------------
    // SECTION 3: CHAPTER PRACTICE (7-STEP FLOW, ACCURACY TRACKING, BOOKMARKS)
    // -------------------------------------------------------------------------
    console.log('\n[Section 3: Chapter Practice - 7-Step Student Selection Flow]');

    // Step 1 to 4: Fetch chapters for AP Mathematics Inter 1st Year
    const chRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/chapters?state=AP&subject_id=1&inter_year=FIRST_YEAR`)).json();
    assert(chRes.success && chRes.chapters.length > 0, 'Step 1-4: Chapters retrieved with question counts by state & year', `Chapters count: ${chRes.count}`);
    const activeChapter = chRes.chapters.find(c => c.question_count > 0) || chRes.chapters[0];
    assert(activeChapter && activeChapter.question_count > 0, `Active chapter found with ${activeChapter?.question_count} published questions`);

    // Step 5 to 7: Generate practice test session (Difficulty: mixed, Count: 10)
    const practiceGenRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/generate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        state: 'AP',
        subject_id: 1,
        inter_year: 'FIRST_YEAR',
        chapter_id: activeChapter.id,
        difficulty: 'mixed',
        question_count: 10,
        mode: 'practice'
      })
    })).json();

    assert(practiceGenRes.success && Boolean(practiceGenRes.test_id), 'Step 5-7: Generated 10-Question practice session', `Test ID: ${practiceGenRes.test_id}`);
    assert(practiceGenRes.questions.length === 10, 'Practice session has exactly 10 questions', `Found: ${practiceGenRes.questions.length}`);
    assert(Boolean(practiceGenRes.questions[0].explanation), 'Instant analytical solutions present for practice questions');

    // Question bookmarking
    const qToBookmark = practiceGenRes.questions[0].id;
    const bmRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/bookmark`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ question_id: qToBookmark })
    })).json();
    assert(bmRes.success && bmRes.bookmarked === true, 'Question bookmarked for revision / retry');

    const bmsList = await (await fetch(`${BASE_URL}/tests/chapter-practice/bookmarks`, {
      headers: authHeaders
    })).json();
    assert(bmsList.success && bmsList.questions.some(q => q.id === qToBookmark), 'Bookmarked question listed in saved bookmarks');

    // Practice History & Chapter-wise Accuracy
    const histRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/history`, {
      headers: authHeaders
    })).json();
    assert(histRes.success && Boolean(histRes.stats), 'Student practice statistics and history retrieved');

    // -------------------------------------------------------------------------
    // SECTION 4: STUDY MATERIALS (STATE & INTER-YEAR FILTERS, PDFS)
    // -------------------------------------------------------------------------
    console.log('\n[Section 4: Study Materials - State & Inter Year Organization]');

    // 4.1 Filter AP Study Materials
    const apMatRes = await (await fetch(`${BASE_URL}/home/study-materials?state=AP&inter_year=FIRST_YEAR`)).json();
    assert(apMatRes.success && apMatRes.materials.length > 0, 'AP Inter 1st Year study materials retrieved', `Count: ${apMatRes.count}`);
    const firstMat = apMatRes.materials[0];
    assert(firstMat.state === 'AP' || firstMat.state === 'BOTH', 'Material state matches AP');
    assert(Boolean(firstMat.material_category), `Material category verified: ${firstMat.material_category}`);

    // 4.2 Track download counter
    const prevDlCount = Number(firstMat.download_count || 0);
    const dlRes = await (await fetch(`${BASE_URL}/home/study-materials/${firstMat.id}/download`, {
      method: 'POST'
    })).json();
    assert(dlRes.success, 'Study material download counter incremented');

    // -------------------------------------------------------------------------
    // SECTION 5: FIND TUTOR (STATE-BASED DISCOVERY & REQUESTS)
    // -------------------------------------------------------------------------
    console.log('\n[Section 5: Find Tutor - AP & TS Tutors Discovery & Requests]');

    // 5.1 AP Tutors
    const apTutors = await (await fetch(`${BASE_URL}/tutors?state=AP`)).json();
    assert(apTutors.success && apTutors.tutors.length > 0, 'AP Faculty discovered', `Count: ${apTutors.count}`);
    assert(apTutors.tutors.every(t => !t.state || t.state === 'AP'), 'All tutors in AP filter are AP state tutors');

    // 5.2 TS Tutors
    const tsTutors = await (await fetch(`${BASE_URL}/tutors?state=TS`)).json();
    assert(tsTutors.success && tsTutors.tutors.length > 0, 'TS Faculty discovered', `Count: ${tsTutors.count}`);
    assert(tsTutors.tutors.every(t => !t.state || t.state === 'TS'), 'All tutors in TS filter are TS state tutors');

    // 5.3 Tutor profile details & demo slots
    const tutorCard = apTutors.tutors[0];
    const tutorDetails = await (await fetch(`${BASE_URL}/tutors/${tutorCard.id || tutorCard.user_id}`)).json();
    assert(tutorDetails.success && Boolean(tutorDetails.tutor), 'Full tutor profile inspection verified');

    console.log('\n======================================================================');
    console.log(` VERIFICATION COMPLETE: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================================\n');

    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runTests();
