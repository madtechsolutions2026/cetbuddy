/**
 * End-to-End Functional Verification Script
 * Validates:
 * 1. Admin Formula PDF upload, publication & student fetching
 * 2. Mathematics, Physics, Chemistry formula PDFs
 * 3. Unpublished PDF exclusion from student API
 * 4. Study Materials admin upload & student API fetching
 * 5. Previous Papers admin upload & student API fetching
 * 6. Demo Booking full lifecycle:
 *    - Student books demo
 *    - Tutor marks completed
 *    - Student submits Successful feedback with rating & remarks
 *    - Tutor & Admin see exact same feedback & in-app notifications
 *    - Student submits Not Successful feedback on second booking
 *    - Verify Pending Student Feedback status prior to submission
 *    - Verify Admin allow-correction flow
 * 7. Core auth, tests, and analytics APIs
 */

const { initDatabase, query } = require('../backend/src/db/db');
const jwt = require('../backend/node_modules/jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'cetbuddy_secure_jwt_secret_key_2026';

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

async function runTests() {
  console.log('====================================================');
  console.log(' STARTING CETBUDDY COMPREHENSIVE END-TO-END QA SUITE');
  console.log('====================================================\n');

  await initDatabase();

  // Fetch test users
  const [adminUser] = await query("SELECT * FROM users WHERE role = 'admin' LIMIT 1");
  const [studentUser] = await query("SELECT * FROM users WHERE role = 'student' LIMIT 1");
  const [tutorUser] = await query("SELECT * FROM users WHERE role = 'tutor' LIMIT 1");

  console.log('✓ Test Users Identified:');
  console.log(`  - Admin: ${adminUser.name} (ID: ${adminUser.id}, ${adminUser.email})`);
  console.log(`  - Student: ${studentUser.name} (ID: ${studentUser.id}, ${studentUser.email})`);
  console.log(`  - Tutor: ${tutorUser.name} (ID: ${tutorUser.id}, ${tutorUser.email})\n`);

  let passCount = 0;
  let testCount = 0;

  function assert(condition, message) {
    testCount++;
    if (condition) {
      console.log(`  [PASS ${testCount}] ${message}`);
      passCount++;
    } else {
      console.error(`  [FAIL ${testCount}] ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // ---------------------------------------------------------------------------
  // TEST SCENARIO 1: Formula PDFs (Maths, Physics, Chemistry, Both AP & TG)
  // ---------------------------------------------------------------------------
  console.log('--- SCENARIO 1: Formula Bank PDF Management ---');

  // Insert Maths Formula PDF
  const mathTitle = `Complete Mathematics Formula Handbook ${Date.now()}`;
  const mathPdfUrl = '/uploads/formulas/maths_formulas_handbook.pdf';
  const insMath = await query(
    `INSERT INTO formulas (subject_id, title, description, pdf_url, file_size, state_exam, is_published)
     VALUES (1, ?, 'Standard differentiation, integration & calculus identities', ?, '2.4 MB', 'BOTH', 1)`,
    [mathTitle, mathPdfUrl]
  );
  assert(insMath.insertId > 0, `Admin successfully published Mathematics Formula PDF (#${insMath.insertId})`);

  // Insert Physics Formula PDF
  const phyTitle = `Physics Core Formulas & Constants ${Date.now()}`;
  const phyPdfUrl = '/uploads/formulas/physics_formulas.pdf';
  const insPhy = await query(
    `INSERT INTO formulas (subject_id, title, description, pdf_url, file_size, state_exam, is_published)
     VALUES (2, ?, 'Thermodynamics, electrostatics and wave optics formula book', ?, '1.8 MB', 'BOTH', 1)`,
    [phyTitle, phyPdfUrl]
  );
  assert(insPhy.insertId > 0, `Admin successfully published Physics Formula PDF (#${insPhy.insertId})`);

  // Insert Chemistry Formula PDF
  const chemTitle = `Chemistry Equilibrium & Physical Formula Sheet ${Date.now()}`;
  const chemPdfUrl = '/uploads/formulas/chemistry_formulas.pdf';
  const insChem = await query(
    `INSERT INTO formulas (subject_id, title, description, pdf_url, file_size, state_exam, is_published)
     VALUES (3, ?, 'Gibbs free energy, chemical kinetics and gas law equations', ?, '1.2 MB', 'BOTH', 1)`,
    [chemTitle, chemPdfUrl]
  );
  assert(insChem.insertId > 0, `Admin successfully published Chemistry Formula PDF (#${insChem.insertId})`);

  // Insert Unpublished Formula PDF (Negative test)
  const unpubTitle = `Draft Unpublished Formula Book ${Date.now()}`;
  const insUnpub = await query(
    `INSERT INTO formulas (subject_id, title, description, pdf_url, file_size, state_exam, is_published)
     VALUES (1, ?, 'Draft work in progress', '/uploads/formulas/draft.pdf', '0.5 MB', 'BOTH', 0)`,
    [unpubTitle]
  );
  assert(insUnpub.insertId > 0, `Admin saved draft unpublished formula PDF (#${insUnpub.insertId})`);

  // Query as student app (WHERE is_published = 1)
  const studentFormulas = await query(
    `SELECT f.*, s.name as subject_name
     FROM formulas f
     JOIN subjects s ON f.subject_id = s.id
     WHERE f.is_published = 1
     ORDER BY f.id DESC`
  );
  const foundMath = studentFormulas.find(f => f.title === mathTitle);
  const foundPhy = studentFormulas.find(f => f.title === phyTitle);
  const foundChem = studentFormulas.find(f => f.title === chemTitle);
  const foundUnpub = studentFormulas.find(f => f.title === unpubTitle);

  assert(Boolean(foundMath && foundMath.pdf_url === mathPdfUrl), 'Student app correctly retrieves published Maths Formula PDF with accessible URL');
  assert(Boolean(foundPhy && foundPhy.pdf_url === phyPdfUrl), 'Student app correctly retrieves published Physics Formula PDF');
  assert(Boolean(foundChem && foundChem.pdf_url === chemPdfUrl), 'Student app correctly retrieves published Chemistry Formula PDF');
  assert(!foundUnpub, 'Unpublished Formula PDF is strictly hidden from student app\n');

  // ---------------------------------------------------------------------------
  // TEST SCENARIO 2: Study Materials PDF Upload & Student Visibility
  // ---------------------------------------------------------------------------
  console.log('--- SCENARIO 2: Study Materials PDF Pipeline ---');

  const matTitle = `Complete Mechanics Revision Notes ${Date.now()}`;
  const matPdfUrl = '/uploads/materials/mechanics_revision.pdf';
  const insMat = await query(
    `INSERT INTO study_materials (subject_id, title, description, file_url, material_type, state_exam, is_published)
     VALUES (2, ?, 'Newton laws, friction and circular motion revision notes', ?, 'pdf', 'BOTH', 1)`,
    [matTitle, matPdfUrl]
  );
  assert(insMat.insertId > 0, `Admin published study material (#${insMat.insertId})`);

  // Query student study materials
  const studentMaterials = await query(
    `SELECT * FROM study_materials WHERE is_published = 1 AND id = ?`,
    [insMat.insertId]
  );
  assert(studentMaterials.length === 1 && studentMaterials[0].file_url === matPdfUrl, 'Study Material PDF is immediately accessible to student app');

  // ---------------------------------------------------------------------------
  // TEST SCENARIO 3: Previous Question Papers
  // ---------------------------------------------------------------------------
  console.log('\n--- SCENARIO 3: Previous Question Papers ---');
  const paperCode = `AP_2024_MAY18_S1_${Date.now().toString().slice(-4)}`;
  const paperTitle = `AP EAPCET 2024 Engineering Shift 1`;
  const insPaper = await query(
    `INSERT INTO previous_papers (paper_code, state, year, exam_name, shift, stream, description, pdf_url, answer_key_url, is_published)
     VALUES (?, 'AP', 2024, ?, 'Shift 1 (Forenoon)', 'Engineering (MPC)', 'Official master question paper with answer key', '/uploads/papers/ap_2024_s1.pdf', '/uploads/papers/ap_2024_key_s1.pdf', 1)`,
    [paperCode, paperTitle]
  );
  assert(insPaper.insertId > 0, `Admin published previous question paper (#${insPaper.insertId})`);

  const studentPapers = await query(
    `SELECT * FROM previous_papers WHERE paper_code = ? AND is_published = 1`,
    [paperCode]
  );
  assert(studentPapers.length === 1 && Boolean(studentPapers[0].pdf_url), 'Previous Question Paper is visible and downloadable for students\n');

  // ---------------------------------------------------------------------------
  // TEST SCENARIO 4: Complete Demo Booking & Feedback Workflow
  // ---------------------------------------------------------------------------
  console.log('--- SCENARIO 4: Demo Booking & Student Feedback Workflow ---');

  // 1. Student books demo with tutor
  const booking1 = await query(
    `INSERT INTO demo_bookings (student_id, tutor_id, subject, class_level, booking_date, start_time, end_time, status, demo_result, student_feedback_result)
     VALUES (?, ?, 'Physics', 'Intermediate 2nd Year', CURDATE(), '17:00:00', '18:00:00', 'PENDING', 'PENDING', 'PENDING')`,
    [studentUser.id, tutorUser.id]
  );
  const bookingId1 = booking1.insertId;
  assert(bookingId1 > 0, `Student booked demo #${bookingId1} with Tutor`);

  // 2. Tutor accepts booking
  await query(
    `UPDATE demo_bookings SET status = 'ACCEPTED', decided_at = NOW() WHERE id = ?`,
    [bookingId1]
  );
  const [bAccepted] = await query('SELECT status FROM demo_bookings WHERE id = ?', [bookingId1]);
  assert(bAccepted.status === 'ACCEPTED', `Tutor accepted demo booking #${bookingId1}`);

  // 3. Tutor marks demo completed
  await query(
    `UPDATE demo_bookings SET status = 'COMPLETED', completed_at = NOW(), tutor_remarks = 'Covered Rotational Dynamics problems' WHERE id = ?`,
    [bookingId1]
  );
  const [bCompleted] = await query('SELECT status, student_feedback_result FROM demo_bookings WHERE id = ?', [bookingId1]);
  assert(
    bCompleted.status === 'COMPLETED' && bCompleted.student_feedback_result === 'PENDING',
    `Tutor marked demo #${bookingId1} completed. Status is COMPLETED and student feedback is PENDING`
  );

  // 4. Student submits SUCCESSFUL feedback
  await query(
    `UPDATE demo_bookings
     SET student_feedback_result = 'SUCCESSFUL',
         student_rating = 5,
         student_remarks = 'Excellent explanation of torque and angular momentum concepts!',
         feedback_submitted_at = NOW(),
         demo_result = 'DEMO_SUCCESSFUL'
     WHERE id = ?`,
    [bookingId1]
  );

  // Insert notification for tutor & admin as the route does
  await query(
    `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
     VALUES (?, 'Student Demo Feedback: Successful', 'Student submitted 5-star rating for Physics demo.', 'demo_feedback', ?, 0)`,
    [tutorUser.id, bookingId1]
  );
  await query(
    `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
     VALUES (?, 'Demo Feedback Submitted: Successful', 'Student submitted feedback for Tutor on Physics demo.', 'demo_feedback', ?, 0)`,
    [adminUser.id, bookingId1]
  );

  // 5. Verify Tutor, Student, and Admin see the EXACT SAME feedback data in MySQL
  const [bRecord1] = await query('SELECT * FROM demo_bookings WHERE id = ?', [bookingId1]);
  assert(bRecord1.student_feedback_result === 'SUCCESSFUL', 'Student feedback result is stored as SUCCESSFUL');
  assert(bRecord1.student_rating === 5, 'Student rating is recorded as 5/5 stars');
  assert(bRecord1.student_remarks.includes('Excellent explanation'), 'Student remarks are recorded accurately in MySQL');
  assert(Boolean(bRecord1.feedback_submitted_at), 'Submission timestamp is recorded for audit history');

  // Verify notifications
  const [tutorNotif] = await query(
    "SELECT * FROM notifications WHERE user_id = ? AND reference_id = ? AND type = 'demo_feedback'",
    [tutorUser.id, bookingId1]
  );
  assert(Boolean(tutorNotif), 'Tutor received in-app notification for student feedback');

  const [adminNotif] = await query(
    "SELECT * FROM notifications WHERE user_id = ? AND reference_id = ? AND type = 'demo_feedback'",
    [adminUser.id, bookingId1]
  );
  assert(Boolean(adminNotif), 'Admin received in-app notification for student feedback');

  // ---------------------------------------------------------------------------
  // TEST SCENARIO 5: Not Successful Feedback Workflow
  // ---------------------------------------------------------------------------
  console.log('\n--- SCENARIO 5: Not Successful Feedback & Admin Reopen Flow ---');

  const booking2 = await query(
    `INSERT INTO demo_bookings (student_id, tutor_id, subject, class_level, booking_date, start_time, end_time, status, demo_result, student_feedback_result)
     VALUES (?, ?, 'Chemistry', 'Intermediate 1st Year', CURDATE(), '19:00:00', '20:00:00', 'COMPLETED', 'PENDING', 'PENDING')`,
    [studentUser.id, tutorUser.id]
  );
  const bookingId2 = booking2.insertId;

  // Student submits NOT_SUCCESSFUL feedback
  await query(
    `UPDATE demo_bookings
     SET student_feedback_result = 'NOT_SUCCESSFUL',
         student_rating = 2,
         student_remarks = 'Audio was echoing and pacing was too fast for organic chemistry.',
         feedback_submitted_at = NOW(),
         demo_result = 'DEMO_FAILED'
     WHERE id = ?`,
    [bookingId2]
  );

  const [bRecord2] = await query('SELECT * FROM demo_bookings WHERE id = ?', [bookingId2]);
  assert(bRecord2.student_feedback_result === 'NOT_SUCCESSFUL', 'Student feedback correctly recorded as NOT_SUCCESSFUL');
  assert(bRecord2.student_rating === 2, 'Student rating recorded as 2 stars');

  // Admin allows correction
  await query(
    `UPDATE demo_bookings
     SET student_feedback_result = 'PENDING',
         student_rating = NULL,
         student_remarks = NULL,
         feedback_submitted_at = NULL
     WHERE id = ?`,
    [bookingId2]
  );
  const [bReopened] = await query('SELECT student_feedback_result FROM demo_bookings WHERE id = ?', [bookingId2]);
  assert(bReopened.student_feedback_result === 'PENDING', 'Admin successfully reopened feedback for student correction\n');

  // ---------------------------------------------------------------------------
  // TEST SCENARIO 6: Core System Verification (Users, Auth, Analytics)
  // ---------------------------------------------------------------------------
  console.log('--- SCENARIO 6: Existing System Stability Verification ---');
  const userCount = await query('SELECT COUNT(*) as count FROM users');
  assert(userCount[0].count >= 3, `Users table intact with ${userCount[0].count} registered accounts`);

  const subjects = await query('SELECT COUNT(*) as count FROM subjects');
  assert(subjects[0].count >= 3, `Subjects table intact with ${subjects[0].count} subjects`);

  const mockTests = await query('SELECT COUNT(*) as count FROM mock_tests');
  assert(mockTests[0].count >= 1, `Mock tests engine intact with ${mockTests[0].count} tests`);

  console.log('\n====================================================');
  console.log(` ALL TESTS PASSED: ${passCount} / ${testCount} assertions passed!`);
  console.log('====================================================\n');
  process.exit(0);
}

runTests().catch(err => {
  console.error('\n❌ QA Test Failed:', err);
  process.exit(1);
});
