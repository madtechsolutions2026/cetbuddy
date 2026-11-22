const { initDatabase, query } = require('../db');

async function run() {
  await initDatabase();
  await query(`
    UPDATE tutor_profiles
    SET 
      headline = 'Senior CBSE & ICSE Mathematics Faculty',
      classes_taught = JSON_ARRAY('Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Intermediate 1st Year', 'Intermediate 2nd Year'),
      boards_taught = JSON_ARRAY('CBSE', 'ICSE', 'Telangana State Board', 'Andhra Pradesh State Board'),
      subjects = JSON_ARRAY('Mathematics', 'Physics', 'Science'),
      categories = JSON_ARRAY('school_intermediate', 'competitive_exams'),
      competitive_exams_taught = JSON_ARRAY('AP EAPCET', 'TG EAPCET')
    WHERE id = 1
  `);

  await query(`
    UPDATE tutor_profiles
    SET 
      headline = 'Expert EAPCET & JEE Main Physics Tutor',
      classes_taught = JSON_ARRAY('Intermediate 1st Year', 'Intermediate 2nd Year', 'Class 11', 'Class 12'),
      boards_taught = JSON_ARRAY('Telangana State Board', 'Andhra Pradesh State Board', 'CBSE'),
      subjects = JSON_ARRAY('Physics', 'Mathematics'),
      categories = JSON_ARRAY('competitive_exams', 'school_intermediate'),
      competitive_exams_taught = JSON_ARRAY('AP EAPCET', 'TG EAPCET', 'JEE Main', 'JEE Advanced')
    WHERE id = 2
  `);

  await query(`
    UPDATE tutor_profiles
    SET 
      verification_status = 'approved',
      headline = 'NEET & School Science Specialist (Primary & High School)',
      classes_taught = JSON_ARRAY('Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 9', 'Class 10'),
      boards_taught = JSON_ARRAY('CBSE', 'ICSE', 'Telangana State Board'),
      subjects = JSON_ARRAY('Biology', 'Chemistry', 'Science', 'All Core Subjects'),
      categories = JSON_ARRAY('school_intermediate', 'competitive_exams'),
      competitive_exams_taught = JSON_ARRAY('NEET', 'TG EAPCET')
    WHERE id = 9
  `);

  console.log('Successfully configured rich tutor records across all categories');
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
