import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
  Alert,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Home, FileCheck2, Building2, GraduationCap, User, Shield, LogOut } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { API } from '../services/api';
import { UserRole } from '../types';

import { SplashScreen } from '../screens/common/SplashScreen';
import { RoleSelectScreen } from '../screens/auth/RoleSelectScreen';
import { StudentLoginScreen } from '../screens/auth/StudentLoginScreen';
import { TutorLoginScreen } from '../screens/auth/TutorLoginScreen';
import { TeacherLoginScreen } from '../screens/auth/TeacherLoginScreen';

import {
  HomeScreen,
  HomeSubScreen,
  TestsScreen,
  ProfileScreen,
  PreviousPapersScreen,
  FormulaBankScreen,
  StudyMaterialsScreen,
  GovtUpdatesScreen,
  NotificationsScreen,
  QAScreen,
  TestRunnerScreen,
  TestResultScreen
} from '../screens/student';

import {
  InstituteScreen,
  TeacherPortalScreen,
  ProctoredExamScreen
} from '../screens/teacher';

import {
  TutorScreen,
  TutorPortalScreen,
  ChatScreen
} from '../screens/tutor';

type AuthStep = 'splash' | 'role_select' | 'student_auth' | 'tutor_auth' | 'teacher_auth';
type StudentTab = 'home' | 'tests' | 'institute' | 'tutor' | 'profile';
type TestCategory = 'MOCK' | 'DAILY' | 'PRACTICE' | 'QUIZ' | 'PREVIOUS_YEAR';

