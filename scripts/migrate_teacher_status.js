const { query, initDatabase } = require('../backend/src/db/db');

async function migrate() {
  await initDatabase();
  console.log('Modifying teacher_status ENUM to include SUSPENDED...');
  await query("ALTER TABLE users MODIFY COLUMN teacher_status ENUM('PENDING','APPROVED','REJECTED','SUSPENDED') DEFAULT 'APPROVED'");
  console.log('Migration completed successfully!');
  process.exit(0);
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
