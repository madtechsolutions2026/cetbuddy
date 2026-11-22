// Database Schema Migration for CetBuddy State-Based Learning System
const { query, initDatabase } = require('../backend/src/db/db');

async function migrate() {
  await initDatabase();
  console.log('--- Starting State-Based Learning System Schema Migration ---');

  // 1. Add inter_year to questions if not exists
  const qCols = await query("SHOW COLUMNS FROM questions LIKE 'inter_year'");
  if (qCols.length === 0) {
    console.log('Adding inter_year to questions table...');
    await query("ALTER TABLE questions ADD COLUMN inter_year ENUM('FIRST_YEAR', 'SECOND_YEAR', 'BOTH') DEFAULT 'BOTH'");
  } else {
    console.log('questions.inter_year already exists.');
  }

  // 2. Add inter_year to chapters if not exists
  const chCols = await query("SHOW COLUMNS FROM chapters LIKE 'inter_year'");
  if (chCols.length === 0) {
    console.log('Adding inter_year to chapters table...');
    await query("ALTER TABLE chapters ADD COLUMN inter_year ENUM('FIRST_YEAR', 'SECOND_YEAR', 'BOTH') DEFAULT 'BOTH'");
  } else {
    console.log('chapters.inter_year already exists.');
  }

  // 3. Add inter_year & material_category to study_materials if not exists
  const smCols = await query("SHOW COLUMNS FROM study_materials LIKE 'inter_year'");
  if (smCols.length === 0) {
    console.log('Adding inter_year to study_materials table...');
    await query("ALTER TABLE study_materials ADD COLUMN inter_year ENUM('FIRST_YEAR', 'SECOND_YEAR', 'BOTH') DEFAULT 'BOTH'");
  } else {
    console.log('study_materials.inter_year already exists.');
  }

  const smCatCols = await query("SHOW COLUMNS FROM study_materials LIKE 'material_category'");
  if (smCatCols.length === 0) {
    console.log('Adding material_category to study_materials table...');
    await query("ALTER TABLE study_materials ADD COLUMN material_category VARCHAR(60) DEFAULT 'notes'");
  } else {
    console.log('study_materials.material_category already exists.');
  }

  // 4. Update chapters inter_year based on standard Intermediate curriculum
  // Maths: Chapters 1-3 First Year, 4-6 Second Year (or BOTH)
  // Physics: Chapters 7-8 First Year, 9-11 Second Year
  // Chemistry: Chapters 12-13 First Year, 14-16 Second Year
  console.log('Assigning curriculum inter_year to chapters...');
  await query("UPDATE chapters SET inter_year = 'FIRST_YEAR' WHERE id IN (1, 2, 3, 7, 8, 12, 13) AND (inter_year IS NULL OR inter_year = 'BOTH')");
  await query("UPDATE chapters SET inter_year = 'SECOND_YEAR' WHERE id IN (4, 5, 6, 9, 10, 11, 14, 15, 16) AND (inter_year IS NULL OR inter_year = 'BOTH')");

  // 5. Ensure Tutors have state association for both AP and TS
  console.log('Ensuring tutors exist for both AP and TS states...');
  const apTutors = await query("SELECT COUNT(*) as c FROM tutor_profiles WHERE state = 'AP' OR state LIKE '%Andhra%'");
  if (apTutors[0].c === 0) {
    console.log('Associating 6 tutors with AP state to ensure rich discovery in both states...');
    await query("UPDATE tutor_profiles SET state = 'AP', service_location = 'Visakhapatnam, Andhra Pradesh' WHERE id IN (1, 2, 3, 4, 5, 6)");
    await query("UPDATE tutor_profiles SET state = 'TS', service_location = 'Hyderabad, Telangana' WHERE id NOT IN (1, 2, 3, 4, 5, 6)");
  }

  // 6. Verify distinct state distribution
  const tutorCheck = await query("SELECT state, COUNT(*) as c FROM tutor_profiles GROUP BY state");
  console.log('Tutor distribution by state:', tutorCheck);

  const chapterCheck = await query("SELECT inter_year, COUNT(*) as c FROM chapters GROUP BY inter_year");
  console.log('Chapter distribution by inter_year:', chapterCheck);

  console.log('--- State-Based Learning System Schema Migration Completed Successfully ---');
  process.exit(0);
}

migrate().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
