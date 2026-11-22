// Safe, Non-Destructive PYQ & Question Bank Importer for CetBuddy
// Full dual-mode support: Live MySQL 8.0.46 and Zero-Config Embedded Engine.
// Complies with zero-data-loss and idempotent duplicate-prevention rules.

const path = require('path');
const fs = require('fs');
const db = require('./db');

async function importPYQ() {
  console.log('====================================================');
  console.log(' CetBuddy PYQ & Question Bank Safe Importer');
  console.log('====================================================\n');

  await db.initDatabase();

  const rootDir = path.resolve(__dirname, '../../..');
  const manifestPath = path.join(rootDir, 'papers_index.json');
  const chaptersPath = path.join(rootDir, 'chapters_index.json');
  const mathPath = path.join(rootDir, 'MATHEMATICS.json');
  const phyPath = path.join(rootDir, 'PHYSICS.json');
  const chemPath = path.join(rootDir, 'CHEMISTRY.json');

  if (!fs.existsSync(manifestPath)) {
    console.error(`[Error] papers_index.json not found at ${manifestPath}`);
    process.exit(1);
  }

  const papers = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const chaptersData = JSON.parse(fs.readFileSync(chaptersPath, 'utf8'));
  const mathQuestions = JSON.parse(fs.readFileSync(mathPath, 'utf8'));
  const phyQuestions = JSON.parse(fs.readFileSync(phyPath, 'utf8'));
  const chemQuestions = JSON.parse(fs.readFileSync(chemPath, 'utf8'));

  console.log(`Loaded ${papers.length} verified PYQ papers from manifest.`);
  console.log(`Loaded ${mathQuestions.length + phyQuestions.length + chemQuestions.length} total questions.`);

  const isFallback = db.isUsingFallback();
  const embedded = isFallback ? db.getEmbeddedDb() : null;

  if (isFallback) {
    embedded.subjects = embedded.subjects || [];
    embedded.chapters = embedded.chapters || [];
    embedded.study_materials = embedded.study_materials || [];
    embedded.questions = embedded.questions || [];
  }

  // 1. Ensure Standard Subjects Exist Safely
  console.log('\n[1/4] Verifying Subjects...');
  const subjectMap = {}; // name -> id
  const targetSubjects = [
    { name: 'Mathematics', order: 1 },
    { name: 'Physics', order: 2 },
    { name: 'Chemistry', order: 3 }
  ];

  for (const s of targetSubjects) {
    if (isFallback) {
      let existing = embedded.subjects.find(sub => sub.name === s.name);
      if (!existing) {
        existing = { id: embedded.subjects.length + 1, state_exam: 'BOTH', name: s.name, sort_order: s.order };
        embedded.subjects.push(existing);
        console.log(`  + Inserted subject (Embedded): "${s.name}" (ID: ${existing.id})`);
      } else {
        console.log(`  ✓ Subject exists (Embedded): "${s.name}" (ID: ${existing.id})`);
      }
      subjectMap[s.name] = existing.id;
    } else {
      const existing = await db.query('SELECT id, name FROM subjects WHERE name = ?', [s.name]);
      if (existing && existing.length > 0) {
        subjectMap[s.name] = existing[0].id;
        console.log(`  ✓ Subject exists: "${s.name}" (ID: ${existing[0].id})`);
      } else {
        const res = await db.query(
          'INSERT INTO subjects (state_exam, name, sort_order) VALUES (?, ?, ?)',
          ['BOTH', s.name, s.order]
        );
        subjectMap[s.name] = res.insertId;
        console.log(`  + Inserted subject: "${s.name}" (ID: ${res.insertId})`);
      }
    }
  }

  // 2. Ensure Standard Chapters Exist Safely
  console.log('\n[2/4] Verifying Chapters...');
  const chapterMap = {}; // "Subject:ChapterName" -> id
  let chaptersAdded = 0;

  for (const [subjName, chList] of Object.entries(chaptersData)) {
    const normSubjName = subjName === 'MATHEMATICS' ? 'Mathematics' : (subjName === 'PHYSICS' ? 'Physics' : 'Chemistry');
    const subjId = subjectMap[normSubjName];

    for (let i = 0; i < chList.length; i++) {
      const ch = chList[i];
      const chName = ch.chapter;
      const key = `${normSubjName}:${chName}`;

      if (isFallback) {
        let existing = embedded.chapters.find(c => c.subject_id === subjId && c.name === chName);
        if (!existing) {
          existing = { id: embedded.chapters.length + 1, subject_id: subjId, name: chName, sort_order: i + 1 };
          embedded.chapters.push(existing);
          chaptersAdded++;
        }
        chapterMap[key] = existing.id;
      } else {
        const existing = await db.query(
          'SELECT id FROM chapters WHERE subject_id = ? AND name = ?',
          [subjId, chName]
        );
        if (existing && existing.length > 0) {
          chapterMap[key] = existing[0].id;
        } else {
          const res = await db.query(
            'INSERT INTO chapters (subject_id, name, sort_order) VALUES (?, ?, ?)',
            [subjId, chName, i + 1]
          );
          chapterMap[key] = res.insertId;
          chaptersAdded++;
        }
      }
    }
  }
  console.log(`  ✓ Verified chapters across all 3 subjects. (Added: ${chaptersAdded}, Total Mapped: ${Object.keys(chapterMap).length})`);

  // 3. Import Official PYQ Papers into study_materials with Duplicate Prevention
  console.log('\n[3/4] Importing Previous Year Papers into study_materials...');
  let papersAdded = 0;
  let papersSkipped = 0;

  for (const p of papers) {
    const title = `${p.examination} ${p.year} Engineering (${p.exam_date} ${p.shift})`;
    const stateExam = p.state === 'AP' ? 'AP_EAPCET' : 'TS_EAPCET';
    const fileUrl = p.watermarked_rel_path;
    const desc = `Official ${p.examination} Master Question Paper with Preliminary & Final Answer Key. ${p.page_count} Pages, Medium: ${p.medium}.`;

    if (isFallback) {
      const existing = embedded.study_materials.find(m => m.title === title);
      if (existing) {
        papersSkipped++;
      } else {
        embedded.study_materials.push({
          id: embedded.study_materials.length + 1,
          subject_id: null,
          chapter_id: null,
          title,
          description: desc,
          material_type: 'pdf',
          file_url: fileUrl,
          state_exam: stateExam,
          is_published: 1,
          created_at: new Date().toISOString()
        });
        papersAdded++;
      }
    } else {
      const existing = await db.query('SELECT id FROM study_materials WHERE title = ?', [title]);
      if (existing && existing.length > 0) {
        papersSkipped++;
      } else {
        await db.query(
          `INSERT INTO study_materials 
           (subject_id, chapter_id, title, description, material_type, file_url, state_exam, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [null, null, title, desc, 'pdf', fileUrl, stateExam, 1]
        );
        papersAdded++;
      }
    }
  }
  console.log(`  ✓ Study Materials Import Complete: ${papersAdded} added, ${papersSkipped} preserved existing.`);

  // 4. Import Question Bank into questions table
  console.log('\n[4/4] Importing Question Bank Questions...');
  let questionsAdded = 0;
  let questionsSkipped = 0;

  const allQuestions = [...mathQuestions, ...phyQuestions, ...chemQuestions];
  console.log(`  Processing ${allQuestions.length} questions...`);

  if (isFallback) {
    const existingQMap = new Set(embedded.questions.map(q => `${q.subject_id}:${q.source_year}:${q.question_text}`));
    for (const q of allQuestions) {
      const normSubj = q.subject === 'MATHEMATICS' ? 'Mathematics' : (q.subject === 'PHYSICS' ? 'Physics' : 'Chemistry');
      const subjId = subjectMap[normSubj];
      const chKey = `${normSubj}:${q.chapter}`;
      const chId = chapterMap[chKey] || null;
      const stateExam = q.state === 'AP' ? 'AP_EAPCET' : 'TS_EAPCET';
      const optLetter = q.correct_option === 1 ? 'A' : (q.correct_option === 2 ? 'B' : (q.correct_option === 3 ? 'C' : 'D'));
      const qKey = `${subjId}:${q.year}:${q.question_text}`;

      if (existingQMap.has(qKey)) {
        questionsSkipped++;
      } else {
        embedded.questions.push({
          id: embedded.questions.length + 1,
          subject_id: subjId,
          chapter_id: chId,
          state_exam: stateExam,
          question_text: q.question_text,
          option_a: q.options[0].text,
          option_b: q.options[1].text,
          option_c: q.options[2].text,
          option_d: q.options[3].text,
          correct_option: optLetter,
          explanation: q.explanation,
          difficulty: 'medium',
          source_year: q.year,
          is_published: 1,
          created_at: new Date().toISOString()
        });
        existingQMap.add(qKey);
        questionsAdded++;
      }
    }
    db.saveEmbeddedDb();
  } else {
    // MySQL live batch execution
    const CHUNK_SIZE = 100;
    for (let i = 0; i < allQuestions.length; i += CHUNK_SIZE) {
      const chunk = allQuestions.slice(i, i + CHUNK_SIZE);
      for (const q of chunk) {
        const normSubj = q.subject === 'MATHEMATICS' ? 'Mathematics' : (q.subject === 'PHYSICS' ? 'Physics' : 'Chemistry');
        const subjId = subjectMap[normSubj];
        const chKey = `${normSubj}:${q.chapter}`;
        const chId = chapterMap[chKey] || null;
        const stateExam = q.state === 'AP' ? 'AP_EAPCET' : 'TS_EAPCET';
        const optLetter = q.correct_option === 1 ? 'A' : (q.correct_option === 2 ? 'B' : (q.correct_option === 3 ? 'C' : 'D'));

        const existing = await db.query(
          'SELECT id FROM questions WHERE subject_id = ? AND source_year = ? AND question_text = ?',
          [subjId, q.year, q.question_text]
        );

        if (existing && existing.length > 0) {
          questionsSkipped++;
        } else {
          await db.query(
            `INSERT INTO questions 
             (subject_id, chapter_id, state_exam, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, source_year, is_published)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [subjId, chId, stateExam, q.question_text, q.options[0].text, q.options[1].text, q.options[2].text, q.options[3].text, optLetter, q.explanation, 'medium', q.year, 1]
          );
          questionsAdded++;
        }
      }
    }
  }

  console.log('\n====================================================');
  console.log(' Importer Finished Successfully!');
  console.log(` - Execution Mode:          ${isFallback ? 'Embedded Engine' : 'Live MySQL 8.0.46'}`);
  console.log(` - Subjects Verified:        ${Object.keys(subjectMap).length}`);
  console.log(` - Chapters Mapped:          ${Object.keys(chapterMap).length}`);
  console.log(` - PYQ Papers Added:         ${papersAdded}`);
  console.log(` - PYQ Papers Preserved:     ${papersSkipped}`);
  console.log(` - Questions Added:          ${questionsAdded}`);
  console.log(` - Questions Preserved:      ${questionsSkipped}`);
  console.log(' - Existing DB Tables:       Preserved 100% Intact');
  console.log('====================================================\n');

  process.exit(0);
}

importPYQ().catch(err => {
  console.error('[Fatal Importer Error]:', err);
  process.exit(1);
});
