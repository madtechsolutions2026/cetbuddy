const { initDatabase, query } = require('../backend/src/db/db');

async function migrate() {
  await initDatabase();
  console.log('Running migration...');

  // 1. Update formulas table
  try {
    const formulaCols = await query('SHOW COLUMNS FROM formulas');
    const fNames = formulaCols.map(c => c.Field);
    if (!fNames.includes('pdf_url')) {
      await query('ALTER TABLE formulas ADD COLUMN pdf_url VARCHAR(1000) NULL AFTER topic');
      console.log('Added pdf_url to formulas');
    }
    if (!fNames.includes('file_size')) {
      await query('ALTER TABLE formulas ADD COLUMN file_size VARCHAR(50) NULL AFTER pdf_url');
      console.log('Added file_size to formulas');
    }
    if (!fNames.includes('description')) {
      await query('ALTER TABLE formulas ADD COLUMN description TEXT NULL AFTER file_size');
      console.log('Added description to formulas');
    }
    if (!fNames.includes('download_count')) {
      await query('ALTER TABLE formulas ADD COLUMN download_count INT UNSIGNED DEFAULT 0 AFTER description');
      console.log('Added download_count to formulas');
    }
  } catch (err) {
    console.error('Error updating formulas:', err.message);
  }

  // 2. Update demo_bookings table
  try {
    const demoCols = await query('SHOW COLUMNS FROM demo_bookings');
    const dNames = demoCols.map(c => c.Field);
    if (!dNames.includes('student_feedback_result')) {
      await query("ALTER TABLE demo_bookings ADD COLUMN student_feedback_result ENUM('PENDING','SUCCESSFUL','NOT_SUCCESSFUL') DEFAULT 'PENDING' AFTER demo_result");
      console.log('Added student_feedback_result to demo_bookings');
    }
    if (!dNames.includes('student_rating')) {
      await query('ALTER TABLE demo_bookings ADD COLUMN student_rating TINYINT UNSIGNED NULL AFTER student_feedback_result');
      console.log('Added student_rating to demo_bookings');
    }
    if (!dNames.includes('student_remarks')) {
      await query('ALTER TABLE demo_bookings ADD COLUMN student_remarks TEXT NULL AFTER student_rating');
      console.log('Added student_remarks to demo_bookings');
    }
    if (!dNames.includes('feedback_submitted_at')) {
      await query('ALTER TABLE demo_bookings ADD COLUMN feedback_submitted_at DATETIME NULL AFTER student_remarks');
      console.log('Added feedback_submitted_at to demo_bookings');
    }
  } catch (err) {
    console.error('Error updating demo_bookings:', err.message);
  }

  console.log('Migration successfully completed.');
  process.exit(0);
}

migrate().catch(e => {
  console.error(e);
  process.exit(1);
});
