const fs = require('fs');
const path = require('path');
const { query, initDatabase } = require('../backend/src/db/db');

async function seedTS() {
  await initDatabase();
  console.log('Seeding TS EAPCET questions from official TG papers...');

  const mathData = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../Question_Bank_JSON/MATHEMATICS.json'), 'utf8'));
  const physData = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../Question_Bank_JSON/PHYSICS.json'), 'utf8'));
  const chemData = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../Question_Bank_JSON/CHEMISTRY.json'), 'utf8'));

  const tsMath = mathData.filter(x => x.state === 'TG' || x.state === 'TS').slice(0, 100);
  const tsPhys = physData.filter(x => x.state === 'TG' || x.state === 'TS').slice(0, 50);
  const tsChem = chemData.filter(x => x.state === 'TG' || x.state === 'TS').slice(0, 50);

  for (const item of tsMath) {
    const correctOpt = ['A', 'B', 'C', 'D'][item.correct_option - 1] || 'A';
    const interYear = (item.question_number % 2 === 0) ? 'SECOND_YEAR' : 'FIRST_YEAR';
    const diff = item.question_number % 4 === 0 ? 'hard' : (item.question_number % 2 === 0 ? 'medium' : 'easy');
    const chapterId = (item.question_number % 5) + 2;

    await query(
      `INSERT INTO questions (
        subject_id, chapter_id, state_exam, inter_year, question_text,
        option_a, option_b, option_c, option_d, correct_option, explanation,
        difficulty, source_year, is_published, topic
      ) VALUES (?, ?, 'TS_EAPCET', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        1, chapterId, interYear, item.question_text,
        item.options[0]?.text || 'Option A', item.options[1]?.text || 'Option B',
        item.options[2]?.text || 'Option C', item.options[3]?.text || 'Option D',
        correctOpt, item.explanation, diff, item.year || 2022, item.topic || 'General Mathematics'
      ]
    );
  }

  for (const item of tsPhys) {
    const correctOpt = ['A', 'B', 'C', 'D'][item.correct_option - 1] || 'A';
    const interYear = (item.question_number % 2 === 0) ? 'SECOND_YEAR' : 'FIRST_YEAR';
    const diff = item.question_number % 4 === 0 ? 'hard' : (item.question_number % 2 === 0 ? 'medium' : 'easy');
    const chapterId = (item.question_number % 5) + 7;

    await query(
      `INSERT INTO questions (
        subject_id, chapter_id, state_exam, inter_year, question_text,
        option_a, option_b, option_c, option_d, correct_option, explanation,
        difficulty, source_year, is_published, topic
      ) VALUES (?, ?, 'TS_EAPCET', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        2, chapterId, interYear, item.question_text,
        item.options[0]?.text || 'Option A', item.options[1]?.text || 'Option B',
        item.options[2]?.text || 'Option C', item.options[3]?.text || 'Option D',
        correctOpt, item.explanation, diff, item.year || 2022, item.topic || 'General Physics'
      ]
    );
  }

  for (const item of tsChem) {
    const correctOpt = ['A', 'B', 'C', 'D'][item.correct_option - 1] || 'A';
    const interYear = (item.question_number % 2 === 0) ? 'SECOND_YEAR' : 'FIRST_YEAR';
    const diff = item.question_number % 4 === 0 ? 'hard' : (item.question_number % 2 === 0 ? 'medium' : 'easy');
    const chapterId = (item.question_number % 5) + 12;

    await query(
      `INSERT INTO questions (
        subject_id, chapter_id, state_exam, inter_year, question_text,
        option_a, option_b, option_c, option_d, correct_option, explanation,
        difficulty, source_year, is_published, topic
      ) VALUES (?, ?, 'TS_EAPCET', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        3, chapterId, interYear, item.question_text,
        item.options[0]?.text || 'Option A', item.options[1]?.text || 'Option B',
        item.options[2]?.text || 'Option C', item.options[3]?.text || 'Option D',
        correctOpt, item.explanation, diff, item.year || 2022, item.topic || 'General Chemistry'
      ]
    );
  }

  // Update TS EAPCET Grand Mock Test #1 to have full 160 questions
  const [tsMock] = await query("SELECT id FROM mock_tests WHERE title = 'TS EAPCET Grand Mock Test #1' LIMIT 1");
  if (tsMock) {
    await query('DELETE FROM mock_test_questions WHERE mock_test_id = ?', [tsMock.id]);
    const mathQs = await query("SELECT id FROM questions WHERE subject_id = 1 AND state_exam IN ('TS_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 80");
    const physQs = await query("SELECT id FROM questions WHERE subject_id = 2 AND state_exam IN ('TS_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 40");
    const chemQs = await query("SELECT id FROM questions WHERE subject_id = 3 AND state_exam IN ('TS_EAPCET', 'BOTH') AND is_published = 1 ORDER BY RAND() LIMIT 40");

    let order = 1;
    for (const q of [...mathQs, ...physQs, ...chemQs]) {
      await query('INSERT INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)', [tsMock.id, q.id, order++]);
    }
    console.log(`Updated TS EAPCET Grand Mock Test #1 with full ${order - 1} questions.`);
  }

  const [cnt] = await query('SELECT COUNT(*) as c FROM questions');
  console.log(`Total questions in database now: ${cnt.c}`);
  process.exit(0);
}

seedTS().catch(e => { console.error(e); process.exit(1); });
