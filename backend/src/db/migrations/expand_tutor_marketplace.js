const fs = require('fs');
const path = require('path');
const { initDatabase, query } = require('../db');

async function migrate() {
  await initDatabase();

  // 1. Back up tutor_profiles
  const backup = await query('SELECT * FROM tutor_profiles');
  const backupDir = path.resolve(__dirname, '../backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  fs.writeFileSync(path.join(backupDir, 'tutor_profiles_backup.json'), JSON.stringify(backup, null, 2), 'utf8');
  console.log('Backed up tutor_profiles (' + backup.length + ' rows)');

  // 2. Check and add columns safely
  const cols = await query('DESCRIBE tutor_profiles');
  const colNames = cols.map(c => c.Field);

  if (!colNames.includes('categories')) {
    await query('ALTER TABLE tutor_profiles ADD COLUMN categories JSON NULL AFTER classes_taught');
    console.log('Added categories column');
  }
  if (!colNames.includes('boards_taught')) {
    await query('ALTER TABLE tutor_profiles ADD COLUMN boards_taught JSON NULL AFTER categories');
    console.log('Added boards_taught column');
  }
  if (!colNames.includes('competitive_exams_taught')) {
    await query('ALTER TABLE tutor_profiles ADD COLUMN competitive_exams_taught JSON NULL AFTER boards_taught');
    console.log('Added competitive_exams_taught column');
  }

  // 3. Update existing approved tutors with default categories and exams
  await query(`
    UPDATE tutor_profiles 
    SET 
      categories = JSON_ARRAY('competitive_exams', 'school_intermediate'),
      boards_taught = JSON_ARRAY('Telangana State Board', 'Andhra Pradesh State Board', 'CBSE'),
      competitive_exams_taught = JSON_ARRAY('AP EAPCET', 'TG EAPCET', 'JEE Main')
    WHERE categories IS NULL
  `);
  console.log('Updated existing tutors with structured categories and boards');

  process.exit(0);
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
