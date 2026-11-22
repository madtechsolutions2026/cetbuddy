export type UserRole = 'STUDENT' | 'TUTOR' | 'TEACHER' | 'ADMIN';

export interface User {
  id: number | string;
  email: string;
  full_name: string;
  name?: string;
  role: UserRole;
  phone?: string | null;
  class_year?: string | null;
  state?: string | null;
  district?: string | null;
  state_exam?: string | null;
  avatar_url?: string | null;
  profile?: any;
  tutor_profile?: any;
  institute?: any;
  institute_name?: string | null;
  teacher_status?: string | null;
  qualification?: string | null;
  subjects_taught?: string | null;
  active_subscription?: any;
  verification_status?: string;
}

export interface Question {
  id: number | string;
  subject_id: number | string;
  chapter_id?: number | string | null;
  topic?: string | null;
  question_text: string;
  question_text_te?: string;
  image_url?: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option?: 'A' | 'B' | 'C' | 'D';
  explanation?: string;
  difficulty?: string;
  source_year?: number | null;
  subject_name?: string;
  chapter_name?: string;
  student_selected_option?: string | null;
  user_selected?: string | null;
  is_correct?: boolean;
  is_marked_for_review?: boolean;
}

export interface MockTest {
  id: number | string;
  title: string;
  description?: string;
  category: 'MOCK' | 'PRACTICE' | 'DAILY' | 'QUIZ' | 'PREVIOUS_PAPER';
  duration_minutes: number;
  total_questions: number;
  total_marks: number;
  negative_marks: number;
  instructions?: string;
  scheduled_date?: string | null;
  source_paper_id?: string | null;
  active_attempt_id?: number | null;
}

export interface PreviousPaper {
  id: number | string;
  paper_id?: string;
  paper_code?: string;
  state: 'AP' | 'TG' | 'TS';
  state_label?: string;
  exam_name: string;
  year: number;
  stream?: string;
  exam_type?: string;
  subject?: string;
  description?: string;
  exam_date?: string;
  shift?: string;
  session?: string;
  medium?: string;
  page_count?: number;
  file_size_mb?: number;
  total_questions?: number;
  pdf_url: string;
  download_url?: string;
  answer_key_url?: string | null;
  watermarked_url?: string;
  mock_test_id?: number | null;
}

export interface Formula {
  id: number | string;
  subject_id: number | string;
  chapter_id?: number | string | null;
  topic?: string | null;
  state_exam?: string | null;
  title: string;
  title_te?: string | null;
  formula_latex?: string;
  notation_latex?: string;
  image_url?: string | null;
  pdf_url?: string | null;
  file_url?: string | null;
  file_size?: string | null;
  download_count?: number;
  description?: string;
  explanation?: string;
  explanation_te?: string | null;
  subject_name?: string;
  chapter_name?: string;
  examples?: string;
  is_bookmarked?: boolean;
}

export interface StudyMaterial {
  id: number | string;
  subject_id?: number | string | null;
  chapter_id?: number | string | null;
  topic?: string | null;
  state_exam?: string | null;
  title: string;
  description?: string;
  file_url: string;
  file_type?: string;
  material_type?: string;
  file_size_label?: string;
  language?: string;
  download_count?: number;
  subject_name?: string;
  chapter_name?: string;
}

export interface GovernmentUpdate {
  id: number | string;
  title: string;
  summary?: string;
  description?: string;
  category?: string;
  state_exam?: string;
  date?: string;
  published_on?: string;
  source_name?: string;
  source_url?: string;
  official_url?: string;
}

export type GovtUpdate = GovernmentUpdate;

export interface TutorSlot {
  id: number;
  tutor_id?: number;
  slot_date: string;
  start_time: string;
  end_time: string;
  is_demo_slot: boolean | number;
  status: 'available' | 'booked' | 'cancelled';
  booking_id?: number | null;
  booking_status?: string | null;
  booked_student_name?: string | null;
}

export interface TutorProfile {
  id: number | string;
  user_id: number | string;
  full_name: string;
  photo_url?: string | null;
  avatar_url?: string | null;
  headline?: string;
  bio?: string;
  introduction?: string;
  qualification: string;
  college_university?: string | null;
  experience_years: number;
  gender?: string | null;
  subjects: string;
  subjects_list?: string[];
  classes_taught?: string;
  classes_taught_list?: string[];
  categories?: string;
  categories_list?: string[];
  boards_taught?: string;
  boards_taught_list?: string[];
  competitive_exams?: string;
  competitive_exams_list?: string[];
  languages?: string;
  languages_list?: string[];
  teaching_mode: 'ONLINE' | 'OFFLINE' | 'BOTH';
  state?: string | null;
  district?: string | null;
  location?: string;
  teaching_locations?: string;
  availability?: string;
  available_days?: string[];
  available_time_slots?: string[];
  demo_available?: boolean;
  available_slots_count?: number;
  available_slots?: TutorSlot[];
  expected_monthly_fee?: number;
  verification_status?: string;
}

export interface DemoBooking {
  id: number;
  slot_id?: number | null;
  student_id: number;
  tutor_id: number;
  tutor_name?: string;
  student_name?: string;
  student_email?: string;
  student_phone?: string;
  student_class_year?: string;
  subject: string;
  class_level: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  notes?: string;
  status:
    | 'PENDING'
    | 'ACCEPTED'
    | 'REJECTED'
    | 'RESCHEDULE_REQUESTED'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'DEMO_SUCCESSFUL'
    | 'DEMO_FAILED';
  proposed_date?: string | null;
  proposed_start_time?: string | null;
  proposed_end_time?: string | null;
  reschedule_note?: string | null;
  demo_result: 'PENDING' | 'DEMO_SUCCESSFUL' | 'DEMO_FAILED';
  tutor_remarks?: string | null;
  student_feedback_result?: 'PENDING' | 'SUCCESSFUL' | 'NOT_SUCCESSFUL' | null;
  student_rating?: number | null;
  student_remarks?: string | null;
  feedback_submitted_at?: string | null;
  created_at?: string;
}

export interface AppNotification {
  id: number | string;
  user_id?: number | null;
  title: string;
  body?: string | null;
  message?: string | null;
  type?: string | null;
  reference_id?: number | string | null;
  is_read?: boolean | number;
  read_at?: string | null;
  created_at?: string;
}

export interface InstituteExam {
  id: number | string;
  title: string;
  description?: string;
  instructions?: string;
  join_code: string;
  exam_code?: string;
  institute_name?: string;
  teacher_name?: string;
  duration_minutes: number;
  total_questions?: number;
  subject?: string;
  total_marks?: number;
  starts_at?: string;
  ends_at?: string;
  status?: string;
}

export interface SubjectBreakdown {
  subject_id?: number | string;
  subject_name: string;
  total_questions: number;
  attempted_questions?: number;
  attempted_count?: number;
  correct_answers?: number;
  correct_count?: number;
  incorrect_answers?: number;
  wrong_count?: number;
  unanswered_questions?: number;
  unanswered_count?: number;
  marks_obtained?: number;
  accuracy_percentage: number;
  time_spent_seconds?: number;
  classification?: string;
}
