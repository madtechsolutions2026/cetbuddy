const path = require('path');
const dotenv = require(path.resolve(__dirname, '../backend/node_modules/dotenv'));
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

const { initDatabase, query, withTransaction } = require('../backend/src/db/db');

async function runMigration() {
  console.log('--- STARTING MIGRATION 004: SUBSCRIPTION, REFERRALS & APP FAQ SYSTEM ---');
  await initDatabase();

  // 1. ALTER TABLE subscriptions
  console.log('[1/7] Updating subscriptions table...');
  try {
    await query('ALTER TABLE subscriptions MODIFY COLUMN plan_code VARCHAR(60) NOT NULL');
    console.log('✓ Modified plan_code column to VARCHAR(60).');
  } catch (e) {
    console.log('Notice on plan_code modify:', e.message);
  }

  const subCols = await query('DESCRIBE subscriptions');
  const existingSubCols = new Set(subCols.map((c) => c.Field));

  if (!existingSubCols.has('account_type')) {
    await query("ALTER TABLE subscriptions ADD COLUMN account_type ENUM('student', 'tutor') NOT NULL DEFAULT 'student' AFTER user_id");
    console.log('✓ Added account_type to subscriptions.');
  }
  if (!existingSubCols.has('amount_paid')) {
    await query('ALTER TABLE subscriptions ADD COLUMN amount_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER plan_code');
    console.log('✓ Added amount_paid to subscriptions.');
  }
  if (!existingSubCols.has('discount_applied')) {
    await query('ALTER TABLE subscriptions ADD COLUMN discount_applied DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER amount_paid');
    console.log('✓ Added discount_applied to subscriptions.');
  }
  if (!existingSubCols.has('referral_code')) {
    await query('ALTER TABLE subscriptions ADD COLUMN referral_code VARCHAR(50) NULL AFTER discount_applied');
    console.log('✓ Added referral_code to subscriptions.');
  }

  // 2. ALTER TABLE tutor_profiles
  console.log('[2/7] Updating tutor_profiles table...');
  const tutorCols = await query('DESCRIBE tutor_profiles');
  const existingTutorCols = new Set(tutorCols.map((c) => c.Field));

  if (!existingTutorCols.has('subscription_status')) {
    await query("ALTER TABLE tutor_profiles ADD COLUMN subscription_status ENUM('inactive', 'active', 'expired') NOT NULL DEFAULT 'inactive' AFTER verification_status");
    console.log('✓ Added subscription_status to tutor_profiles.');
  }
  if (!existingTutorCols.has('subscription_paid_at')) {
    await query('ALTER TABLE tutor_profiles ADD COLUMN subscription_paid_at DATETIME NULL AFTER subscription_status');
    console.log('✓ Added subscription_paid_at to tutor_profiles.');
  }

  // 3. CREATE TABLE subscription_plans
  console.log('[3/7] Creating subscription_plans table...');
  await query(`
    CREATE TABLE IF NOT EXISTS subscription_plans (
      id VARCHAR(60) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      account_type ENUM('student', 'tutor') NOT NULL,
      price_inr DECIMAL(10,2) NOT NULL,
      duration_months INT NOT NULL,
      description TEXT NOT NULL,
      features JSON NULL,
      badge VARCHAR(50) NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  console.log('✓ Verified subscription_plans table.');

  // Seed default plans
  const defaultPlans = [
    {
      id: 'STUDENT_PREMIUM_199',
      name: 'Student 3 Months Plan',
      account_type: 'student',
      price_inr: 199.00,
      duration_months: 3,
      description: 'Complete access to Mock Tests, Previous Year CBT Tests, and Formula PDFs for 3 months.',
      features: JSON.stringify([
        'Unlimited 160-Q CBT Mock Tests',
        'AP & TS Previous Year Timed Tests',
        'All Subject Formula Handbooks',
        'In-App PDF View & Download',
        'Detailed Subject & Chapter Analytics'
      ]),
      badge: 'POPULAR'
    },
    {
      id: 'STUDENT_PLUS_299',
      name: 'Student 12 Months Plan (Best Value)',
      account_type: 'student',
      price_inr: 299.00,
      duration_months: 12,
      description: 'Unlimited 1-year access to all AP & TS EAPCET mock tests, study materials, previous papers, and verified tutor discovery.',
      features: JSON.stringify([
        'Full 1-Year Access to All Features',
        'Unlimited Mock Tests & Quizzes',
        'Previous Year EAPCET CBT Tests',
        'All Subject PDFs & Study Handbooks',
        'Priority 1-on-1 Faculty Demo Booking',
        'Chapter-Level Detailed Analytics'
      ]),
      badge: 'BEST VALUE'
    },
    {
      id: 'TUTOR_PRO_499',
      name: 'Tutor Yearly Pro Plan',
      account_type: 'tutor',
      price_inr: 499.00,
      duration_months: 12,
      description: 'Annual verified tutor profile listing, unlimited student connection requests, and demo bookings.',
      features: JSON.stringify([
        'Verified Faculty Badge on Directory',
        'Unlimited Student Demo Bookings',
        'Direct Student Messaging & Chat',
        'Student Inquiry Leads Access',
        'Listed in School & Competitive Categories'
      ]),
      badge: 'RECOMMENDED'
    },
    {
      id: 'TUTOR_ANNUAL_999',
      name: 'Tutor Premium Featured Plan',
      account_type: 'tutor',
      price_inr: 999.00,
      duration_months: 12,
      description: 'Top featured placement on tutor directory, priority demo alerts, and direct contact unlocking.',
      features: JSON.stringify([
        'Top Featured Directory Placement',
        'Gold Verified Faculty Shield',
        'Priority Student Demo Alerts',
        'Direct Student Contact Unlocked',
        'Featured in Both AP & TS State Feeds'
      ]),
      badge: 'PREMIUM'
    }
  ];

  for (const p of defaultPlans) {
    await query(`
      INSERT INTO subscription_plans (id, name, account_type, price_inr, duration_months, description, features, badge, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        price_inr = VALUES(price_inr),
        duration_months = VALUES(duration_months),
        description = VALUES(description),
        features = VALUES(features),
        badge = VALUES(badge),
        is_active = 1
    `, [p.id, p.name, p.account_type, p.price_inr, p.duration_months, p.description, p.features, p.badge]);
  }
  console.log(`✓ Seeded ${defaultPlans.length} default separated subscription plans.`);

  // 4. CREATE TABLE feature_access_rules
  console.log('[4/7] Creating feature_access_rules table...');
  await query(`
    CREATE TABLE IF NOT EXISTS feature_access_rules (
      id VARCHAR(60) PRIMARY KEY,
      feature_name VARCHAR(100) NOT NULL,
      is_premium TINYINT(1) NOT NULL DEFAULT 0,
      account_type ENUM('student', 'tutor') NOT NULL DEFAULT 'student',
      description VARCHAR(255) NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const defaultRules = [
    { id: 'mock_tests', name: 'Full Mock Tests (160 Qs)', is_prem: 1, type: 'student', desc: 'Simulated full-length CBT tests' },
    { id: 'previous_year_tests', name: 'Previous Year CBT Tests', is_prem: 1, type: 'student', desc: 'Official AP & TS previous year exam tests' },
    { id: 'study_materials', name: 'Study Materials PDF Downloads', is_prem: 1, type: 'student', desc: 'Full chapter notes & study docs' },
    { id: 'formula_bank', name: 'Formula Bank PDFs', is_prem: 1, type: 'student', desc: 'Complete MPC formula handbooks' },
    { id: 'tutor_demos', name: 'Tutor 1-on-1 Demo Booking', is_prem: 1, type: 'student', desc: 'Book personal demo sessions with faculty' },
    { id: 'practice_drills', name: 'Daily & Chapter Practice', is_prem: 0, type: 'student', desc: 'Core practice questions & drills (Free)' },
    { id: 'qa_help', name: 'CetBuddy Help Centre & FAQs', is_prem: 0, type: 'student', desc: 'App guides, tutorials & FAQs (Free)' },
    { id: 'govt_updates', name: 'Government Updates', is_prem: 0, type: 'student', desc: 'Exam dates, notifications & counseling (Free)' },
    { id: 'institute_exams', name: 'Institute Proctored Exams', is_prem: 0, type: 'student', desc: 'Junior college private exams with code (Free)' },
    { id: 'tutor_dashboard', name: 'Tutor Active Dashboard Access', is_prem: 1, type: 'tutor', desc: 'Access student leads, messaging and demo management' }
  ];

  for (const r of defaultRules) {
    await query(`
      INSERT INTO feature_access_rules (id, feature_name, is_premium, account_type, description)
      VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        feature_name = VALUES(feature_name),
        is_premium = VALUES(is_premium),
        description = VALUES(description)
    `, [r.id, r.name, r.is_prem, r.type, r.desc]);
  }
  console.log(`✓ Seeded ${defaultRules.length} feature access rules.`);

  // 5. CREATE TABLE referral_offers & referral_redemptions
  console.log('[5/7] Creating referral_offers & referral_redemptions tables...');
  await query(`
    CREATE TABLE IF NOT EXISTS referral_offers (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      code VARCHAR(50) NOT NULL UNIQUE,
      discount_type ENUM('PERCENTAGE', 'FIXED') NOT NULL DEFAULT 'PERCENTAGE',
      discount_value DECIMAL(10,2) NOT NULL,
      applicable_account_type ENUM('STUDENT', 'TUTOR', 'BOTH') NOT NULL DEFAULT 'BOTH',
      applicable_plan_id VARCHAR(60) NULL,
      min_payment_inr DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      max_redemptions INT NOT NULL DEFAULT 1000,
      max_per_user INT NOT NULL DEFAULT 1,
      total_redeemed INT NOT NULL DEFAULT 0,
      total_discount_given DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      starts_at DATETIME NULL,
      expires_at DATETIME NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS referral_redemptions (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      offer_id BIGINT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NOT NULL,
      referral_code VARCHAR(50) NOT NULL,
      order_id VARCHAR(100) NULL,
      original_amount DECIMAL(10,2) NOT NULL,
      discount_amount DECIMAL(10,2) NOT NULL,
      final_amount DECIMAL(10,2) NOT NULL,
      account_type ENUM('student', 'tutor') NOT NULL DEFAULT 'student',
      redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ref_user (user_id),
      INDEX idx_ref_code (referral_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const defaultOffers = [
    {
      name: 'Student Welcome 10% Discount',
      code: 'WELCOME10',
      discount_type: 'PERCENTAGE',
      discount_value: 10.00,
      applicable_account_type: 'STUDENT',
      min_payment_inr: 150.00,
      max_redemptions: 2000,
      max_per_user: 1
    },
    {
      name: 'Tutor Launch Flat ₹100 Off',
      code: 'TUTOR100',
      discount_type: 'FIXED',
      discount_value: 100.00,
      applicable_account_type: 'TUTOR',
      min_payment_inr: 400.00,
      max_redemptions: 500,
      max_per_user: 1
    },
    {
      name: 'Festival Special 20% Off',
      code: 'CETBUDDY20',
      discount_type: 'PERCENTAGE',
      discount_value: 20.00,
      applicable_account_type: 'BOTH',
      min_payment_inr: 150.00,
      max_redemptions: 5000,
      max_per_user: 1
    }
  ];

  for (const o of defaultOffers) {
    await query(`
      INSERT INTO referral_offers (
        name, code, discount_type, discount_value, applicable_account_type,
        min_payment_inr, max_redemptions, max_per_user, starts_at, expires_at, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL 1 YEAR), 1)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        discount_type = VALUES(discount_type),
        discount_value = VALUES(discount_value),
        applicable_account_type = VALUES(applicable_account_type),
        is_active = 1
    `, [o.name, o.code, o.discount_type, o.discount_value, o.applicable_account_type, o.min_payment_inr, o.max_redemptions, o.max_per_user]);
  }
  console.log(`✓ Seeded ${defaultOffers.length} default referral / promo offers.`);

  // 6. POPULATE qa_entries WITH OFFICIAL APP FAQS (Requirement 2)
  console.log('[6/7] Populating official CetBuddy App FAQs in qa_entries...');
  const appFaqs = [
    {
      category: 'Getting Started & Account',
      question: 'What is CetBuddy?',
      answer: 'CetBuddy is the dedicated learning, practice, and faculty platform designed specifically for AP & Telangana EAPCET (MPC) aspirants. It provides official previous-year computer-based tests, comprehensive mock exams, formula handbooks, downloadable study materials, and direct 1-on-1 demo sessions with verified expert tutors.',
      display_order: 1
    },
    {
      category: 'Getting Started & Account',
      question: 'How do I create a student account?',
      answer: 'Download the CetBuddy app, tap "Sign Up", select your State (Andhra Pradesh or Telangana), choose your Intermediate year, enter your mobile number, email, and choose a password. If a friend shared a referral code with you, enter it during signup to unlock welcome bonus benefits.',
      display_order: 2
    },
    {
      category: 'Getting Started & Account',
      question: 'How do I reset my password?',
      answer: 'On the login screen, tap "Forgot Password?". Enter your registered email address and tap "Send OTP". A secure 6-digit verification code will be sent to your inbox. Enter the code and set your new password.',
      display_order: 3
    },
    {
      category: 'Tests & Practice',
      question: 'How do I attempt a mock test?',
      answer: 'Navigate to the "Tests" tab in the bottom bar. Tap on "Mock Tests", select any full 160-question EAPCET exam (Mathematics, Physics, and Chemistry), review the instructions, and tap "Start Test". You can navigate between questions using the question palette, mark questions for review, and submit when finished.',
      display_order: 4
    },
    {
      category: 'Tests & Practice',
      question: 'How do I access previous-year tests?',
      answer: 'Open the "Tests" tab and select the "Previous Year Tests" category chip. Choose between AP EAPCET or TG EAPCET, select the exam year and shift, and start the timed test. Previous year questions are delivered in an interactive CBT interface with instant ranking and score analysis upon submission.',
      display_order: 5
    },
    {
      category: 'Tests & Practice',
      question: 'How can I view my test results and analytics?',
      answer: 'After submitting any test, your immediate score summary appears showing marks scored, accuracy percentage, time taken, and correct/incorrect breakdown. You can also visit your "Profile" tab anytime to review complete subject-wise and chapter-wise performance trends.',
      display_order: 6
    },
    {
      category: 'Study Materials & Formulas',
      question: 'How can I open or download study materials and formulas?',
      answer: 'Go to the "Study Materials" or "Formula Bank" section from your Home screen. Tap "Open / View PDF" to read the document inside the app without using device storage, or tap "Download PDF" to save an offline copy to your phone.',
      display_order: 7
    },
    {
      category: 'Tutors & Demos',
      question: 'How do I find and contact a tutor?',
      answer: 'Tap the "Find a Tutor" tab. Switch between "School & Intermediate" (Nursery to Class 12, CBSE, ICSE, State Boards) and "Competitive Exams" (EAPCET, JEE, NEET). You can filter by subject, board, district, and experience, view faculty qualifications, and initiate chat.',
      display_order: 8
    },
    {
      category: 'Tutors & Demos',
      question: 'How does tutor demo booking work?',
      answer: 'Open any tutor\'s profile, select "Book 1-on-1 Demo", choose a convenient date and time slot, select your subject, and submit the request. The tutor will confirm or suggest a reschedule. Once the demo is conducted, both you and the tutor record feedback.',
      display_order: 9
    },
    {
      category: 'Institute Exams',
      question: 'How do institute exams and join codes work?',
      answer: 'Your junior college or coaching institute faculty creates private proctored exams and gives you a 6-character Join Code. Open the "Institute Exams" tab, enter your join code, and tap "Verify". The test features a 3-strike anti-cheating monitor and server-synced auto-save.',
      display_order: 10
    },
    {
      category: 'Subscriptions & Payments',
      question: 'How do I subscribe and what are the plans?',
      answer: 'Go to your Profile and tap "Upgrade to Premium", or tap on any premium mock test. Choose between the 3 Months Plan (₹199) or 12 Months Plan (₹299). If you have a discount code like "WELCOME10", enter it at checkout to receive instant savings.',
      display_order: 11
    },
    {
      category: 'Subscriptions & Payments',
      question: 'How does the referral code work?',
      answer: 'Every registered student has a unique referral code located in their Profile (e.g. CB00045). Share your code with classmates; when they sign up with your code, both you and your friend unlock promotional discounts on subscription upgrades.',
      display_order: 12
    },
    {
      category: 'Help & Support',
      question: 'How can I contact CetBuddy support?',
      answer: 'For technical help, subscription queries, or feedback, you can reach out via email to support@cetbuddy.com or message us through the in-app Help Centre. Our team responds within 24 hours on business days.',
      display_order: 13
    }
  ];

  for (const f of appFaqs) {
    const existing = await query('SELECT id FROM qa_entries WHERE question = ? LIMIT 1', [f.question]);
    if (existing.length > 0) {
      await query(`
        UPDATE qa_entries
        SET category = ?, answer = ?, display_order = ?, is_published = 1, updated_at = NOW()
        WHERE id = ?
      `, [f.category, f.answer, f.display_order, existing[0].id]);
    } else {
      await query(`
        INSERT INTO qa_entries (category, question, answer, display_order, is_published, created_at, updated_at)
        VALUES (?, ?, ?, ?, 1, NOW(), NOW())
      `, [f.category, f.question, f.answer, f.display_order]);
    }
  }
  console.log(`✓ Seeded ${appFaqs.length} official CetBuddy App Help Center FAQs into qa_entries.`);

  console.log('[7/7] Verifying database integrity...');
  const [plansCount] = await query('SELECT COUNT(*) as count FROM subscription_plans');
  const [rulesCount] = await query('SELECT COUNT(*) as count FROM feature_access_rules');
  const [offersCount] = await query('SELECT COUNT(*) as count FROM referral_offers');
  const [faqCount] = await query('SELECT COUNT(*) as count FROM qa_entries');

  console.log('✓ Migration 004 Complete:');
  console.log(`  - Subscription Plans: ${plansCount.count}`);
  console.log(`  - Feature Rules:      ${rulesCount.count}`);
  console.log(`  - Referral Offers:    ${offersCount.count}`);
  console.log(`  - App FAQs in DB:     ${faqCount.count}`);
  console.log('--- ALL MIGRATION 004 STEPS EXECUTED SUCCESSFULLY ---');
}

runMigration()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
