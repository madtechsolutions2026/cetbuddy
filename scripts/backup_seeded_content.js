const fs = require('fs');
const path = require('path');
const { initDatabase, query, getPool } = require('../backend/src/db/db');

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (val instanceof Date) return `'${val.toISOString().slice(0, 19).replace('T', ' ')}'`;
  return `'${String(val).replace(/[\0\x08\x09\x1a\n\r"'\\]/g, (char) => {
    switch (char) {
      case '\0': return '\\0';
      case '\x08': return '\\b';
      case '\x09': return '\\t';
      case '\x1a': return '\\z';
      case '\n': return '\\n';
      case '\r': return '\\r';
      case '"': return '\\"';
      case "'": return "\\'";
      case '\\': return '\\\\';
      default: return char;
    }
  })}'`;
}

async function run() {
  await initDatabase();
  const backupDir = path.resolve(__dirname, '../backend/src/db/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  let sql = `-- CetBuddy Seeded Content Backup Dump\n-- Generated on: ${new Date().toISOString()}\n\n`;
  const tables = ['chapters', 'questions', 'mock_tests', 'mock_test_questions', 'formulas', 'study_materials', 'previous_papers'];

  for (const tbl of tables) {
    const rows = await query(`SELECT * FROM ${tbl}`);
    if (rows.length === 0) continue;
    sql += `-- Table: ${tbl} (${rows.length} rows)\n`;
    const cols = Object.keys(rows[0]);
    for (const r of rows) {
      const vals = cols.map(c => escapeSql(r[c])).join(', ');
      sql += `INSERT INTO ${tbl} (${cols.map(c => `\`${c}\``).join(', ')}) VALUES (${vals});\n`;
    }
    sql += '\n';
  }

  const sqlPath = path.join(backupDir, 'seeded_educational_content_backup.sql');
  fs.writeFileSync(sqlPath, sql, 'utf8');
  console.log('SQL_BACKUP_SAVED_TO:', sqlPath);

  const pool = getPool();
  if (pool) await pool.end();
  process.exit(0);
}

run().catch(err => {
  console.error('Backup error:', err);
  process.exit(1);
});
