-- CetBuddy Base Schema
-- Run this ONCE on a fresh eapcet database before seeding

SET FOREIGN_KEY_CHECKS=0;

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(190) NOT NULL,
  full_name VARCHAR(190) NULL,
  phone VARCHAR(20) NULL,
  role ENUM('STUDENT','TUTOR','TEACHER','ADMIN') NOT NULL DEFAULT 'STUDENT',
  avatar_url VARCHAR(500) NULL,
  class_year VARCHAR(60) NULL,
  state VARCHAR(50) NULL,
  district VARCHAR(100) NULL,
  state_exam VARCHAR(40) NULL DEFAULT 'AP_EAPCET',
  state_exam_preference ENUM('AP','TS','BOTH') DEFAULT 'AP',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  reset_token_hash VARCHAR(255) NULL,
  reset_token_expires_at DATETIME NULL,
  teacher_status ENUM('PENDING','APPROVED','REJECTED') DEFAULT 'APPROVED',
  institute_name VARCHAR(190) NULL,
  qualification VARCHAR(190) NULL,
  experience_years INT NULL,
  subjects_taught VARCHAR(255) NULL,
  admin_review_notes TEXT NULL,
  reviewed_at TIMESTAMP NULL,
  referral_code VARCHAR(50) NULL,
  referred_by_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email),
  INDEX idx_users_role (role),
  INDEX idx_users_role_active (role, is_active),
  INDEX idx_users_state_district (state, district)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. SUBSCRIPTION PLANS
