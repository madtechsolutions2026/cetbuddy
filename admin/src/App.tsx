import React, { useState, useEffect } from 'react';
import { Sidebar, Header } from './components/common';
import {
  Dashboard,
  Students,
  Tutors,
  Teachers,
  QuestionBank,
  TestsExams,
  PreviousPapers,
  Formulas,
  StudyMaterials,
  GovtUpdates,
  Subscriptions,
  Referrals,
  Reports,
  Settings,
  Login,
  DemoBookings,
  QAManagement,
  Announcements
} from './pages';
import { adminFetch, setAdminUnauthorizedHandler } from './api';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('cetbuddy_admin_token'));
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [adminUser, setAdminUser] = useState<any>(null);
  const [verifyingSession, setVerifyingSession] = useState<boolean>(Boolean(localStorage.getItem('cetbuddy_admin_token')));
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const handleLogout = (notice?: string) => {
    localStorage.removeItem('cetbuddy_admin_token');
    localStorage.removeItem('cetbuddy_admin_user');
    setToken(null);
    setAdminUser(null);
    setVerifyingSession(false);
    setSessionNotice(typeof notice === 'string' ? notice : null);
  };

  useEffect(() => {
    const onUnauthorized = (reason?: string) => {
      handleLogout(reason || 'Your admin session expired. Please sign in again.');
    };
    setAdminUnauthorizedHandler(onUnauthorized);

    const onCustomEvent = (e: Event) => {
      const customMsg = (e as CustomEvent)?.detail?.message;
      handleLogout(customMsg || 'Your admin session expired. Please sign in again.');
    };
    window.addEventListener('cetbuddy:admin_unauthorized', onCustomEvent);

    return () => {
      setAdminUnauthorizedHandler(null);
      window.removeEventListener('cetbuddy:admin_unauthorized', onCustomEvent);
    };
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem('cetbuddy_admin_token');
    if (!savedToken) {
      setVerifyingSession(false);
      return;
    }

    const savedUser = localStorage.getItem('cetbuddy_admin_user');
    if (savedUser) {
      try {
        setAdminUser(JSON.parse(savedUser));
      } catch (e) {}
    }

    setVerifyingSession(true);
    adminFetch('/api/auth/me')
      .then((res) => {
        if (!res?.user || String(res.user.role).toLowerCase() !== 'admin') {
          handleLogout('Admin privileges are required. Please sign in with an administrator account.');
          return;
        }
        setAdminUser(res.user);
        localStorage.setItem('cetbuddy_admin_user', JSON.stringify(res.user));
      })
      .catch(() => {
        // adminFetch's unauthorized handler clears stale/expired token cleanly
      })
      .finally(() => setVerifyingSession(false));
  }, [token]);

  if (verifyingSession) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl px-8 py-6 shadow-xl text-center space-y-2">
          <div className="w-8 h-8 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-slate-700">Verifying admin session...</p>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <Login
        sessionMessage={sessionNotice}
        onLoginSuccess={(tok, user) => {
          setSessionNotice(null);
          setToken(tok);
          setAdminUser(user);
        }}
      />
    );
  }

  const tabTitles: Record<string, string> = {
    dashboard: 'Platform Overview & Dashboard',
    students: 'Student Management & Analytics',
    tutors: 'Tutor Verification & Directory',
    demos: 'Tutor Demo Bookings & Monitoring',
    teachers: 'Teacher & Partner Institute Management',
    questions: 'EAPCET Central Question Bank',
    tests: 'Tests, Mocks & Quizzes Management',
    papers: 'AP & TS Previous Question Papers',
    formulas: 'Formula Bank (Maths, Physics, Chemistry)',
    materials: 'Subject Notes & Study Materials',
    qa: 'Q&A Repository (Basic Concepts & Explanations)',
    updates: 'Government Notifications & Updates',
    announcements: 'Push Notifications & Announcements Broadcast',
    subscriptions: 'Subscriptions & Payments (Razorpay)',
    referrals: 'Referral & Offers Management (Promo Codes)',
    reports: 'Reports & Performance Analytics',
    settings: 'Security & System Settings',
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Fixed Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={() => handleLogout()}
      />

      {/* Main Content Area */}
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <Header
          title={tabTitles[activeTab] || 'Admin Console'}
          adminName={adminUser?.full_name || 'Admin'}
        />

        <main className="flex-1 p-8">
          {activeTab === 'dashboard' && <Dashboard onNavigate={setActiveTab} />}
          {activeTab === 'students' && <Students />}
          {activeTab === 'tutors' && <Tutors />}
          {activeTab === 'demos' && <DemoBookings />}
          {activeTab === 'teachers' && <Teachers />}
          {activeTab === 'questions' && <QuestionBank />}
          {activeTab === 'tests' && <TestsExams />}
          {activeTab === 'papers' && <PreviousPapers />}
          {activeTab === 'formulas' && <Formulas />}
          {activeTab === 'materials' && <StudyMaterials />}
          {activeTab === 'qa' && <QAManagement />}
          {activeTab === 'updates' && <GovtUpdates />}
          {activeTab === 'announcements' && <Announcements />}
          {activeTab === 'subscriptions' && <Subscriptions />}
          {activeTab === 'referrals' && <Referrals />}
          {activeTab === 'reports' && <Reports />}
          {activeTab === 'settings' && <Settings />}
        </main>
      </div>
    </div>
  );
}

