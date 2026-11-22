# CetBuddy – Centralized EAPCET Preparation Platform (AP & TS)

> **Your EAPCET Preparation Partner (AP & TS EAPCET MPC)**  
> Complete, scalable, and secure educational ecosystem for Telangana and Andhra Pradesh EAPCET examinations.

---

## Architecture Overview

CetBuddy provides **one centralized ecosystem** managed through a central Admin Web Portal:

1. **One Cross-Platform Mobile Application**: React Native + Expo + TypeScript (Android & iOS).
2. **Student & Tutor in One App**: Role-based access and permissions inside a single application.
3. **One Responsive Admin Web Portal**: React + TypeScript + Vite + Tailwind CSS.
4. **One Shared Backend**: Node.js + Express.js + REST API.
5. **One Centralized MySQL Database**: Normalized 36-table relational schema (`schema.mysql.sql`) with automatic zero-config fallback.

---

## Key Modules & Specifications

### 1. Mobile Application (5 Bottom Navigation Tabs)
- **Home**:
  - Previous Question Papers (AP & TS EAPCET, Engineering/MPC, Shift 1 & 2, PDF viewer, official answer keys)
  - Formula Bank (Maths, Physics, Chemistry, chapter-wise, LaTeX formatted notations, English & Telugu explanations, bookmarks)
  - Study Materials (Subject-wise chapter notes, downloadable PDFs)
  - Government Updates (Official EAPCET schedules, hall-ticket announcements, counselling updates, push notifications)
- **Tests**:
  - Mock Tests (Full-length 160-question EAPCET examinations)
  - Practice Tests (Chapter & topic-wise)
  - Daily Tests (Scheduled daily challenge sets)
  - Quizzes (Timed speed quizzes)
  - **Common Test Engine**: 4-option MCQs, previous/next, mark for review, question palette, server-authoritative timer, real-time auto-saving of answers, **Resume Test Functionality**, auto-submission on timeout, and detailed results with step-by-step bilingual explanations.
- **Institute**:
  - Student Mode: "Join Exam" with 6-character code (e.g., `EAP789`), **3-Strike Proctoring Policy** (focus loss / app-switch tracking; Strike 1 warning, Strike 2 final warning, Strike 3 auto-submission).
  - Teacher Mode: Create examinations, manage scheduled tests, live student participation, rank lists, and results export.
- **Tutor**:
  - Student Mode: Tutor discovery, subject filters (Maths, Physics, Chemistry), tutor profiles with ratings and qualifications, request tutor form.
  - **Contact Disclosure Privacy Rule**: Student contact details are strictly hidden until the tutor reviews and accepts the request, with audit logging.
  - In-App Messaging: Real-time student-to-tutor chat and demo class scheduling.
  - Tutor Dashboard: Incoming requests, accept/reject actions, availability management, ₹499/year subscription.
- **Profile**:
  - Student profile, state preference (AP/TS), active subscription badge.
  - **Performance Analytics**: Attempted, Correct, Wrong, Unattempted counts, Circular Accuracy gauge, strong & weak chapters.
  - Dedicated revision banks: **Wrong Questions** (with retry & explanations), **Unattempted Questions**, and **Saved Bookmarks**.
  - Subscriptions: ₹199 (3 Months) & ₹299 (12 Months) via Razorpay.

### 2. Admin Web Portal
- Centralized management dashboard with real-time KPI metrics (Students, Tutors, Teachers, Subscriptions, Revenue).
- Student Management (search, view profiles, suspend / activate).
- Tutor Management (identity proof document review, Aadhaar/PAN validation, approval/rejection).
- Teacher & Institute Management (generate invitation codes and shareable links).
- Question Bank Management with **Validated Bulk Import** (JSON / CSV with syntax checking, preview, and duplicate detection).
- Previous Paper, Formula Bank, Study Material, and Test Management.
- Government Updates broadcast with push notifications.
- Razorpay Payments & Subscriptions verification with transaction logs.
- One-click CSV / Excel report exports.

---

## Project Structure

```
demo/
├── backend/                  # Node.js + Express centralized API
│   ├── src/
│   │   ├── db/
│   │   │   ├── schema.mysql.sql   # Complete 36-table MySQL DDL schema
│   │   │   ├── db.js              # Database abstraction & connection layer
│   │   │   └── seed.js            # Rich seed data (users, questions, papers, formulas)
│   │   ├── middleware/            # JWT authentication & role-based access control
│   │   ├── routes/                # Auth, Home, Tests, Institute, Tutor, Admin, Payments
│   │   └── server.js              # Server entry point
│   ├── public/uploads/            # Sample PDFs, question papers, and study materials
│   └── package.json
│
├── admin/                    # React + TypeScript + Vite + Tailwind CSS Admin Portal
│   ├── src/
│   │   ├── components/            # Sidebar, Header
│   │   ├── pages/                 # Dashboard, Students, Tutors, Teachers, QuestionBank, Tests, Papers...
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── public/                    # Official CetBuddy logo & student illustrations
│   └── package.json
│
├── mobile/                   # React Native + Expo + TypeScript Mobile App (Android/iOS)
│   ├── assets/images/             # Official high-res logo and student illustrations
│   ├── src/
│   │   ├── context/               # AuthContext (Role-based state, login, logout)
│   │   ├── navigation/            # RootNavigator (5 bottom tabs, sub-screens, modals)
│   │   ├── screens/               # Splash, Auth, Tabs (Home, Tests, Institute, Tutor, Profile), Engines
│   │   └── services/              # REST API Client with offline fallback
│   ├── app.json                   # Expo app configuration (Android package & iOS bundle)
│   └── package.json
│
├── docs/                     # Documentation & Quality Assurance
│   ├── API_DOCUMENTATION.md       # Complete REST API reference
│   ├── SETUP_GUIDE.md             # Local setup instructions
│   ├── TESTING_REPORT.md          # End-to-end verification report
│   ├── DEPLOYMENT_GUIDE.md        # Production deployment instructions
│   └── cetbuddy-ui-flowchart.jpg  # System architecture & UI mockup reference
└── README.md
```

---

## Quickstart

### 1. Start Backend Server
```bash
cd backend
npm install
npm run seed
npm start
```
API runs on `http://localhost:5000/api`.

### 2. Start Admin Web Portal
```bash
cd admin
npm install
npm run dev
```
Admin Portal runs on `http://localhost:3000`.

### 3. Start Mobile Application
```bash
cd mobile
npm install
npx expo start
```
Run on Android Emulator (`a`), iOS Simulator (`i`), or scan QR code via Expo Go app!

---

## Default Login Credentials

| Role | Email | Password | Access / Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@cetbuddy.com` | `Admin@123` | Full Admin Web Portal management |
| **Student** | `student@cetbuddy.com` | `Student@123` | Rohit Kumar (AP EAPCET MPC, Active Plan) |
| **Tutor** | `tutor@cetbuddy.com` | `Tutor@123` | Dr. Kavya R (Approved Tutor, Dashboard, Chat) |
| **Teacher** | `teacher@cetbuddy.com` | `Teacher@123` | Sri Chaitanya Faculty (Create & Proctor Exams) |