type StudentOverlay =
  | null
  | { type: 'home_sub'; sub: HomeSubScreen }
  | { type: 'test_runner'; testId: number | string }
  | { type: 'test_result'; attemptId: number | string; mode: 'test' | 'exam'; initialResult?: any }
  | { type: 'proctored_exam'; examCode: string }
  | { type: 'chat'; conversationId: number | string; peerName: string };

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, role, loading, user, logout } = useAuth();

  // Unauthenticated Auth Flow State
  const [authStep, setAuthStep] = useState<AuthStep>('splash');
  const [authIntent, setAuthIntent] = useState<'login' | 'signup'>('login');

  // Student Role State
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [testsCategory, setTestsCategory] = useState<TestCategory>('MOCK');
  const [overlay, setOverlay] = useState<StudentOverlay>(null);
  const [initialTutorId, setInitialTutorId] = useState<number | string | null>(null);
  const [launchingChapter, setLaunchingChapter] = useState(false);

  // Tutor Role State
  const [tutorChat, setTutorChat] = useState<{ id: number | string; peerName: string } | null>(null);

  // Reset ALL protected state cleanly on logout or unauthenticated transition
  useEffect(() => {
    if (!isAuthenticated) {
      setAuthStep('splash');
      setActiveTab('home');
      setTestsCategory('MOCK');
      setOverlay(null);
      setInitialTutorId(null);
      setTutorChat(null);
    }
  }, [isAuthenticated]);

  // Prevent Back Navigation into protected screens when unauthenticated & cleanly unwind overlays
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isAuthenticated) {
        if (authStep === 'student_auth' || authStep === 'tutor_auth' || authStep === 'teacher_auth') {
          setAuthStep('role_select');
          return true;
        }
        if (authStep === 'role_select') {
          setAuthStep('splash');
          return true;
        }
        return false;
      }

      if (role === 'TUTOR' && tutorChat) {
        setTutorChat(null);
        return true;
      }

      if (role === 'STUDENT' && overlay) {
        if (overlay.type === 'test_runner' || overlay.type === 'proctored_exam') {
          return false; // Child component intercepts with save/leave confirmation
        }
        setOverlay(null);
        return true;
      }

      if (role === 'STUDENT' && activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }

      return false;
    });
    return () => sub.remove();
  }, [isAuthenticated, authStep, role, overlay, activeTab, tutorChat]);

  const handleStartChapterTest = useCallback(async (chapterId: number | string) => {
    if (launchingChapter) return;
    setLaunchingChapter(true);
    try {
      const res = await API.startChapterPractice(chapterId);
      if (res.success && res.test_id) {
        setOverlay({ type: 'test_runner', testId: res.test_id });
      } else {
        Alert.alert('Unavailable', res.message || 'No chapter practice test available.');
      }
    } catch (err: any) {
      Alert.alert('Chapter Practice', err?.message || 'Unable to launch chapter practice right now.');
    } finally {
      setLaunchingChapter(false);
    }
  }, [launchingChapter]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loaderRoot}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loaderText}>Restoring CetBuddy session...</Text>
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------------------
  // 1. UNAUTHENTICATED WELCOME / LOGIN / REGISTRATION FLOW
  // ---------------------------------------------------------------------------
  if (!isAuthenticated) {
    const handleRolePick = (selectedRole: UserRole) => {
      if (selectedRole === 'TUTOR') {
        setAuthStep('tutor_auth');
      } else if (selectedRole === 'TEACHER') {
        setAuthStep('teacher_auth');
      } else {
        setAuthStep('student_auth');
      }
    };

    return (
      <SafeAreaView style={styles.root}>
        {authStep === 'splash' && (
          <SplashScreen
            onLogin={() => {
              setAuthIntent('login');
              setAuthStep('role_select');
            }}
            onCreateAccount={() => {
              setAuthIntent('signup');
              setAuthStep('role_select');
            }}
          />
        )}
        {authStep === 'role_select' && (
          <RoleSelectScreen
            intent={authIntent}
            onBack={() => setAuthStep('splash')}
            onSelectRole={handleRolePick}
          />
        )}
        {authStep === 'student_auth' && (
          <StudentLoginScreen
            initialMode={authIntent}
            onBack={() => setAuthStep('role_select')}
          />
        )}
        {authStep === 'tutor_auth' && (
          <TutorLoginScreen
            initialMode={authIntent}
            onBack={() => setAuthStep('role_select')}
          />
        )}
        {authStep === 'teacher_auth' && (
          <TeacherLoginScreen onBack={() => setAuthStep('role_select')} />
        )}
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. DEDICATED TUTOR INTERFACE (Strict Role Isolation)
  // ---------------------------------------------------------------------------
  if (role === 'TUTOR') {
    return (
      <SafeAreaView style={styles.root}>
        {tutorChat ? (
          <ChatScreen
            conversationId={tutorChat.id}
            peerName={tutorChat.peerName}
            onBack={() => setTutorChat(null)}
          />
        ) : (
          <TutorPortalScreen
            onOpenChat={(id, peerName) => setTutorChat({ id, peerName })}
          />
        )}
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. DEDICATED TEACHER / INSTITUTE INTERFACE
  // ---------------------------------------------------------------------------
  if (role === 'TEACHER') {
    return (
      <SafeAreaView style={styles.root}>
        <TeacherPortalScreen />
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------------------
  // 4. ADMIN MOBILE NOTICE
  // ---------------------------------------------------------------------------
  if (role === 'ADMIN') {
    return (
      <SafeAreaView style={styles.loaderRoot}>
        <Shield size={48} color="#0284c7" />
        <Text style={styles.adminTitle}>Admin Account Signed In</Text>
        <Text style={styles.adminSub}>
          Signed in as {user?.full_name || user?.email}. Please use the CetBuddy Web Admin Portal for content management & monitoring.
        </Text>
        <TouchableOpacity style={styles.adminLogoutBtn} onPress={logout}>
          <LogOut size={16} color="#ffffff" />
          <Text style={styles.adminLogoutText}>Sign Out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------------------
  // 5. STUDENT INTERFACE (5 Tabs: Home, Tests, Institute, Find a Tutor, Profile)
  // ---------------------------------------------------------------------------
  if (overlay) {
    if (overlay.type === 'test_runner') {
      return (
        <SafeAreaView style={styles.root}>
          <TestRunnerScreen
            testId={overlay.testId}
            onFinish={(attemptId) =>
              setOverlay({ type: 'test_result', attemptId, mode: 'test' })
            }
            onExit={() => setOverlay(null)}
          />
        </SafeAreaView>
      );
    }

    if (overlay.type === 'test_result') {
      return (
        <SafeAreaView style={styles.root}>
          <TestResultScreen
            attemptId={overlay.attemptId}
            initialResult={overlay.initialResult}
            mode={overlay.mode}
            onBack={() => setOverlay(null)}
          />
        </SafeAreaView>
      );
    }

    if (overlay.type === 'proctored_exam') {
      return (
        <SafeAreaView style={styles.root}>
          <ProctoredExamScreen
            examCode={overlay.examCode}
            onFinish={(participantId, resultPayload) =>
              setOverlay({
                type: 'test_result',
                attemptId: participantId,
                mode: 'exam',
                initialResult: resultPayload
              })
            }
            onExit={() => setOverlay(null)}
          />
        </SafeAreaView>
      );
    }

    if (overlay.type === 'chat') {
      return (
        <SafeAreaView style={styles.root}>
          <ChatScreen
            conversationId={overlay.conversationId}
            peerName={overlay.peerName}
            onBack={() => setOverlay(null)}
          />
        </SafeAreaView>
      );
    }

    if (overlay.type === 'home_sub') {
      return (
        <SafeAreaView style={styles.root}>
          {overlay.sub === 'previous_papers' && (
            <PreviousPapersScreen
              onBack={() => setOverlay(null)}
              onStartPaperTest={(testId) => setOverlay({ type: 'test_runner', testId })}
            />
          )}
          {overlay.sub === 'formulas' && (
            <FormulaBankScreen onBack={() => setOverlay(null)} />
          )}
          {overlay.sub === 'materials' && (
            <StudyMaterialsScreen onBack={() => setOverlay(null)} />
          )}
          {overlay.sub === 'updates' && (
            <GovtUpdatesScreen onBack={() => setOverlay(null)} />
          )}
          {overlay.sub === 'notifications' && (
            <NotificationsScreen onBack={() => setOverlay(null)} />
          )}
          {overlay.sub === 'qa' && (
            <QAScreen onBack={() => setOverlay(null)} />
          )}
        </SafeAreaView>
      );
    }
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.content}>
        {activeTab === 'home' && (
          <HomeScreen
            onNavigateSub={(sub) => setOverlay({ type: 'home_sub', sub })}
            onNavigateTab={(tab, cat) => {
              if (cat) setTestsCategory(cat);
              if (tab !== 'tutor') setInitialTutorId(null);
              setActiveTab(tab);
            }}
            onStartTest={(testId) => setOverlay({ type: 'test_runner', testId })}
            onStartChapterTest={handleStartChapterTest}
            onSelectTutor={(tid) => {
              setInitialTutorId(tid);
              setActiveTab('tutor');
            }}
            onJoinExam={(code) => setOverlay({ type: 'proctored_exam', examCode: code })}
          />
        )}

        {activeTab === 'tests' && (
          <TestsScreen
            initialCategory={testsCategory}
            onStartTest={(testId) => setOverlay({ type: 'test_runner', testId })}
            onStartChapterTest={handleStartChapterTest}
          />
        )}

        {activeTab === 'institute' && (
          <InstituteScreen
            onJoinExam={(code) => setOverlay({ type: 'proctored_exam', examCode: code })}
          />
        )}

        {activeTab === 'tutor' && (
          <TutorScreen
            initialTutorId={initialTutorId}
            onOpenChat={(conversationId, peerName) =>
              setOverlay({ type: 'chat', conversationId, peerName })
            }
          />
        )}

        {activeTab === 'profile' && (
          <ProfileScreen
            onStartChapterTest={handleStartChapterTest}
            onViewScorecard={(attemptId) => setOverlay({ type: 'test_result', attemptId, mode: 'test' })}
          />
        )}
      </View>

      {launchingChapter && (
        <View style={styles.chapterLoaderToast}>
          <ActivityIndicator size="small" color="#ffffff" />
          <Text style={styles.chapterLoaderText}>Preparing chapter practice...</Text>
        </View>
      )}

      {/* Student Bottom Navigation Bar */}
      <View style={styles.tabBar}>
        {(
          [
            { id: 'home', label: 'Home', Icon: Home },
            { id: 'tests', label: 'Tests', Icon: FileCheck2 },
            { id: 'institute', label: 'Institute', Icon: Building2 },
            { id: 'tutor', label: 'Find Tutor', Icon: GraduationCap },
            { id: 'profile', label: 'Profile', Icon: User }
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <TouchableOpacity
              key={id}
              style={styles.tabItem}
              onPress={() => {
                if (id !== 'tutor') setInitialTutorId(null);
                setActiveTab(id);
              }}
            >
              <Icon size={21} color={active ? '#0284c7' : '#64748b'} />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  content: { flex: 1 },
  loaderRoot: {
    flex: 1,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12
  },
  loaderText: { fontSize: 14, fontWeight: '600', color: '#64748b' },
  adminTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  adminSub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 20 },
  adminLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#dc2626',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8
  },
  adminLogoutText: { color: '#ffffff', fontWeight: '800' },
  chapterLoaderToast: {
    position: 'absolute',
    bottom: 76,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20
  },
  chapterLoaderText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 6 : 10
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 10, fontWeight: '700', color: '#64748b' },
  tabLabelActive: { color: '#0284c7', fontWeight: '800' }
});
