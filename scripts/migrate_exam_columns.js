const path = require('path');
require('../backend/node_modules/dotenv').config({ path: path.join(__dirname, '../backend/.env') });
const { initDatabase, query } = require('../backend/src/db/db');

async function migrate() {
  await initDatabase();
  const cols = await query('DESCRIBE institute_exams');
  const existingFields = cols.map(c => c.Field);

  if (!existingFields.includes('subject')) {
    await query("ALTER TABLE institute_exams ADD COLUMN subject VARCHAR(50) DEFAULT 'MPC'");
    console.log('Added subject column to institute_exams');
  } else {
    console.log('subject column already exists');
  }

  if (!existingFields.includes('state_exam')) {
    await query("ALTER TABLE institute_exams ADD COLUMN state_exam VARCHAR(30) DEFAULT 'BOTH'");
    console.log('Added state_exam column to institute_exams');
  } else {
    console.log('state_exam column already exists');
  }

  const updatedCols = await query('DESCRIBE institute_exams');
  console.log('Updated institute_exams fields:', updatedCols.map(c => c.Field).join(', '));
  process.exit(0);
}

migrate().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
