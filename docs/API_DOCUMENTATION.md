# CetBuddy Centralized API Documentation
**EAPCET (AP & TS) Preparation Platform API**

Base URL: `http://localhost:5000/api`

---

## 1. Authentication Endpoints (`/api/auth`)

### 1.1 Student Registration
- **POST** `/api/auth/student/signup`
- **Body:**
  ```json
  {
    "email": "student@cetbuddy.com",
    "password": "Student@123",
    "full_name": "Rohit Kumar",
    "phone": "+91 9848022338",
    "state_preference": "AP",
    "target_year": 2025
  }
  ```
- **Response:** `201 Created` with JWT token and student profile.

### 1.2 Student Login
- **POST** `/api/auth/student/login`
- **Body:**
  ```json
  {
    "email": "student@cetbuddy.com",
    "password": "Student@123"
  }
  ```
- **Response:** `200 OK` with JWT token and user info.

### 1.3 Tutor Registration
- **POST** `/api/auth/tutor/signup`
- **Body:**
  ```json
  {
    "email": "kavya@cetbuddy.com",
    "password": "Tutor@123",
    "full_name": "Dr. Kavya R",
    "phone": "+91 9988776655",
    "qualification": "Ph.D in Physics",
    "subjects": "Physics, Mathematics",
    "experience_years": 8,
    "aadhaar_pan_number": "5481 9283 4819",
    "id_proof_url": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f"
  }
  ```
- **Response:** `201 Created` (verification status: `PENDING`).

### 1.4 Tutor Login
- **POST** `/api/auth/tutor/login`
- **Body:**
  ```json
  {
    "email": "tutor@cetbuddy.com",
    "password": "Tutor@123"
  }
  ```

### 1.5 Teacher Login / Invitation Activation
- **POST** `/api/auth/teacher/login`
- **Body with Invite Code:**
  ```json
  {
    "invite_code": "INV-A1B2C3D4",
    "password": "Teacher@123"
  }
  ```

### 1.6 Admin Login
- **POST** `/api/auth/admin/login`
- **Body:**
  ```json
  {
    "email": "admin@cetbuddy.com",
    "password": "Admin@123"
  }
  ```

### 1.7 Current User Profile
- **GET** `/api/auth/me`
- **Headers:** `Authorization: Bearer <token>`
- **Response:** User data, profile, active subscription status.

---

## 2. Home Tab Endpoints (`/api/home`)

### 2.1 Previous Question Papers
- **GET** `/api/home/previous-papers?state=AP&year=2024&shift=Shift+1`
- **Response:**
  ```json
  {
    "success": true,
    "count": 3,
    "papers": [
      {
        "id": "paper_ap_2024_s1",
        "state": "AP",
        "exam_name": "AP EAPCET 2024 (Engineering MPC)",
        "year": 2024,
        "shift": "Shift 1 (Forenoon)",
        "pdf_url": "/uploads/papers/ap_eapcet_2024_shift1.pdf",
        "answer_key_status": "OFFICIAL_KEY_ATTACHED"
      }
    ]
  }
  ```

### 2.2 Formula Bank
- **GET** `/api/home/formulas?subject_id=sub_math`
- **Response:** Formulas list with LaTeX equation notation, English & Telugu explanations, and variables.

### 2.3 Study Materials
- **GET** `/api/home/study-materials?subject_id=sub_phy`
- **Response:** Subject-wise revision notes and downloadable PDFs.

### 2.4 Government Updates
- **GET** `/api/home/government-updates`
- **Response:** Official EAPCET notifications, application notices, and schedules.

---

## 3. Examination Engine (`/api/tests`)

### 3.1 List Tests
- **GET** `/api/tests?category=MOCK` (Categories: `MOCK`, `PRACTICE`, `DAILY`, `QUIZ`)

### 3.2 Start or Resume Test
- **POST** `/api/tests/:id/start`
- **Headers:** `Authorization: Bearer <token>`
- **Features:** Checks server-authoritative remaining time; returns questions and any already-saved answers.

### 3.3 Auto-Save Answer
- **POST** `/api/tests/attempts/:attemptId/save-answer`
- **Body:**
  ```json
  {
    "question_id": "q_m_1",
    "selected_option": "A",
    "is_marked_for_review": false,
    "current_question_index": 2
  }
  ```

### 3.4 Submit Test
- **POST** `/api/tests/attempts/:attemptId/submit`
- **Response:** Total score, correct count, wrong count, accuracy percentage.

### 3.5 Results and Step-by-Step Solutions
- **GET** `/api/tests/attempts/:attemptId/results`
- **Response:** Detailed review of every question with student answer, correct answer, and explanations in English and Telugu.

---

## 4. Institute & Proctoring (`/api/institute`)

### 4.1 Lookup Exam by Code
- **GET** `/api/institute/exams/code/:code` (e.g. `/api/institute/exams/code/EAP789`)

### 4.2 Join Exam
- **POST** `/api/institute/exams/join`
- **Body:** `{"exam_code": "EAP789"}`

### 4.3 3-Strike Proctoring Violation Tracking
- **POST** `/api/institute/exams/violations`
- **Body:**
  ```json
  {
    "participant_id": "ep_12345",
    "exam_id": "ie_1",
    "violation_type": "APP_SWITCH",
    "details": "User navigated away from CetBuddy application"
  }
  ```
- **Policy:**
  - Strike 1: Warning recorded (`FIRST_WARNING`)
  - Strike 2: Final Warning (`FINAL_WARNING`)
  - Strike 3: Auto-submits exam (`AUTO_SUBMITTED_VIOLATION`)

---

## 5. Tutor Discovery & Messaging (`/api/tutor`)

### 5.1 Browse Tutors
- **GET** `/api/tutors?subject=Physics&mode=ONLINE`

### 5.2 Submit Tutor Request
- **POST** `/api/tutors/:id/request`
- **Rule:** Contact details remain securely locked until tutor accepts request.

### 5.3 Tutor Responds to Request
- **POST** `/api/tutor/requests/:id/respond`
- **Body:** `{"action": "ACCEPT"}` -> Unlocks contact details with audit log.

### 5.4 In-App Messages
- **GET** `/api/tutor/conversations/:id/messages`
- **POST** `/api/tutor/conversations/:id/messages` (`{"message_text": "Hello!"}`)

---

## 6. Payments & Razorpay Integration (`/api/payments`)

### 6.1 Subscription Plans
- **GET** `/api/payments/plans`
- **Plans:**
  - Student 3 Months: ₹199
  - Student 12 Months: ₹299
  - Tutor 12 Months: ₹499

### 6.2 Create Order
- **POST** `/api/payments/create-order`
- **Body:** `{"plan_id": "plan_student_12m"}`

### 6.3 Verify Payment Signature
- **POST** `/api/payments/verify`
- **Body:**
  ```json
  {
    "razorpay_order_id": "order_xxx",
    "razorpay_payment_id": "pay_xxx",
    "razorpay_signature": "hmac_signature",
    "plan_id": "plan_student_12m"
  }
  ```

