// Comprehensive Verification Suite for AP & TS EAPCET Filters in Five Sections
// Section 1: Mock Tests
// Section 2: Previous Year Tests
// Section 3: Chapter Practice
// Section 4: Study Materials
// Section 5: Find Tutor

const BASE_URL = 'http://127.0.0.1:5000/api';

async function runTests() {
  console.log('======================================================================');
  console.log('🧪 VERIFYING AP & TS EAPCET FILTERS IN FIVE SECTIONS (ACTUAL DB RECORDS)');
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
    // SECTION 1: MOCK TESTS (AP & TS CATEGORIES)
    // -------------------------------------------------------------------------
    console.log('\n[Section 1: Mock Tests - AP & TS Categories]');

    // 1.1 AP Mock Tests
    const apMockRes = await (await fetch(`${BASE_URL}/tests?category=MOCK&state=AP`)).json();
    assert(apMockRes.success && apMockRes.tests.length > 0, 'AP Mock Tests retrieved successfully', `Count: ${apMockRes.count}`);
    const allApTestsValid = apMockRes.tests.every(t => t.state === 'AP' || t.state === 'BOTH');
    assert(allApTestsValid, 'Strict Category: All AP Mock Tests belong to AP or BOTH (no TS tests)');

    // 1.2 TS Mock Tests
    const tsMockRes = await (await fetch(`${BASE_URL}/tests?category=MOCK&state=TS`)).json();
    assert(tsMockRes.success && tsMockRes.tests.length > 0, 'TS Mock Tests retrieved successfully', `Count: ${tsMockRes.count}`);
    const allTsTestsValid = tsMockRes.tests.every(t => t.state === 'TS' || t.state === 'BOTH');
    assert(allTsTestsValid, 'Strict Category: All TS Mock Tests belong to TS or BOTH (no AP tests)');

    // 1.3 Verify AP question selection: AP + BOTH questions only
    const apGrandMock = apMockRes.tests.find(t => t.total_questions >= 100 || t.title.includes('Grand Mock'));
    assert(Boolean(apGrandMock), 'AP Grand Mock test exists in AP catalog');
    if (apGrandMock) {
      const apStartRes = await (await fetch(`${BASE_URL}/tests/${apGrandMock.id}/start`, {
        method: 'POST',
        headers: authHeaders
      })).json();
      assert(apStartRes.success && apStartRes.questions.length > 0, 'AP Grand Mock started with questions');
      const hasTsOnlyInAp = apStartRes.questions.some(q => q.state_exam === 'TS_EAPCET' || q.state_exam === 'TS');
      assert(!hasTsOnlyInAp, 'Database Rule: No TS-only questions in AP Mock Test');
    }

    // 1.4 Verify TS question selection: TS + BOTH questions only
    const tsGrandMock = tsMockRes.tests.find(t => t.total_questions >= 100 || t.title.includes('Grand Mock'));
    assert(Boolean(tsGrandMock), 'TS Grand Mock test exists in TS catalog');
    if (tsGrandMock) {
      const tsStartRes = await (await fetch(`${BASE_URL}/tests/${tsGrandMock.id}/start`, {
        method: 'POST',
        headers: authHeaders
      })).json();
      assert(tsStartRes.success && tsStartRes.questions.length > 0, 'TS Grand Mock started with questions');
      const hasApOnlyInTs = tsStartRes.questions.some(q => q.state_exam === 'AP_EAPCET' || q.state_exam === 'AP');
      assert(!hasApOnlyInTs, 'Database Rule: No AP-only questions in TS Mock Test');
    }

    // -------------------------------------------------------------------------
    // SECTION 2: PREVIOUS YEAR TESTS (SEPARATE AP & TS PAPERS BY YEAR)
    // -------------------------------------------------------------------------
    console.log('\n[Section 2: Previous Year Tests - AP & TS Previous Year Tests]');

    // 2.1 AP EAPCET Previous Year Tests
    const apPapersRes = await (await fetch(`${BASE_URL}/home/previous-papers?state=AP`)).json();
    assert(apPapersRes.success && apPapersRes.papers.length > 0, 'AP EAPCET Previous Year Tests retrieved', `Count: ${apPapersRes.count}`);
    const apStrictlyIsolated = apPapersRes.papers.every(p => p.state === 'AP');
    assert(apStrictlyIsolated, 'Strict Separation: 100% of papers in AP filter are AP papers');

    // Verify organized by examination year
    const apYears = apPapersRes.papers.map(p => p.year);
    const apYearsUnique = Array.from(new Set(apYears));
    assert(apYearsUnique.length > 0, `AP papers organized across years: ${apYearsUnique.join(', ')}`);

    // 2.2 TS EAPCET Previous Year Tests
    const tsPapersRes = await (await fetch(`${BASE_URL}/home/previous-papers?state=TG`)).json();
    assert(tsPapersRes.success && tsPapersRes.papers.length > 0, 'TS EAPCET Previous Year Tests retrieved', `Count: ${tsPapersRes.count}`);
    const tsStrictlyIsolated = tsPapersRes.papers.every(p => p.state === 'TG' || p.state === 'TS');
    assert(tsStrictlyIsolated, 'Strict Separation: 100% of papers in TS filter are TS/TG papers');

    const tsYears = tsPapersRes.papers.map(p => p.year);
    const tsYearsUnique = Array.from(new Set(tsYears));
    assert(tsYearsUnique.length > 0, `TS papers organized across years: ${tsYearsUnique.join(', ')}`);

    // Cross-contamination check
    const apInTs = tsPapersRes.papers.some(p => p.state === 'AP');
    const tsInAp = apPapersRes.papers.some(p => p.state === 'TG' || p.state === 'TS');
    assert(!apInTs && !tsInAp, 'Zero cross-state pollution between AP and TS Previous Papers');

    // -------------------------------------------------------------------------
    // SECTION 3: CHAPTER PRACTICE (7-STEP FLOW WITH STATE-AWARE RETRIEVAL)
    // -------------------------------------------------------------------------
    console.log('\n[Section 3: Chapter Practice - AP & TS Chapter Practice Flow]');

    // 3.1 Fetch chapters for AP Mathematics Inter 1st Year
    const apChRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/chapters?state=AP&subject_id=1&inter_year=FIRST_YEAR`)).json();
    assert(apChRes.success && apChRes.chapters.length > 0, 'AP Mathematics Inter 1st Year chapters retrieved');
    const apActiveCh = apChRes.chapters.find(c => c.question_count > 0) || apChRes.chapters[0];

    // 3.2 Generate AP Chapter Practice session (Difficulty: medium, Count: 10)
    const apPracticeRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/generate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        state: 'AP',
        subject_id: 1,
        inter_year: 'FIRST_YEAR',
        chapter_id: apActiveCh.id,
        difficulty: 'medium',
        question_count: 10
      })
    })).json();
    assert(apPracticeRes.success && apPracticeRes.questions.length === 10, 'AP Chapter Practice generated 10 questions');
    assert(apPracticeRes.state === 'AP', 'Practice session state is AP');

    // 3.3 Fetch chapters for TS Physics Inter 2nd Year
    const tsChRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/chapters?state=TS&subject_id=2&inter_year=SECOND_YEAR`)).json();
    assert(tsChRes.success && tsChRes.chapters.length > 0, 'TS Physics Inter 2nd Year chapters retrieved');
    const tsActiveCh = tsChRes.chapters.find(c => c.question_count > 0) || tsChRes.chapters[0];

    // 3.4 Generate TS Chapter Practice session (Difficulty: mixed, Count: 5)
    const tsPracticeRes = await (await fetch(`${BASE_URL}/tests/chapter-practice/generate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        state: 'TS',
        subject_id: 2,
        inter_year: 'SECOND_YEAR',
        chapter_id: tsActiveCh.id,
        difficulty: 'mixed',
        question_count: 5
      })
    })).json();
    assert(tsPracticeRes.success && tsPracticeRes.questions.length === 5, 'TS Chapter Practice generated 5 questions');
    assert(tsPracticeRes.state === 'TS', 'Practice session state is TS');

    // -------------------------------------------------------------------------
    // SECTION 4: STUDY MATERIALS (AP & TS STUDY MATERIALS ORGANIZED BY TAXONOMY)
    // -------------------------------------------------------------------------
    console.log('\n[Section 4: Study Materials - AP & TS Study Materials]');

    // 4.1 AP Study Materials
    const apMatRes = await (await fetch(`${BASE_URL}/home/study-materials?state=AP`)).json();
    assert(apMatRes.success && apMatRes.materials.length > 0, 'AP Study Materials retrieved', `Count: ${apMatRes.count}`);
    const allApMaterialsValid = apMatRes.materials.every(m => m.state === 'AP' || m.state === 'BOTH');
    assert(allApMaterialsValid, 'Strict Separation: No TS-only materials inside AP Study Materials');

    // Verify organization by Subject, Inter Year, Chapter, Topic & Category
    const apHasSubject = apMatRes.materials.every(m => Boolean(m.subject_name));
    assert(apHasSubject, 'Organization: Subject identified on all materials');
    const apHasInterYear = apMatRes.materials.every(m => Boolean(m.inter_year));
    assert(apHasInterYear, 'Organization: Intermediate Year identified on all materials');
    const apHasCategory = apMatRes.materials.some(m => Boolean(m.material_category));
    assert(apHasCategory, 'Organization: Material Category (notes, formulas, important Qs) present');

    // 4.2 TS Study Materials
    const tsMatRes = await (await fetch(`${BASE_URL}/home/study-materials?state=TS`)).json();
    assert(tsMatRes.success && tsMatRes.materials.length > 0, 'TS Study Materials retrieved', `Count: ${tsMatRes.count}`);
    const allTsMaterialsValid = tsMatRes.materials.every(m => m.state === 'TS' || m.state === 'BOTH');
    assert(allTsMaterialsValid, 'Strict Separation: No AP-only materials inside TS Study Materials');

    // -------------------------------------------------------------------------
    // SECTION 5: FIND TUTOR (ANDHRA PRADESH & TELANGANA STATE FILTERS)
    // -------------------------------------------------------------------------
    console.log('\n[Section 5: Find Tutor - Andhra Pradesh & Telangana State Filters]');

    // 5.1 Andhra Pradesh Tutors (testing both AP code and full state name)
    const apTutorsByCode = await (await fetch(`${BASE_URL}/tutors?state=AP`)).json();
    assert(apTutorsByCode.success && apTutorsByCode.tutors.length > 0, 'Andhra Pradesh Tutors fetched by code AP', `Count: ${apTutorsByCode.count}`);
    const apTutorsByName = await (await fetch(`${BASE_URL}/tutors?state=Andhra%20Pradesh`)).json();
    assert(apTutorsByName.success && apTutorsByName.tutors.length > 0, 'Andhra Pradesh Tutors fetched by full name', `Count: ${apTutorsByName.count}`);
    assert(apTutorsByCode.count === apTutorsByName.count, 'State filter consistency: AP and Andhra Pradesh match identical count');
    assert(apTutorsByName.tutors.every(t => t.state === 'AP' || t.state === 'Andhra Pradesh'), 'All tutors returned belong strictly to Andhra Pradesh');

    // 5.2 Telangana Tutors (testing both TS code and full state name)
    const tsTutorsByCode = await (await fetch(`${BASE_URL}/tutors?state=TS`)).json();
    assert(tsTutorsByCode.success && tsTutorsByCode.tutors.length > 0, 'Telangana Tutors fetched by code TS', `Count: ${tsTutorsByCode.count}`);
    const tsTutorsByName = await (await fetch(`${BASE_URL}/tutors?state=Telangana`)).json();
    assert(tsTutorsByName.success && tsTutorsByName.tutors.length > 0, 'Telangana Tutors fetched by full name', `Count: ${tsTutorsByName.count}`);
    assert(tsTutorsByCode.count === tsTutorsByName.count, 'State filter consistency: TS and Telangana match identical count');
    assert(tsTutorsByName.tutors.every(t => t.state === 'TS' || t.state === 'Telangana'), 'All tutors returned belong strictly to Telangana');

    console.log('\n======================================================================');
    console.log(`🎉 ALL FIVE SECTIONS VERIFIED: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================================\n');

    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runTests();