CREATE TABLE IF NOT EXISTS subscription_plans (
  id VARCHAR(100) PRIMARY KEY,
  plan_code VARCHAR(100) NOT NULL,
  name VARCHAR(190) NOT NULL,
  account_type VARCHAR(50) NOT NULL DEFAULT 'student',
  user_type VARCHAR(50) NULL,
  price_inr DECIMAL(10,2) NOT NULL,
  duration_months INT NOT NULL DEFAULT 12,
  description TEXT NULL,
  features JSON NULL,
  badge VARCHAR(100) NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. SUBSCRIPTIONS
CREATE TABLE IF NOT EXISTS subscriptions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  account_type VARCHAR(50) NOT NULL DEFAULT 'student',
  plan_code VARCHAR(100) NULL,
  amount_paid DECIMAL(10,2) NOT NULL,
  discount_applied DECIMAL(10,2) DEFAULT 0,
  referral_code VARCHAR(50) NULL,
  status ENUM('active','expired','cancelled') DEFAULT 'active',
  starts_at TIMESTAMP NULL,
  expires_at TIMESTAMP NULL,
  provider VARCHAR(100) DEFAULT 'razorpay',
  provider_purchase_id VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sub_user (user_id),
  INDEX idx_sub_status (status),
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. SUBJECTS
CREATE TABLE IF NOT EXISTS subjects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(20) NULL,
  description TEXT NULL,
  display_order INT DEFAULT 0,
  is_active TINYINT(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. CHAPTERS
CREATE TABLE IF NOT EXISTS chapters (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(190) NOT NULL,
  display_order INT DEFAULT 0,
  inter_year VARCHAR(20) NULL,
  is_active TINYINT(1) DEFAULT 1,
  INDEX idx_chapter_subject (subject_id),
  CONSTRAINT fk_chapter_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. QUESTIONS
CREATE TABLE IF NOT EXISTS questions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id BIGINT UNSIGNED NULL,
  chapter_id BIGINT UNSIGNED NULL,
  question_text TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_option ENUM('A','B','C','D') NOT NULL,
  explanation TEXT NULL,
  difficulty ENUM('easy','medium','hard') DEFAULT 'medium',
  state_exam VARCHAR(50) NULL,
  exam_year INT NULL,
  shift VARCHAR(80) NULL,
  is_published TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_q_subject (subject_id),
  INDEX idx_q_chapter (chapter_id),
  INDEX idx_q_published (is_published),
  INDEX idx_q_state (state_exam)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. MOCK TESTS
CREATE TABLE IF NOT EXISTS mock_tests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  category ENUM('MOCK','PRACTICE','DAILY','QUIZ','PREVIOUS_YEAR') DEFAULT 'MOCK',
  state_exam VARCHAR(50) NULL,
  subject_id BIGINT UNSIGNED NULL,
  chapter_id BIGINT UNSIGNED NULL,
  duration_minutes INT NOT NULL DEFAULT 180,
  total_questions INT DEFAULT 160,
  max_marks INT DEFAULT 160,
  instructions TEXT NULL,
  exam_year INT NULL,
  shift VARCHAR(80) NULL,
  paper_id BIGINT UNSIGNED NULL,
  is_published TINYINT(1) DEFAULT 1,
  scheduled_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mt_category (category),
  INDEX idx_mt_state (state_exam),
  INDEX idx_mt_published (is_published)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. MOCK TEST QUESTIONS (linking)
CREATE TABLE IF NOT EXISTS mock_test_questions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  mock_test_id BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NOT NULL,
  question_order INT DEFAULT 0,
  UNIQUE KEY uq_mt_q (mock_test_id, question_id),
  INDEX idx_mtq_test (mock_test_id),
  CONSTRAINT fk_mtq_test FOREIGN KEY (mock_test_id) REFERENCES mock_tests(id) ON DELETE CASCADE,
  CONSTRAINT fk_mtq_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. TEST ATTEMPTS
CREATE TABLE IF NOT EXISTS test_attempts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  mock_test_id BIGINT UNSIGNED NOT NULL,
  status ENUM('in_progress','submitted','expired') DEFAULT 'in_progress',
  answers JSON NULL,
  marked_review JSON NULL,
  score INT NULL,
  correct_count INT NULL,
  wrong_count INT NULL,
  unattempted_count INT NULL,
  time_taken_seconds INT NULL,
  remaining_seconds INT NULL,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  submitted_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ta_user (user_id),
  INDEX idx_ta_test (mock_test_id),
  INDEX idx_ta_status (status),
  CONSTRAINT fk_ta_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_test FOREIGN KEY (mock_test_id) REFERENCES mock_tests(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. PREVIOUS PAPERS
CREATE TABLE IF NOT EXISTS previous_papers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  state_exam VARCHAR(50) NOT NULL,
  exam_year INT NOT NULL,
  shift VARCHAR(80) NULL,
  paper_type VARCHAR(80) DEFAULT 'Engineering/MPC',
  pdf_url VARCHAR(1000) NULL,
  answer_key_url VARCHAR(1000) NULL,
  total_questions INT DEFAULT 160,
  is_published TINYINT(1) DEFAULT 1,
  download_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pp_state_year (state_exam, exam_year),
  INDEX idx_pp_published (is_published)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. FORMULAS
CREATE TABLE IF NOT EXISTS formulas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id BIGINT UNSIGNED NULL,
  chapter_id BIGINT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  content TEXT NULL,
  latex_formula TEXT NULL,
  pdf_url VARCHAR(1000) NULL,
  language ENUM('english','telugu','both') DEFAULT 'english',
  display_order INT DEFAULT 0,
  download_count INT DEFAULT 0,
  is_published TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_formula_subject (subject_id),
  INDEX idx_formula_chapter (chapter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. STUDY MATERIALS
CREATE TABLE IF NOT EXISTS study_materials (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id BIGINT UNSIGNED NULL,
  chapter_id BIGINT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  pdf_url VARCHAR(1000) NULL,
  material_type VARCHAR(80) DEFAULT 'notes',
  display_order INT DEFAULT 0,
  download_count INT DEFAULT 0,
  is_published TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sm_subject (subject_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. GOVERNMENT UPDATES
CREATE TABLE IF NOT EXISTS government_updates (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  content TEXT NULL,
  source_url VARCHAR(1000) NULL,
  update_type VARCHAR(80) DEFAULT 'general',
  is_published TINYINT(1) DEFAULT 1,
  published_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_gu_published (is_published)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. BOOKMARKS
CREATE TABLE IF NOT EXISTS bookmarks (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_question (user_id, question_id),
  CONSTRAINT fk_bm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_bm_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  body TEXT NULL,
  type VARCHAR(80) DEFAULT 'general',
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. TUTOR PROFILES
CREATE TABLE IF NOT EXISTS tutor_profiles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  bio TEXT NULL,
  subjects JSON NULL,
  experience_years INT DEFAULT 0,
  teaching_mode ENUM('online','offline','both') DEFAULT 'both',
  hourly_rate_inr DECIMAL(10,2) NULL,
  demo_rate_inr DECIMAL(10,2) NULL,
  languages JSON NULL,
  location VARCHAR(255) NULL,
  state VARCHAR(50) NULL,
  district VARCHAR(100) NULL,
  verification_status ENUM('pending','approved','rejected') DEFAULT 'pending',
  id_proof_url VARCHAR(1000) NULL,
  aadhaar_number VARCHAR(20) NULL,
  pan_number VARCHAR(20) NULL,
  subscription_status ENUM('inactive','active') DEFAULT 'inactive',
  subscription_paid_at TIMESTAMP NULL,
  rating DECIMAL(3,2) DEFAULT 0.00,
  total_reviews INT DEFAULT 0,
  total_students INT DEFAULT 0,
  demo_available TINYINT(1) DEFAULT 1,
  gender ENUM('male','female','other') NULL,
  college_university VARCHAR(255) NULL,
  classes_taught JSON NULL,
  categories JSON NULL,
  boards_taught JSON NULL,
  competitive_exams_taught JSON NULL,
  available_days JSON NULL,
  available_time_slots JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_tp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. TUTOR REQUESTS
CREATE TABLE IF NOT EXISTS tutor_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id BIGINT UNSIGNED NOT NULL,
  tutor_id BIGINT UNSIGNED NOT NULL,
  subject VARCHAR(100) NULL,
  message TEXT NULL,
  preferred_mode VARCHAR(50) NULL,
  preferred_time VARCHAR(100) NULL,
  status ENUM('PENDING','ACCEPTED','REJECTED','CANCELLED') DEFAULT 'PENDING',
  contact_disclosed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_tr_student (student_id),
  INDEX idx_tr_tutor (tutor_id),
  CONSTRAINT fk_tr_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_tr_tutor FOREIGN KEY (tutor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. CONVERSATIONS
CREATE TABLE IF NOT EXISTS conversations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id BIGINT UNSIGNED NOT NULL,
  tutor_id BIGINT UNSIGNED NOT NULL,
  request_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_conv (student_id, tutor_id),
  CONSTRAINT fk_conv_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_conv_tutor FOREIGN KEY (tutor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. MESSAGES
CREATE TABLE IF NOT EXISTS messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender_id BIGINT UNSIGNED NOT NULL,
  content TEXT NOT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_msg_conv (conversation_id),
  CONSTRAINT fk_msg_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. INSTITUTES
CREATE TABLE IF NOT EXISTS institutes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  owner_id BIGINT UNSIGNED NULL,
  invite_code VARCHAR(20) NULL UNIQUE,
  invite_link VARCHAR(500) NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inst_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. EXAMS (Institute Exams)
CREATE TABLE IF NOT EXISTS exams (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  teacher_id BIGINT UNSIGNED NOT NULL,
  institute_id BIGINT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  join_code VARCHAR(20) NOT NULL UNIQUE,
  state_exam VARCHAR(50) NULL,
  subject_id BIGINT UNSIGNED NULL,
  duration_minutes INT NOT NULL DEFAULT 60,
  total_questions INT DEFAULT 40,
  instructions TEXT NULL,
  status ENUM('draft','active','completed','cancelled') DEFAULT 'draft',
  scheduled_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_exam_teacher (teacher_id),
  INDEX idx_exam_code (join_code),
  CONSTRAINT fk_exam_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. EXAM QUESTIONS
CREATE TABLE IF NOT EXISTS exam_questions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NULL,
  question_text TEXT NULL,
  option_a TEXT NULL,
  option_b TEXT NULL,
  option_c TEXT NULL,
  option_d TEXT NULL,
  correct_option ENUM('A','B','C','D') NULL,
  question_order INT DEFAULT 0,
  INDEX idx_eq_exam (exam_id),
  CONSTRAINT fk_eq_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. EXAM PARTICIPANTS
CREATE TABLE IF NOT EXISTS exam_participants (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  status ENUM('joined','submitted','auto_submitted','disqualified') DEFAULT 'joined',
  answers JSON NULL,
  score INT NULL,
  violation_count INT DEFAULT 0,
  remaining_seconds INT NULL,
  submission_reason VARCHAR(100) NULL DEFAULT 'SUBMITTED_NORMALLY',
  submitted_at TIMESTAMP NULL,
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_exam_student (exam_id, student_id),
  CONSTRAINT fk_ep_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  CONSTRAINT fk_ep_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. PERFORMANCE RECORDS
CREATE TABLE IF NOT EXISTS performance_records (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  attempt_id BIGINT UNSIGNED NULL,
  subject_id BIGINT UNSIGNED NULL,
  chapter_id BIGINT UNSIGNED NULL,
  correct INT DEFAULT 0,
  wrong INT DEFAULT 0,
  unattempted INT DEFAULT 0,
  total INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pr_user (user_id),
  CONSTRAINT fk_pr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. REFERRAL OFFERS
CREATE TABLE IF NOT EXISTS referral_offers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(190) NOT NULL,
  discount_type ENUM('PERCENTAGE','FIXED') DEFAULT 'PERCENTAGE',
  discount_value DECIMAL(10,2) NOT NULL,
  min_payment_inr DECIMAL(10,2) NULL,
  applicable_to VARCHAR(50) DEFAULT 'STUDENT',
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT UNSIGNED NULL,
  action VARCHAR(190) NOT NULL,
  entity_type VARCHAR(100) NULL,
  entity_id VARCHAR(100) NULL,
  details JSON NULL,
  ip_address VARCHAR(50) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_al_actor (actor_id),
  INDEX idx_al_action (action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 27. PASSWORD RESETS
CREATE TABLE IF NOT EXISTS password_resets (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  attempts INT DEFAULT 0,
  used TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pr_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. DEMO BOOKINGS
CREATE TABLE IF NOT EXISTS demo_bookings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slot_id BIGINT UNSIGNED NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  tutor_id BIGINT UNSIGNED NOT NULL,
  request_id BIGINT UNSIGNED NULL,
  booking_date DATE NULL,
  start_time TIME NULL,
  end_time TIME NULL,
  status ENUM('pending','confirmed','completed','cancelled') DEFAULT 'pending',
  student_notes TEXT NULL,
  tutor_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_db_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_db_tutor FOREIGN KEY (tutor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 29. TUTOR AVAILABILITY SLOTS
CREATE TABLE IF NOT EXISTS tutor_availability_slots (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tutor_id BIGINT UNSIGNED NOT NULL,
  slot_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_demo_slot TINYINT(1) DEFAULT 1,
  status ENUM('available','booked','cancelled') DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tutor_slot (tutor_id, slot_date, start_time, end_time),
  CONSTRAINT fk_slots_tutor FOREIGN KEY (tutor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 30. QA ENTRIES
CREATE TABLE IF NOT EXISTS qa_entries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(100) NOT NULL,
  subject_id BIGINT UNSIGNED NULL,
  chapter_id BIGINT UNSIGNED NULL,
  topic VARCHAR(190) NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  image_url VARCHAR(1000) NULL,
  is_published TINYINT(1) DEFAULT 1,
  display_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 31. QA BOOKMARKS
CREATE TABLE IF NOT EXISTS qa_bookmarks (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  qa_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_qa (user_id, qa_id),
  CONSTRAINT fk_qab_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 32. REFERRALS
CREATE TABLE IF NOT EXISTS referrals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  referrer_id BIGINT UNSIGNED NOT NULL,
  referred_user_id BIGINT UNSIGNED NOT NULL,
  referral_code VARCHAR(50) NOT NULL,
  reward_status VARCHAR(50) DEFAULT 'DISABLED',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ref_referrer FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS=1;
