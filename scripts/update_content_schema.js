const { initDatabase, query, getPool } = require('../backend/src/db/db');

async function updateSchema() {
  await initDatabase();

  console.log('Ensuring extra columns exist on educational content tables...');

  // 1. previous_papers
  const ppCols = await query('DESCRIBE previous_papers');
  const ppColNames = new Set(ppCols.map(c => c.Field));
  if (!ppColNames.has('subject')) {
    await query("ALTER TABLE previous_papers ADD COLUMN subject VARCHAR(100) DEFAULT 'Engineering (MPC)'");
    console.log('  + Added subject to previous_papers');
  }
  if (!ppColNames.has('exam_type')) {
    await query("ALTER TABLE previous_papers ADD COLUMN exam_type VARCHAR(120) DEFAULT 'Engineering (MPC)'");
    console.log('  + Added exam_type to previous_papers');
  }
  if (!ppColNames.has('description')) {
    await query("ALTER TABLE previous_papers ADD COLUMN description TEXT NULL");
    console.log('  + Added description to previous_papers');
  }

  // 2. formulas
  const fCols = await query('DESCRIBE formulas');
  const fColNames = new Set(fCols.map(c => c.Field));
  if (!fColNames.has('state_exam')) {
    await query("ALTER TABLE formulas ADD COLUMN state_exam ENUM('TS_EAPCET', 'AP_EAPCET', 'BOTH') DEFAULT 'BOTH'");
    console.log('  + Added state_exam to formulas');
  }
  if (!fColNames.has('topic')) {
    await query("ALTER TABLE formulas ADD COLUMN topic VARCHAR(190) NULL");
    console.log('  + Added topic to formulas');
  }
  if (!fColNames.has('image_url')) {
    await query("ALTER TABLE formulas ADD COLUMN image_url VARCHAR(1000) NULL");
    console.log('  + Added image_url to formulas');
  }

  // 3. study_materials
  const smCols = await query('DESCRIBE study_materials');
  const smColNames = new Set(smCols.map(c => c.Field));
  if (!smColNames.has('topic')) {
    await query("ALTER TABLE study_materials ADD COLUMN topic VARCHAR(190) NULL");
    console.log('  + Added topic to study_materials');
  }

  // 4. questions
  const qCols = await query('DESCRIBE questions');
  const qColNames = new Set(qCols.map(c => c.Field));
  if (!qColNames.has('topic')) {
    await query("ALTER TABLE questions ADD COLUMN topic VARCHAR(190) NULL");
    console.log('  + Added topic to questions');
  }
  if (!qColNames.has('image_url')) {
    await query("ALTER TABLE questions ADD COLUMN image_url VARCHAR(1000) NULL");
    console.log('  + Added image_url to questions');
  }

  console.log('Schema verification and additive migrations complete!');
  const pool = getPool();
  if (pool) await pool.end();
  process.exit(0);
}

updateSchema().catch(err => {
  console.error('Update schema error:', err);
  process.exit(1);
});
