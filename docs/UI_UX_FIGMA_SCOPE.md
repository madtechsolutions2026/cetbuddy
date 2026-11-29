# CetBuddy Mobile App — UI/UX and Figma Scope

## 1. Purpose

This brief is for the UI/UX designer preparing the mobile app in Figma. It describes the current product, the expected role-based screen flows, and the design handoff. The repository has an existing React Native app; use it as product context, not as proof that every listed flow is complete or production-ready.

## 2. Product overview

CetBuddy supports AP and Telangana EAPCET MPC students with study resources, practice tests, results, and access to tutors. Teachers can manage institute exams, while tutors can manage their profile, availability, requests, bookings, and chats.

### Mobile user roles

1. **Student** — primary app audience.
2. **Tutor** — tutor marketplace and tutor workspace.
3. **Institute teacher** — create and manage institute exams and review participation.
4. **Admin** — not a mobile workflow; direct administrators to the web admin portal.

### Primary student navigation

Five persistent bottom tabs:

1. **Home**
2. **Tests**
3. **Institute**
4. **Find Tutor**
5. **Profile**

Tutor and teacher accounts enter role-specific workspaces rather than the student tab layout.

## 3. Screen inventory and design scope

### A. Shared entry and account access

- Splash / welcome screen
- Choose login or create account
- Role selection
- Student login
- Student registration
- Tutor login
- Tutor application / registration
- Teacher login
- Forgot password and reset-password states
- Loading, invalid input, server/network error, and success states
- Admin-on-mobile notice with sign-out action

Role selection differs by intent: registration offers Student and Tutor; login also offers Institute Teacher.

### B. Student: Home

- Personalized greeting and exam countdown
- Continue learning / recent activity
- Daily streak and progress
- Shortcuts to tests and study content
- Previous papers
- Formula bank
- Study materials
- Government updates
- Notifications
- Q&A / concept explanations
- Tutor and institute exam entry points where surfaced

### C. Student: Tests

- Test category selection: Mock, Previous Year, Practice, Daily, Quiz
- AP / TS selection and available filters
- Test list cards with duration, question count, availability, and progress
- Chapter / subject selection for practice
- Test instructions and start confirmation
- Resume an in-progress attempt
- Test runner:
  - question and answer options
  - previous / next
  - question palette
  - mark for review
  - timer
  - save / submission progress
  - leave-test confirmation
  - timeout and auto-submit state
- Result summary
- Subject / chapter breakdown
- Review answers and explanations
- Retry / return to tests

### D. Student: Institute

- Join exam using an exam code
- Code validation and exam details
- Pre-exam instructions / readiness
- Proctored exam runner
- Focus-loss / app-switch warning states, including strike count
- Submission and result state
- Clear exit and reconnect/error handling

### E. Student: Find Tutor

- Tutor browse list
- Search, sort, and filter
- Tutor profile and qualifications
- Subject, language, location, availability, and teaching mode details
- Request tutor / book a demo flow
- Student booking list and booking status
- Contact details locked until the applicable approval state
- In-app conversation list or entry point
- Chat screen
- Subscription/access-required state where applicable

### F. Student: Profile and progress

- Student profile and edit profile
- AP / TS exam preference
- Performance analytics
- Attempt history and scorecard
- Strong / weak topics
- Wrong-question revision
- Unattempted-question revision
- Saved bookmarks
- Subscription / upgrade entry point
- Notifications / preferences
- Sign out and confirmation

### G. Student content screens

- Previous papers: state/year/shift filters, paper details, PDF viewing, download/share, start as a test if supported
- Formula bank: subject/chapter browsing, formula detail, bookmark
- Study materials: subject/chapter browsing, material detail, PDF viewing/download
- Government updates: list and update detail
- Notifications: read/unread states and empty state
- Q&A: browse/search questions and view explanations

### H. Tutor workspace

- Tutor home/dashboard
- Profile and verification/application status
- Availability and demo-slot management
- Incoming tutor requests
- Accept/reject request and contact disclosure state
- Demo bookings and booking detail
- Chat/conversation
- Subscription/access status where applicable
- Notifications and sign out

### I. Teacher workspace

- Teacher dashboard / exam list
- Create exam: title, subject/state, schedule, duration, code, instructions
- Add questions manually or import question data, with validation and preview
- Exam-created confirmation and shareable join code
- Edit exam / view questions
- Participants and results
- Leaderboard or result details
- Proctoring violations / audit detail
- Notifications and sign out

## 4. Core user flows

### Flow 1 — Student onboarding and first test

`Splash → Create account → Choose Student → Student registration → Home → Tests → Choose category/state → Test details/instructions → Start test → Answer questions → Submit → Result`

Include validation, loading, duplicate account, network failure, and successful registration states.

### Flow 2 — Returning student resumes a test

`Splash → Login → Choose Student → Home/Tests → In-progress test → Resume → Continue answering → Submit or timeout → Result`

Make saved answers, remaining time, current question, and review flags visually clear.

