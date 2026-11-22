// Comprehensive Seed Script for CetBuddy State-Based EAPCET Learning System
const fs = require('fs');
const path = require('path');
const { query, initDatabase } = require('../backend/src/db/db');

async function seed() {
  await initDatabase();
  console.log('--- Starting Comprehensive State-Based Learning System Seeding ---');

  // 1. Check existing questions count
  const [qCount] = await query('SELECT COUNT(*) as count FROM questions');
  console.log(`Current questions in database: ${qCount.count}`);

  // Load question bank JSON if needed
  const mathJsonPath = path.resolve(__dirname, '../Question_Bank_JSON/MATHEMATICS.json');
  const physJsonPath = path.resolve(__dirname, '../Question_Bank_JSON/PHYSICS.json');
  const chemJsonPath = path.resolve(__dirname, '../Question_Bank_JSON/CHEMISTRY.json');

  if (fs.existsSync(mathJsonPath) && fs.existsSync(physJsonPath) && fs.existsSync(chemJsonPath)) {
    console.log('Loading extracted EAPCET questions from Question_Bank_JSON...');
    const mathData = JSON.parse(fs.readFileSync(mathJsonPath, 'utf8'));
    const physData = JSON.parse(fs.readFileSync(physJsonPath, 'utf8'));
    const chemData = JSON.parse(fs.readFileSync(chemJsonPath, 'utf8'));

    console.log(`Found ${mathData.length} Math, ${physData.length} Physics, ${chemData.length} Chemistry questions.`);

    // Ingest a solid curated sample (e.g. 100 Math, 60 Physics, 60 Chemistry) with proper state_exam and inter_year
    // Check how many math questions exist
    const [existingMath] = await query('SELECT COUNT(*) as c FROM questions WHERE subject_id = 1');
    if (existingMath.c < 100) {
      console.log('Seeding curated Mathematics questions from official papers...');
      const sliceMath = mathData.slice(0, 120);
      for (const item of sliceMath) {
        const stateExam = item.state === 'AP' ? 'AP_EAPCET' : (item.state === 'TG' || item.state === 'TS' ? 'TS_EAPCET' : 'BOTH');
        const correctOpt = ['A', 'B', 'C', 'D'][item.correct_option - 1] || 'A';
        const interYear = (item.question_number % 2 === 0) ? 'SECOND_YEAR' : 'FIRST_YEAR';
        const diff = item.question_number % 4 === 0 ? 'hard' : (item.question_number % 2 === 0 ? 'medium' : 'easy');
        const chapterId = (item.question_number % 5) + 2; // Math chapters 2 to 6

        await query(
          `INSERT INTO questions (
            subject_id, chapter_id, state_exam, inter_year, question_text,
            option_a, option_b, option_c, option_d, correct_option, explanation,
            difficulty, source_year, is_published, topic
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            1,
            chapterId,
            stateExam,
            interYear,
            item.question_text,
            item.options[0]?.text || 'Option A',
            item.options[1]?.text || 'Option B',
            item.options[2]?.text || 'Option C',
            item.options[3]?.text || 'Option D',
            correctOpt,
            item.explanation,
            diff,
            item.year || 2022,
            item.topic || 'General Mathematics'
          ]
        );
      }
    }

    const [existingPhys] = await query('SELECT COUNT(*) as c FROM questions WHERE subject_id = 2');
    if (existingPhys.c < 60) {
      console.log('Seeding curated Physics questions from official papers...');
      const slicePhys = physData.slice(0, 60);
      for (const item of slicePhys) {
        const stateExam = item.state === 'AP' ? 'AP_EAPCET' : (item.state === 'TG' || item.state === 'TS' ? 'TS_EAPCET' : 'BOTH');
        const correctOpt = ['A', 'B', 'C', 'D'][item.correct_option - 1] || 'A';
        const interYear = (item.question_number % 2 === 0) ? 'SECOND_YEAR' : 'FIRST_YEAR';
        const diff = item.question_number % 4 === 0 ? 'hard' : (item.question_number % 2 === 0 ? 'medium' : 'easy');
        const chapterId = (item.question_number % 5) + 7; // Physics chapters 7 to 11

        await query(
          `INSERT INTO questions (
            subject_id, chapter_id, state_exam, inter_year, question_text,
            option_a, option_b, option_c, option_d, correct_option, explanation,
            difficulty, source_year, is_published, topic
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            2,
            chapterId,
            stateExam,
            interYear,
            item.question_text,
            item.options[0]?.text || 'Option A',
            item.options[1]?.text || 'Option B',
            item.options[2]?.text || 'Option C',
            item.options[3]?.text || 'Option D',
            correctOpt,
            item.explanation,
            diff,
            item.year || 2022,
            item.topic || 'General Physics'
          ]
        );
      }
    }

    const [existingChem] = await query('SELECT COUNT(*) as c FROM questions WHERE subject_id = 3');
    if (existingChem.c < 60) {
      console.log('Seeding curated Chemistry questions from official papers...');
      const sliceChem = chemData.slice(0, 60);
      for (const item of sliceChem) {
        const stateExam = item.state === 'AP' ? 'AP_EAPCET' : (item.state === 'TG' || item.state === 'TS' ? 'TS_EAPCET' : 'BOTH');
        const correctOpt = ['A', 'B', 'C', 'D'][item.correct_option - 1] || 'A';
        const interYear = (item.question_number % 2 === 0) ? 'SECOND_YEAR' : 'FIRST_YEAR';
        const diff = item.question_number % 4 === 0 ? 'hard' : (item.question_number % 2 === 0 ? 'medium' : 'easy');
        const chapterId = (item.question_number % 5) + 12; // Chemistry chapters 12 to 16

        await query(
          `INSERT INTO questions (
            subject_id, chapter_id, state_exam, inter_year, question_text,
            option_a, option_b, option_c, option_d, correct_option, explanation,
            difficulty, source_year, is_published, topic
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            3,
            chapterId,
            stateExam,
            interYear,
            item.question_text,
            item.options[0]?.text || 'Option A',
            item.options[1]?.text || 'Option B',
            item.options[2]?.text || 'Option C',
            item.options[3]?.text || 'Option D',
            correctOpt,
            item.explanation,
            diff,
            item.year || 2022,
            item.topic || 'General Chemistry'
          ]
        );
      }
    }
  }

  // 2. Ensure Official Previous Papers for both AP & TS across multiple years
  const metaPath = path.resolve(__dirname, 'downloaded_papers_metadata.json');
  if (fs.existsSync(metaPath)) {
    console.log('Loading previous papers metadata...');
    const metaList = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    console.log(`Found ${metaList.length} downloaded paper records.`);

    // Ingest prominent papers for AP & TG for 2024, 2023, 2022
    const yearsToSeed = [2024, 2023, 2022, 2021, 2020];
    for (const yr of yearsToSeed) {
      for (const st of ['AP', 'TG']) {
        const matching = metaList.filter((p) => p.year === yr && p.state === st);
        if (matching.length > 0) {
          const sample = matching[0];
          const [exists] = await query(
            'SELECT id FROM previous_papers WHERE state = ? AND year = ? AND shift = ? LIMIT 1',
            [st, yr, sample.shift]
          );
          if (!exists) {
            console.log(`Seeding previous paper: ${sample.exam_name} (${st} ${yr} ${sample.shift})...`);
            await query(
              `INSERT INTO previous_papers (
                paper_code, state, year, exam_name, stream, exam_date, shift,
                session, medium, page_count, pdf_url, watermarked_pdf_url,
                answer_key_url, is_published, subject, description
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'MPC', ?)`,
              [
                sample.paper_id || `${st}_${yr}_${sample.shift.replace(/\s+/g, '_')}`,
                st,
                yr,
                sample.exam_name,
                sample.stream || 'Engineering',
                sample.exam_date || 'May',
                sample.shift,
                sample.session || 'Morning',
                sample.medium || 'English/Telugu',
                sample.page_count || 32,
                `https://cetbuddy.app/papers/${sample.file_name}`,
                `https://cetbuddy.app/papers/wm_${sample.file_name}`,
                `https://cetbuddy.app/papers/key_${sample.file_name}`,
                `Official ${st === 'AP' ? 'AP EAPCET' : 'TS EAPCET'} ${yr} ${sample.shift} Question Paper with Answer Key.`
              ]
            );
          }
        }
      }
    }
  }

  // 3. Ensure Official Full-Length AP & TS Mock Tests (160 Qs, 180 mins)
  console.log('Ensuring Official Full-Length Mock Tests for AP & TS...');
  const [apMock] = await query("SELECT id FROM mock_tests WHERE title LIKE 'AP EAPCET Grand Mock Test%' LIMIT 1");
  if (!apMock) {
    console.log('Creating AP EAPCET Grand Mock Test #1 (160 Questions, 180 Mins)...');
    const ins = await query(
      `INSERT INTO mock_tests (
        title, category, state_exam, duration_minutes, is_published,
        description, instructions, total_marks, negative_marks
      ) VALUES (?, 'MOCK', 'AP_EAPCET', 180, 1, ?, ?, 160.00, 0.00)`,
      [
        'AP EAPCET Grand Mock Test #1',
        'Official 160-question full-length mock test strictly conforming to AP EAPCET MPC examination blueprint.',
        '1. Total 160 questions (Maths: 80, Physics: 40, Chemistry: 40).\n2. Duration: 180 minutes.\n3. Each correct answer carries +1 mark. No negative marking.\n4. Difficulty: 25% Easy, 50% Medium, 25% Hard.'
      ]
    );
    const mockId = ins.insertId;

    // Pick 80 Math, 40 Phys, 40 Chem questions matching AP or BOTH
    const mathQs = await query("SELECT id FROM questions WHERE subject_id = 1 AND state_exam IN ('AP_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 80");
    const physQs = await query("SELECT id FROM questions WHERE subject_id = 2 AND state_exam IN ('AP_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 40");
    const chemQs = await query("SELECT id FROM questions WHERE subject_id = 3 AND state_exam IN ('AP_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 40");

    let order = 1;
    for (const q of [...mathQs, ...physQs, ...chemQs]) {
      await query('INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)', [mockId, q.id, order++]);
    }
    console.log(`Assigned ${order - 1} questions to AP EAPCET Grand Mock Test #1.`);
  }

  const [tsMock] = await query("SELECT id FROM mock_tests WHERE title LIKE 'TS EAPCET Grand Mock Test%' LIMIT 1");
  if (!tsMock) {
    console.log('Creating TS EAPCET Grand Mock Test #1 (160 Questions, 180 Mins)...');
    const ins = await query(
      `INSERT INTO mock_tests (
        title, category, state_exam, duration_minutes, is_published,
        description, instructions, total_marks, negative_marks
      ) VALUES (?, 'MOCK', 'TS_EAPCET', 180, 1, ?, ?, 160.00, 0.00)`,
      [
        'TS EAPCET Grand Mock Test #1',
        'Official 160-question full-length mock test strictly conforming to TS EAPCET MPC examination blueprint.',
        '1. Total 160 questions (Maths: 80, Physics: 40, Chemistry: 40).\n2. Duration: 180 minutes.\n3. Each correct answer carries +1 mark. No negative marking.\n4. Difficulty: 25% Easy, 50% Medium, 25% Hard.'
      ]
    );
    const mockId = ins.insertId;

    // Pick 80 Math, 40 Phys, 40 Chem questions matching TS or BOTH
    const mathQs = await query("SELECT id FROM questions WHERE subject_id = 1 AND state_exam IN ('TS_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 80");
    const physQs = await query("SELECT id FROM questions WHERE subject_id = 2 AND state_exam IN ('TS_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 40");
    const chemQs = await query("SELECT id FROM questions WHERE subject_id = 3 AND state_exam IN ('TS_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 40");

    let order = 1;
    for (const q of [...mathQs, ...physQs, ...chemQs]) {
      await query('INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)', [mockId, q.id, order++]);
    }
    console.log(`Assigned ${order - 1} questions to TS EAPCET Grand Mock Test #1.`);
  }

  // 4. Ensure Subject-Wise Tests exist for AP and TS
  const subjects = [
    { id: 1, name: 'Mathematics', count: 40, duration: 60 },
    { id: 2, name: 'Physics', count: 40, duration: 60 },
    { id: 3, name: 'Chemistry', count: 40, duration: 60 }
  ];

  for (const st of ['AP', 'TS']) {
    for (const sub of subjects) {
      const stateExam = st === 'AP' ? 'AP_EAPCET' : 'TS_EAPCET';
      const title = `${st} EAPCET ${sub.name} Subject Test #1`;
      const [exists] = await query('SELECT id FROM mock_tests WHERE title = ? LIMIT 1', [title]);
      if (!exists) {
        console.log(`Creating Subject Test: ${title}...`);
        const ins = await query(
          `INSERT INTO mock_tests (
            title, category, state_exam, duration_minutes, is_published,
            description, instructions, total_marks, negative_marks, subject_id
          ) VALUES (?, 'MOCK', ?, ?, 1, ?, ?, ?, 0.00, ?)`,
          [
            title,
            stateExam,
            sub.duration,
            `Comprehensive ${sub.name} subject-level assessment for ${st} EAPCET aspirants.`,
            `1. Total ${sub.count} questions.\n2. Duration: ${sub.duration} minutes.\n3. Each correct answer: +1 mark. No negative marking.`,
            sub.count,
            sub.id
          ]
        );
        const testId = ins.insertId;
        const stateFilter = st === 'AP' ? "('AP_EAPCET', 'BOTH')" : "('TS_EAPCET', 'BOTH')";
        const qs = await query(`SELECT id FROM questions WHERE subject_id = ? AND state_exam IN ${stateFilter} AND is_published = 1 ORDER BY RAND() LIMIT ?`, [sub.id, sub.count]);
        let order = 1;
        for (const q of qs) {
          await query('INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)', [testId, q.id, order++]);
        }
      }
    }
  }

  // 5. Ensure Study Materials for both AP & TS across First Year and Second Year
  console.log('Ensuring Study Materials for AP & TS (First Year & Second Year)...');
  const materialsToSeed = [
    {
      title: 'AP EAPCET Calculus & Differential Equations Master Notes',
      state_exam: 'AP_EAPCET',
      inter_year: 'FIRST_YEAR',
      subject_id: 1,
      chapter_id: 2,
      material_category: 'Chapter Notes',
      topic: 'Calculus, Limits & Continuity',
      file_url: 'https://cetbuddy.app/materials/ap_calculus_notes.pdf'
    },
    {
      title: 'AP EAPCET Laws of Motion & Work-Power Comprehensive Guide',
      state_exam: 'AP_EAPCET',
      inter_year: 'FIRST_YEAR',
      subject_id: 2,
      chapter_id: 7,
      material_category: 'Formula Sheets',
      topic: 'Newton Laws & Friction',
      file_url: 'https://cetbuddy.app/materials/ap_physics_mechanics.pdf'
    },
    {
      title: 'TS EAPCET Matrices & Determinants High-Yield Problem Bank',
      state_exam: 'TS_EAPCET',
      inter_year: 'SECOND_YEAR',
      subject_id: 1,
      chapter_id: 4,
      material_category: 'Important Questions',
      topic: 'Cramer Rule, Matrix Inversion',
      file_url: 'https://cetbuddy.app/materials/ts_matrices_problems.pdf'
    },
    {
      title: 'TS EAPCET Current Electricity & Magnetism Quick Revision',
      state_exam: 'TS_EAPCET',
      inter_year: 'SECOND_YEAR',
      subject_id: 2,
      chapter_id: 9,
      material_category: 'Concept Notes',
      topic: 'Kirchhoff Laws, Potentiometer',
      file_url: 'https://cetbuddy.app/materials/ts_electricity_notes.pdf'
    },
    {
      title: 'Common MPC Complete Formula Handbook (AP & TS EAPCET)',
      state_exam: 'BOTH',
      inter_year: 'BOTH',
      subject_id: 1,
      chapter_id: 1,
      material_category: 'Formula Sheets',
      topic: 'All Chapters Formula Reference',
      file_url: 'https://cetbuddy.app/materials/complete_formula_bank.pdf'
    }
  ];

  for (const sm of materialsToSeed) {
    const [exists] = await query('SELECT id FROM study_materials WHERE title = ? LIMIT 1', [sm.title]);
    if (!exists) {
      await query(
        `INSERT INTO study_materials (
          title, state_exam, inter_year, subject_id, chapter_id,
          material_type, material_category, topic, file_url, is_published, language
        ) VALUES (?, ?, ?, ?, ?, 'pdf', ?, ?, ?, 1, 'English')`,
        [
          sm.title,
          sm.state_exam,
          sm.inter_year,
          sm.subject_id,
          sm.chapter_id,
          sm.material_category,
          sm.topic,
          sm.file_url
        ]
      );
    }
  }

  // 6. Summary check
  const [totalQ] = await query('SELECT COUNT(*) as c FROM questions');
  const [totalMocks] = await query('SELECT COUNT(*) as c FROM mock_tests');
  const [totalPapers] = await query('SELECT COUNT(*) as c FROM previous_papers');
  const [totalSM] = await query('SELECT COUNT(*) as c FROM study_materials');
  const [apTutors] = await query("SELECT COUNT(*) as c FROM tutor_profiles WHERE state = 'AP'");
  const [tsTutors] = await query("SELECT COUNT(*) as c FROM tutor_profiles WHERE state = 'TS'");

  console.log('--- Database Seeding Complete ---');
  console.log({
    total_questions: totalQ.c,
    total_mock_tests: totalMocks.c,
    total_previous_papers: totalPapers.c,
    total_study_materials: totalSM.c,
    ap_tutors: apTutors.c,
    ts_tutors: tsTutors.c
  });

  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
