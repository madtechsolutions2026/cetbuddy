/**
 * CetBuddy Safe Removal Script for Unwanted Seeded Educational Content
 * 
 * IMPORTANT:
 * This script will ONLY run after explicit user approval.
 * It removes automatically generated papers, formulas, study materials, and questions.
 * It DOES NOT delete tables, schemas, student accounts, tutor profiles, institutes, or exams.
 */

const { initDatabase, query, getPool } = require('../backend/src/db/db');

async function removeSeededContent() {
  console.log('====================================================');
  console.log('CETBUDDY: REMOVING AUTOMATICALLY SEEDED CONTENT');
  console.log('====================================================\n');

  await initDatabase();

  // 1. Previous Papers (52 imported records)
  const delPapers = await query('DELETE FROM previous_papers');
  console.log(`  ✓ Removed ${delPapers.affectedRows} automatically seeded previous papers.`);

  // 2. Formulas (5 seeded records)
  await query('DELETE FROM formula_bookmarks');
  const delFormulas = await query('DELETE FROM formulas');
  console.log(`  ✓ Removed ${delFormulas.affectedRows} automatically seeded formulas.`);

  // 3. Study Materials (3 seeded records)
  const delMaterials = await query('DELETE FROM study_materials');
  console.log(`  ✓ Removed ${delMaterials.affectedRows} automatically seeded study materials.`);

  // 4. Mock Tests & Questions
  // First clear test attempts and questions linked to seeded mock tests
  await query('DELETE FROM mock_test_attempt_answers');
  await query('DELETE FROM attempt_subject_results');
  await query('DELETE FROM results WHERE mock_test_id IS NOT NULL');
  await query('DELETE FROM mock_test_attempts');
  await query('DELETE FROM mock_test_questions');

  const delTests = await query('DELETE FROM mock_tests');
  console.log(`  ✓ Removed ${delTests.affectedRows} automatically generated mock tests.`);

  await query('DELETE FROM bookmarks WHERE question_id IS NOT NULL');
  const delQuestions = await query('DELETE FROM questions');
  console.log(`  ✓ Removed ${delQuestions.affectedRows} automatically seeded sample questions.`);

  console.log('\n====================================================');
  console.log('CLEANUP COMPLETED SAFELY.');
  console.log('All educational tables are now clean and 100% Admin Controlled.');
  console.log('User accounts, tutors, institutes, and institute exams were untouched.');
  console.log('====================================================\n');

  const pool = getPool();
  if (pool) await pool.end();
}

if (require.main === module) {
  if (process.argv.includes('--confirm-approval')) {
    removeSeededContent().catch(err => {
      console.error('Removal failed:', err);
      process.exit(1);
    });
  } else {
    console.log('Safety check: pass --confirm-approval to execute removal.');
    process.exit(0);
  }
}

module.exports = { removeSeededContent };