### Flow 3 — Student studies from content

`Home → Previous Papers / Formula Bank / Study Materials → Filter or browse → Content detail/PDF viewer → Bookmark, download, or share → Return to content`

Design empty results, unavailable files, download progress, and retry states.

### Flow 4 — Student joins an institute exam

`Institute tab → Enter code → Validate code → Review exam details/instructions → Join → Proctored exam → Warning states if app focus is lost → Submit/auto-submit → Result`

Do not make warnings depend on color alone; clearly communicate the consequence and remaining strikes.

### Flow 5 — Student finds and contacts a tutor

`Find Tutor → Search/filter → Tutor profile → Request tutor or book demo → Confirmation → Booking status → Chat after access is available`

Show exactly when contact details are hidden and what action unlocks them.

### Flow 6 — Tutor responds to a request

`Tutor login/application → Tutor dashboard → Incoming request → Review student request → Accept/reject → Contact disclosure state → Chat or booking follow-up`

Include pending, accepted, rejected, and empty-list states.

### Flow 7 — Teacher creates and runs an exam

`Teacher login → Exam dashboard → Create exam → Configure details → Add/import questions → Preview and validate → Publish/create → Confirmation with join code → Monitor participation → Review results and violations`

## 5. Required UI states and interaction behavior

For each data-driven screen, design:

- Initial loading / skeleton
- Populated state
- Empty state with a clear next action
- Error state with retry
- Offline / connection-lost state where appropriate
- Form validation and disabled-submit state
- Success confirmation
- Destructive-action confirmation
- Permission or subscription gate where relevant

For test-taking and proctoring screens, also include:

- Answer selected / unanswered / marked for review
- Answer saving / saved / save failed
- Low-time and timer-expired states
- Leave-test confirmation
- Submission in progress / submitted
- Reconnect or resume after interruption

## 6. Figma file organization and expected deliverables

Suggested Figma pages:

1. `00 — Cover & Product Map`
2. `01 — Foundations` (color, type, spacing, icons, components)
3. `02 — Entry & Auth`
4. `03 — Student`
5. `04 — Tutor`
6. `05 — Teacher & Institute`
7. `06 — Prototype Flows`
8. `07 — Handoff Notes`

Deliver:

- Low-fidelity flow/wireframe before detailed UI
- High-fidelity mobile screens for agreed scope
- Reusable components and variants
- Clickable prototypes for the seven core flows above
- Form, modal, toast, loading, empty, error, and confirmation patterns
- Developer handoff with spacing, typography, colors, assets, and interaction notes
- Frame labels that identify role, screen, and state (for example `Student / Test Runner / Answer Saved`)

## 7. Design constraints and guidance

- Design for small Android phones first; confirm target devices and iOS support with the client.
- Use safe areas and account for Android system navigation/status bars.
- Keep bottom-tab navigation consistent across student screens; show the selected tab.
- Preserve back navigation and confirmation before leaving an active test.
- Support long content, keyboard-open forms, and scrollable screens.
- Use accessible contrast, readable type, touch targets, and labels that do not rely on icons alone.
- The existing app uses a light interface with blue as the primary accent, slate neutrals, rounded cards, and Lucide-style icons. The designer may refine this into a coherent design system rather than copying every current screen.
- Support English initially; confirm whether Telugu localization is in the first release and allow for longer translated labels.

## 8. Suggested prioritization

### Release-critical design

1. Entry, role selection, authentication, and password recovery
2. Student Home and primary navigation
3. Tests list, instructions, test runner, submission, and results
4. Core study content browsing and PDF viewing
5. Student profile and basic progress
6. Teacher exam creation/join flow if institute exams are part of launch

### Follow-up, subject to client confirmation

- Tutor booking, messaging, and tutor subscription
- Advanced analytics and revision banks
- Push notification preferences and announcement detail
- Payment / subscription checkout
- Extended teacher proctoring and reporting tools

## 9. Product questions to confirm before finalizing screens

1. Which user roles and features are included in the first public release?
2. Is teacher login open, invitation-only, or provisioned by an administrator?
3. Is tutor signup open, or does it require verification before workspace access?
4. Are subscriptions and payments active at launch, and which actions are free?
5. Is Telugu required at launch, and which screens/content need translation?
6. What are the exact exam rules: duration, question count, negative marking, resume behavior, and proctoring policy?
7. What contact information may students and tutors see at each request/booking status?
8. What devices and minimum OS versions must be supported?
9. Should the mobile app support offline access to downloaded papers/materials?
10. Which test accounts, sample content, and final brand assets will be provided?

## 10. Notes for the designer

- This is a scope and flow brief, not a claim that every feature currently works.
- Several screens and duplicated files exist in the codebase; use the product flows here as the design source of truth and flag scope conflicts rather than reproducing duplicate implementations.
- Confirm MVP and open product rules with the client before polishing every screen.
- Do not use real student personal information in Figma examples; use fictional sample data.
