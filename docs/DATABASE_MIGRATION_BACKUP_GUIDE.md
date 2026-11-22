# CetBuddy Database Migration & Backup Guide (`eapcet`)

## 1. Pre-Migration Backup (Always Run First)

Create a timestamped full SQL backup of the `eapcet` database before running any migration:

```powershell
# Windows PowerShell (will prompt for MySQL password securely)
mysqldump -u eapcet_user -p --single-transaction --routines --triggers --databases eapcet > eapcet_backup_$(Get-Date -Format yyyyMMdd_HHmmss).sql
```

Or with MySQL Workbench:
1. Open **Server -> Data Export**.
2. Select schema `eapcet` and all tables.
3. Choose **Export to Self-Contained File** and click **Start Export**.

## 2. Restore From Backup (If Needed)

```powershell
mysql -u eapcet_user -p eapcet < eapcet_backup_YYYYMMDD_HHMMSS.sql
```

## 3. Run Non-Destructive Incremental Migration

The migration script (`backend/src/db/migrate.js`) checks `information_schema` before adding any column, index, or table. It **never drops tables or deletes existing records**.

```powershell
cd backend
npm run migrate
```

### Summary of Changes Applied by `migrate.js`
- **Extended Existing Tables:**
  - `users`: `phone`, `class_year`, `state`, `district`, `avatar_url`, `is_active`, `reset_token_hash`, `reset_token_expires_at`
  - `tutor_profiles`: `college_university`, `gender`, `classes_taught`, `state`, `district`, `available_days`, `available_time_slots`, `demo_available`
  - `mock_tests`: `category`, `description`, `instructions`, `total_marks`, `negative_marks`, `subject_id`, `chapter_id`, `scheduled_date`, `source_paper_id`
  - `mock_test_attempts`: `time_taken_seconds`, `total_questions`, `attempted_count`, `current_question_index`, `subject_breakdown`
  - `mock_test_attempt_answers`: `is_marked_for_review`, `time_spent_seconds`
  - `results`: expanded `source_type` enum (`mock_test`, `institute_exam`, `practice_test`, `daily_test`, `quiz`, `previous_paper`), added `attempt_id`, `total_questions`, `attempted_count`, `accuracy_percentage`, `time_taken_seconds`, `subject_breakdown`; replaced single-per-test unique constraint with per-attempt uniqueness so test history is preserved
  - `institute_exams`: `description`, `instructions`, `total_marks`, `ends_at`
  - `exam_participants`: `deadline_at`, `time_taken_seconds`, `correct_count`, `wrong_count`, `unanswered_count`, `violation_count`, `auto_submitted`
  - `study_materials`: `language`, `download_count`, `updated_at`
  - `government_updates`: `category`, `updated_at`
  - `notifications`: `type`, `reference_id`, `is_read`
- **Added Missing Feature Tables:**
  - `tutor_availability_slots` & `demo_bookings` (slot-level locking, double-booking prevention, full demo approval/evaluation lifecycle)
  - `attempt_subject_results` & `student_chapter_performance` (MySQL-persisted subject & chapter performance analytics)
  - `previous_papers` (DB-backed papers + answer keys synced with Admin Portal and `papers_index.json`)
  - `formulas` & `formula_bookmarks` (DB-backed bilingual formulas synced with Admin Portal)
  - `tutor_messages` (DB-persisted in-app messaging replacing ephemeral in-memory map)
- **Idempotent Baseline Data Seeding (Only If Missing):**
  - Imports all 52 verified AP/TS papers from `papers_index.json` into `previous_papers`
  - Seeds standard MPC chapters, curated EAPCET questions across Mathematics/Physics/Chemistry, formulas, study materials, government updates, and categorized tests (`MOCK`, `PRACTICE`, `DAILY`, `QUIZ`, `PREVIOUS_PAPER`) without touching any existing rows.
