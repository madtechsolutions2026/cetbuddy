import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Alert,
  Animated,
  TextInput,
  Platform,
  StatusBar
} from 'react-native';
import {
  FileCheck2,
  FileText,
  Zap,
  Award,
  BookOpen,
  Clock,
  HelpCircle,
  PlayCircle,
  RotateCcw,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  Bookmark,
  Target,
  BarChart2,
  Filter,
  Check
} from 'lucide-react-native';
import { API } from '../../services/api';
import { MockTest } from '../../types';
import { SubscriptionModal } from '../../components/SubscriptionModal';

interface Props {
  onStartTest: (testId: number | string) => void;
  onStartChapterTest?: (chapterId: number | string) => void;
  initialCategory?: CategoryType;
}

export type CategoryType = 'MOCK' | 'PREVIOUS_YEAR' | 'PRACTICE' | 'DAILY' | 'QUIZ';

interface ChapterItem {
  id: number;
  name: string;
  subject_id: number;
  subject_name: string;
  inter_year?: string;
  inter_year_label?: string;
  question_count: number;
  easy_count?: number;
  medium_count?: number;
  hard_count?: number;
}

const CATEGORIES: Array<{
  id: CategoryType;
  label: string;
  icon: any;
  color: string;
  bgColor: string;
  badgeBg: string;
}> = [
  {
    id: 'MOCK',
    label: 'Mock Tests',
    icon: FileCheck2,
    color: '#0284c7',
    bgColor: '#eff6ff',
    badgeBg: '#e0f2fe'
  },
  {
    id: 'PREVIOUS_YEAR',
    label: 'Previous Year Tests',
    icon: FileText,
    color: '#d97706',
    bgColor: '#fffbeb',
    badgeBg: '#fef3c7'
  },
  {
    id: 'PRACTICE',
    label: 'Chapter Practice',
    icon: BookOpen,
    color: '#059669',
    bgColor: '#ecfdf5',
    badgeBg: '#d1fae5'
  }
];

// Interactive press card wrapper
const InteractiveTestCard: React.FC<{
  style?: any;
  onPress: () => void;
  children: React.ReactNode;
}> = ({ style, onPress, children }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
};

export const TestsScreen: React.FC<Props> = ({
  onStartTest,
  onStartChapterTest,
  initialCategory = 'MOCK'
}) => {
  const [selectedCat, setSelectedCat] = useState<CategoryType>(initialCategory || 'MOCK');
  const [selectedState, setSelectedState] = useState<'AP' | 'TS'>('AP');

  // Tests list state
  const [tests, setTests] = useState<MockTest[]>([]);
  const [loadingTests, setLoadingTests] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [testsError, setTestsError] = useState<string | null>(null);

  // Sub-filter inside Mock Tests
  const [mockSubFilter, setMockSubFilter] = useState<'ALL' | 'FULL' | 'MATH' | 'PHY' | 'CHEM'>('ALL');

  // Sub-filter inside Previous Year Tests
  const [selectedPyqYear, setSelectedPyqYear] = useState<string>('ALL');

  // Chapter-wise Practice 7-Step State
  const [practiceMode, setPracticeMode] = useState<'generator' | 'accuracy' | 'bookmarks'>('generator');
  const [stepState, setStepState] = useState<'AP' | 'TS'>('AP');
  const [stepSubject, setStepSubject] = useState<number>(1); // 1: Maths, 2: Physics, 3: Chemistry
  const [stepInterYear, setStepInterYear] = useState<'ALL' | 'FIRST_YEAR' | 'SECOND_YEAR'>('ALL');
  const [stepChapterId, setStepChapterId] = useState<number | null>(null);
  const [stepDifficulty, setStepDifficulty] = useState<'easy' | 'medium' | 'hard' | 'mixed'>('mixed');
  const [stepQCount, setStepQCount] = useState<number>(10);
  const [generatingPractice, setGeneratingPractice] = useState(false);

  // Chapters fetched for 7-step generator
  const [practiceChapters, setPracticeChapters] = useState<ChapterItem[]>([]);
  const [loadingChapters, setLoadingChapters] = useState(false);

  // Practice History & Bookmarks State
  const [practiceStats, setPracticeStats] = useState<any>(null);
  const [chapterPerformance, setChapterPerformance] = useState<any[]>([]);
  const [bookmarkedQs, setBookmarkedQs] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Subscription modal for premium test access
  const [subModalVisible, setSubModalVisible] = useState(false);
  const [subFeatureName, setSubFeatureName] = useState('CetBuddy Premium');

  useEffect(() => {
    if (initialCategory) {
      setSelectedCat(initialCategory);
    }
  }, [initialCategory]);

  // Load tests for selected category and state
  const loadCategoryTests = useCallback(async (cat: CategoryType, state: 'AP' | 'TS', isRefresh = false) => {
    if (!isRefresh) setLoadingTests(true);
    setTestsError(null);
    try {
      const res = await API.getTests(cat, state);
      if (res.success) {
        setTests(res.tests || []);
      } else {
        setTestsError(res.message || `Failed to load ${cat.toLowerCase()} tests.`);
      }
    } catch (err: any) {
      setTestsError(err?.message || 'Unable to connect to server.');
    } finally {
      setLoadingTests(false);
      setRefreshing(false);
    }
  }, []);

  // Load chapters dynamically for 7-step practice flow
  const loadPracticeChapters = useCallback(async (state: 'AP' | 'TS', subjectId: number, interYear: string) => {
    setLoadingChapters(true);
    try {
      const res = await API.getChapterPracticeChapters({
        state,
        subject_id: subjectId,
        inter_year: interYear !== 'ALL' ? interYear : undefined
      });
      if (res.success) {
        const chs = (res.chapters || []).filter((c: ChapterItem) => c.question_count > 0);
        setPracticeChapters(chs);
        if (chs.length > 0 && !chs.some((c: ChapterItem) => c.id === stepChapterId)) {
          setStepChapterId(chs[0].id);
        }
      }
    } catch (err) {
      console.warn('Failed loading practice chapters:', err);
    } finally {
      setLoadingChapters(false);
    }
  }, [stepChapterId]);

  // Load Practice History & Accuracy
  const loadPracticeHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await API.getPracticeHistory();
      if (res.success) {
        setPracticeStats(res.stats || null);
        setChapterPerformance(res.chapter_performance || []);
      }
    } catch (err) {
      console.warn('Failed loading practice history:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  // Load Bookmarks
  const loadPracticeBookmarks = useCallback(async (state: 'AP' | 'TS') => {
    setLoadingHistory(true);
    try {
      const res = await API.getPracticeBookmarks(state);
      if (res.success) {
        setBookmarkedQs(res.questions || []);
      }
    } catch (err) {
      console.warn('Failed loading bookmarks:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  // Effect to load data based on selected category & state
  useEffect(() => {
    if (selectedCat === 'PRACTICE') {
      if (practiceMode === 'generator') {
        loadPracticeChapters(selectedState, stepSubject, stepInterYear);
      } else if (practiceMode === 'accuracy') {
        loadPracticeHistory();
      } else if (practiceMode === 'bookmarks') {
        loadPracticeBookmarks(selectedState);
      }
    } else {
      loadCategoryTests(selectedCat, selectedState, false);
    }
  }, [selectedCat, selectedState, practiceMode, stepSubject, stepInterYear, loadCategoryTests, loadPracticeChapters, loadPracticeHistory, loadPracticeBookmarks]);

  const handleLaunchTest = async (test: MockTest) => {
    if (Number(test.total_questions || 0) === 0 && !test.active_attempt_id) {
      Alert.alert('Questions Unavailable', 'This test currently has no published questions.');
      return;
    }

    try {
      const accessRes = await API.checkFreemiumAccess('test', test.id, selectedCat);
      if (accessRes && accessRes.allowed === false) {
        setSubFeatureName(
          selectedCat === 'PREVIOUS_YEAR'
            ? 'Previous Year Tests'
            : selectedCat === 'DAILY'
            ? 'Daily Practice Tests'
            : selectedCat === 'QUIZ'
            ? 'Concept Quizzes'
            : 'Mock Test Series'
        );
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }

    onStartTest(test.id);
  };

  // Launch Chapter Practice
  const handleGenerateAndStartPractice = async () => {
    if (!stepChapterId && practiceChapters.length === 0) {
      Alert.alert('No Chapter Selected', 'Please select a chapter with available practice questions.');
      return;
    }
    setGeneratingPractice(true);
    try {
      const res = await API.generateChapterPractice({
        state: selectedState,
        subject_id: stepSubject,
        inter_year: stepInterYear !== 'ALL' ? stepInterYear : undefined,
        chapter_id: stepChapterId || practiceChapters[0]?.id,
        difficulty: stepDifficulty,
        question_count: stepQCount
      });

      if (res.success && res.test_id) {
        onStartTest(res.test_id);
      } else {
        Alert.alert('Practice Session', res.message || 'Unable to generate practice session.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed generating practice session.');
    } finally {
      setGeneratingPractice(false);
    }
  };

  const handleToggleBookmark = async (qId: number) => {
    try {
      await API.togglePracticeBookmark(qId);
      loadPracticeBookmarks(selectedState);
    } catch (err) {
      console.warn('Toggle bookmark failed:', err);
    }
  };

  const activeCategoryInfo = CATEGORIES.find((c) => c.id === selectedCat) || CATEGORIES[0];

  // Filter tests based on category sub-filters
  const filteredTests = tests.filter((t) => {
    if (selectedCat === 'MOCK') {
      if (mockSubFilter === 'FULL') return (t as any).total_questions >= 100 || !(t as any).subject_id;
      if (mockSubFilter === 'MATH') return String((t as any).title).toLowerCase().includes('math');
      if (mockSubFilter === 'PHY') return String((t as any).title).toLowerCase().includes('phys');
      if (mockSubFilter === 'CHEM') return String((t as any).title).toLowerCase().includes('chem');
    }
    if (selectedCat === 'PREVIOUS_YEAR' && selectedPyqYear !== 'ALL') {
      return String((t as any).exam_year) === selectedPyqYear;
    }
    return true;
  });

  return (
    <View style={styles.container}>
      {/* 1. Header with Exactly One State Switcher */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.headerTitle}>Examination Centre</Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {selectedCat === 'MOCK'
                ? `${selectedState} EAPCET 160-Question Mock CBT Tests`
                : selectedCat === 'PREVIOUS_YEAR'
                ? `${selectedState} EAPCET Previous Year Papers`
                : `${selectedState} EAPCET Chapter Practice`}
            </Text>
          </View>

          {/* Exactly ONE AP EAPCET / TS EAPCET State Selector */}
          <View style={styles.stateSwitchWrap}>
            <TouchableOpacity
              style={[styles.stateSwitchBtn, selectedState === 'AP' && styles.stateSwitchBtnActive]}
              onPress={() => {
                setSelectedState('AP');
                setStepState('AP');
              }}
              activeOpacity={0.85}
            >
              <Text style={[styles.stateSwitchText, selectedState === 'AP' && styles.stateSwitchTextActive]}>
                AP EAPCET
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stateSwitchBtn, selectedState === 'TS' && styles.stateSwitchBtnActive]}
              onPress={() => {
                setSelectedState('TS');
                setStepState('TS');
              }}
              activeOpacity={0.85}
            >
              <Text style={[styles.stateSwitchText, selectedState === 'TS' && styles.stateSwitchTextActive]}>
                TS EAPCET
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. Main Test Category Tabs: Mock Tests, Previous Year Tests, Chapter Practice */}
      <View style={styles.categoryNavWrap}>
        <View style={styles.categoryNavRow}>
          {CATEGORIES.map((cat) => {
            const active = selectedCat === cat.id;
            const Icon = cat.icon;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryPill,
                  active && {
                    backgroundColor: cat.color,
                    borderColor: cat.color,
                    shadowColor: cat.color,
                    shadowOpacity: 0.25,
                    shadowRadius: 4,
                    elevation: 2
                  }
                ]}
                onPress={() => setSelectedCat(cat.id)}
                activeOpacity={0.85}
              >
                <Icon
                  size={14}
                  color={active ? '#ffffff' : cat.color}
                  style={{ marginRight: 5 }}
                />
                <Text
                  style={[
                    styles.categoryPillText,
                    active && styles.categoryPillTextActive
                  ]}
                  numberOfLines={1}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 3. Main Content: Chapter Practice Mode */}
      {selectedCat === 'PRACTICE' ? (
        <View style={{ flex: 1 }}>
          {/* Practice Sub-Tabs */}
          <View style={styles.subModeTabRow}>
            <TouchableOpacity
              style={[styles.subModeTab, practiceMode === 'generator' && styles.subModeTabActive]}
              onPress={() => setPracticeMode('generator')}
            >
              <Target size={14} color={practiceMode === 'generator' ? '#ffffff' : '#047857'} style={{ marginRight: 5 }} />
              <Text style={[styles.subModeTabText, practiceMode === 'generator' && styles.subModeTabTextActive]}>
                7-Step Generator
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.subModeTab, practiceMode === 'accuracy' && styles.subModeTabActive]}
              onPress={() => setPracticeMode('accuracy')}
            >
              <BarChart2 size={14} color={practiceMode === 'accuracy' ? '#ffffff' : '#047857'} style={{ marginRight: 5 }} />
              <Text style={[styles.subModeTabText, practiceMode === 'accuracy' && styles.subModeTabTextActive]}>
                Accuracy & Mastery
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.subModeTab, practiceMode === 'bookmarks' && styles.subModeTabActive]}
              onPress={() => setPracticeMode('bookmarks')}
            >
              <Bookmark size={14} color={practiceMode === 'bookmarks' ? '#ffffff' : '#047857'} style={{ marginRight: 5 }} />
              <Text style={[styles.subModeTabText, practiceMode === 'bookmarks' && styles.subModeTabTextActive]}>
                Bookmarks ({bookmarkedQs.length})
              </Text>
            </TouchableOpacity>
          </View>

          {/* VIEW A: 5-STEP CHAPTER GENERATOR */}
          {practiceMode === 'generator' && (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 110 }}>
              {/* Active Board Information Banner */}
              <View style={styles.activeStateBanner}>
                <Text style={styles.activeStateBannerText}>
                  🏛️ Practicing for <Text style={{ fontWeight: '800', color: '#047857' }}>{selectedState} EAPCET</Text>
                </Text>
                <Text style={styles.activeStateBannerSub}>
                  Syllabus is mapped to {selectedState} Board. To switch state, tap the selector in the top header.
                </Text>
              </View>

              {/* Step 1: Select Subject */}
              <View style={styles.stepSection}>
                <View style={styles.stepHeaderRow}>
                  <View style={styles.stepNumPill}><Text style={styles.stepNumText}>1</Text></View>
                  <Text style={styles.stepTitle}>Select Subject</Text>
                </View>
                <View style={styles.choiceRow}>
                  {[
                    { id: 1, label: '📐 Mathematics' },
                    { id: 2, label: '⚡ Physics' },
                    { id: 3, label: '🧪 Chemistry' }
                  ].map((sub) => {
                    const active = stepSubject === sub.id;
                    return (
                      <TouchableOpacity
                        key={sub.id}
                        style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                        onPress={() => setStepSubject(sub.id)}
                      >
                        <Text style={[styles.choiceBtnText, active && styles.choiceBtnTextActive]}>
                          {sub.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Step 2: Select Intermediate Year */}
              <View style={styles.stepSection}>
                <View style={styles.stepHeaderRow}>
                  <View style={styles.stepNumPill}><Text style={styles.stepNumText}>2</Text></View>
                  <Text style={styles.stepTitle}>Select Intermediate Year</Text>
                </View>
                <View style={styles.choiceRow}>
                  {[
                    { id: 'ALL', label: 'All Inter Years' },
                    { id: 'FIRST_YEAR', label: 'Inter 1st Year' },
                    { id: 'SECOND_YEAR', label: 'Inter 2nd Year' }
                  ].map((yr) => {
                    const active = stepInterYear === yr.id;
                    return (
                      <TouchableOpacity
                        key={yr.id}
                        style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                        onPress={() => setStepInterYear(yr.id as any)}
                      >
                        <Text style={[styles.choiceBtnText, active && styles.choiceBtnTextActive]}>
                          {yr.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Step 3: Select Chapter */}
              <View style={styles.stepSection}>
                <View style={styles.stepHeaderRow}>
                  <View style={styles.stepNumPill}><Text style={styles.stepNumText}>3</Text></View>
                  <Text style={styles.stepTitle}>Select Chapter ({practiceChapters.length} Available)</Text>
                </View>

                {loadingChapters ? (
                  <View style={{ paddingVertical: 14, alignItems: 'center' }}>
                    <ActivityIndicator size="small" color="#059669" />
                    <Text style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Loading syllabus chapters...</Text>
                  </View>
                ) : practiceChapters.length === 0 ? (
                  <Text style={{ fontSize: 13, color: '#64748b', fontStyle: 'italic', paddingVertical: 8 }}>
                    No published questions for this subject/year combination yet.
                  </Text>
                ) : (
                  <View style={{ gap: 8 }}>
                    {practiceChapters.map((ch) => {
                      const active = stepChapterId === ch.id;
                      return (
                        <TouchableOpacity
                          key={ch.id}
                          style={[styles.chapterPickRow, active && styles.chapterPickRowActive]}
                          onPress={() => setStepChapterId(ch.id)}
                          activeOpacity={0.85}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.chapterPickTitle, active && styles.chapterPickTitleActive]}>
                              {ch.name}
                            </Text>
                            <Text style={styles.chapterPickMeta}>
                              {ch.inter_year_label || 'Inter MPC'} • {ch.question_count} Questions Available
                            </Text>
                          </View>
                          {active ? (
                            <Check size={18} color="#059669" />
                          ) : (
                            <View style={styles.qCountBadge}>
                              <Text style={styles.qCountBadgeText}>{ch.question_count} Qs</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Step 4: Select Difficulty Level */}
              <View style={styles.stepSection}>
                <View style={styles.stepHeaderRow}>
                  <View style={styles.stepNumPill}><Text style={styles.stepNumText}>4</Text></View>
                  <Text style={styles.stepTitle}>Select Difficulty Level</Text>
                </View>
                <View style={styles.choiceRow}>
                  {[
                    { id: 'mixed', label: 'Balanced (25/50/25)' },
                    { id: 'easy', label: 'Easy' },
                    { id: 'medium', label: 'Medium' },
                    { id: 'hard', label: 'Hard' }
                  ].map((df) => {
                    const active = stepDifficulty === df.id;
                    return (
                      <TouchableOpacity
                        key={df.id}
                        style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                        onPress={() => setStepDifficulty(df.id as any)}
                      >
                        <Text style={[styles.choiceBtnText, active && styles.choiceBtnTextActive]}>
                          {df.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Step 5: Select Question Count */}
              <View style={styles.stepSection}>
                <View style={styles.stepHeaderRow}>
                  <View style={styles.stepNumPill}><Text style={styles.stepNumText}>5</Text></View>
                  <Text style={styles.stepTitle}>Select Question Count</Text>
                </View>
                <View style={styles.choiceRow}>
                  {[
                    { count: 10, label: '10 Qs (Quick)' },
                    { count: 20, label: '20 Qs (Standard)' },
                    { count: 30, label: '30 Qs (Advanced)' },
                    { count: 40, label: '40 Qs (Full Topic)' }
                  ].map((qc) => {
                    const active = stepQCount === qc.count;
                    return (
                      <TouchableOpacity
                        key={qc.count}
                        style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                        onPress={() => setStepQCount(qc.count)}
                      >
                        <Text style={[styles.choiceBtnText, active && styles.choiceBtnTextActive]}>
                          {qc.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Launch Practice Session Button */}
              <View style={{ marginTop: 12 }}>
                <TouchableOpacity
                  style={[styles.launchBtn, generatingPractice && { opacity: 0.7 }]}
                  onPress={handleGenerateAndStartPractice}
                  disabled={generatingPractice}
                  activeOpacity={0.88}
                >
                  {generatingPractice ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <PlayCircle size={18} color="#ffffff" />
                      <Text style={styles.launchBtnText}>
                        Start Chapter Practice ({stepQCount} Qs)
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}

          {/* VIEW B: ACCURACY & MASTERY BREAKDOWN */}
          {practiceMode === 'accuracy' && (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 110 }}>
              {loadingHistory ? (
                <View style={styles.center}>
                  <ActivityIndicator size="large" color="#059669" />
                  <Text style={styles.loadingText}>Computing chapter accuracy...</Text>
                </View>
              ) : (
                <>
                  {/* Summary Metric Cards */}
                  <View style={styles.metricRow}>
                    <View style={styles.metricCard}>
                      <Text style={styles.metricValue}>{practiceStats?.total_tests_attempted || 0}</Text>
                      <Text style={styles.metricLabel}>Sessions</Text>
                    </View>
                    <View style={styles.metricCard}>
                      <Text style={styles.metricValue}>{practiceStats?.total_questions_attempted || 0}</Text>
                      <Text style={styles.metricLabel}>Questions</Text>
                    </View>
                    <View style={[styles.metricCard, { borderColor: '#a7f3d0' }]}>
                      <Text style={[styles.metricValue, { color: '#047857' }]}>
                        {practiceStats?.accuracy_percentage || 0}%
                      </Text>
                      <Text style={styles.metricLabel}>Accuracy</Text>
                    </View>
                  </View>

                  <Text style={styles.sectionHeaderTitle}>Chapter-wise Accuracy Breakdown</Text>
                  {chapterPerformance.length === 0 ? (
                    <View style={styles.emptyWrap}>
                      <BarChart2 size={42} color="#cbd5e1" />
                      <Text style={styles.emptyTitle}>No Performance Data Yet</Text>
                      <Text style={styles.emptySub}>
                        Complete chapter practice sessions to view accuracy and weakness analytics.
                      </Text>
                    </View>
                  ) : (
                    chapterPerformance.map((cp) => {
                      const acc = Number(cp.accuracy_percentage || 0);
                      const isStrong = acc >= 75;
                      const isModerate = acc >= 50 && acc < 75;

                      return (
                        <View key={String(cp.chapter_id)} style={styles.masteryCard}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={styles.masteryChapterName}>{cp.chapter_name}</Text>
                            <View
                              style={[
                                styles.masteryBadge,
                                isStrong ? styles.badgeStrong : isModerate ? styles.badgeMod : styles.badgeWeak
                              ]}
                            >
                              <Text
                                style={[
                                  styles.masteryBadgeText,
                                  isStrong ? styles.textStrong : isModerate ? styles.textMod : styles.textWeak
                                ]}
                              >
                                {isStrong ? 'Strong' : isModerate ? 'Moderate' : 'Needs Practice'}
                              </Text>
                            </View>
                          </View>

                          <Text style={styles.masterySub}>{cp.subject_name} • {cp.inter_year || 'Inter MPC'}</Text>

                          {/* Progress bar */}
                          <View style={styles.progressBarBg}>
                            <View
                              style={[
                                styles.progressBarFill,
                                {
                                  width: `${Math.min(100, Math.max(0, acc))}%`,
                                  backgroundColor: isStrong ? '#10b981' : isModerate ? '#f59e0b' : '#ef4444'
                                }
                              ]}
                            />
                          </View>

                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                            <Text style={styles.progText}>Accuracy: {acc}%</Text>
                            <Text style={styles.progText}>
                              {cp.correct_count} correct / {cp.attempted_count} attempted
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  )}
                </>
              )}
            </ScrollView>
          )}

          {/* VIEW C: BOOKMARKED QUESTIONS */}
          {practiceMode === 'bookmarks' && (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 90 }}>
              {loadingHistory ? (
                <View style={styles.center}>
                  <ActivityIndicator size="large" color="#059669" />
                  <Text style={styles.loadingText}>Fetching saved questions...</Text>
                </View>
              ) : bookmarkedQs.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Bookmark size={42} color="#cbd5e1" />
                  <Text style={styles.emptyTitle}>No Bookmarked Questions</Text>
                  <Text style={styles.emptySub}>
                    Bookmark tough questions during tests and practice to review and retry them here.
                  </Text>
                </View>
              ) : (
                bookmarkedQs.map((q, idx) => (
                  <View key={String(q.id)} style={styles.bookmarkedCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <View style={styles.qNumBadge}><Text style={styles.qNumText}>#{idx + 1}</Text></View>
                        <Text style={styles.bmMeta}>{q.subject_name || 'MPC'} • {q.chapter_name}</Text>
                      </View>
                      <TouchableOpacity onPress={() => handleToggleBookmark(q.id)}>
                        <Bookmark size={16} color="#059669" fill="#059669" />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.bmQText}>{q.question_text}</Text>

                    <View style={styles.optionsWrap}>
                      {['A', 'B', 'C', 'D'].map((optKey) => {
                        const optVal = q[`option_${optKey.toLowerCase()}`];
                        const isCorrect = String(q.correct_option).toUpperCase() === optKey;
                        return (
                          <View
                            key={optKey}
                            style={[styles.bmOptRow, isCorrect && styles.bmOptRowCorrect]}
                          >
                            <Text style={[styles.bmOptKey, isCorrect && styles.bmOptKeyCorrect]}>({optKey})</Text>
                            <Text style={[styles.bmOptVal, isCorrect && styles.bmOptValCorrect]}>{optVal}</Text>
                          </View>
                        );
                      })}
                    </View>

                    {q.explanation ? (
                      <View style={styles.bmExpBox}>
                        <Text style={styles.bmExpTitle}>Step-by-Step Analytical Explanation:</Text>
                        <Text style={styles.bmExpText}>{q.explanation}</Text>
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </ScrollView>
          )}
        </View>
      ) : (
        /* 4. Main Content: Mock Tests / Previous Year List */
        <View style={{ flex: 1 }}>
          {/* Sub-Filters for Mock Tests */}
          {selectedCat === 'MOCK' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subFilterRow}>
              {[
                { id: 'ALL', label: 'All Mock Tests' },
                { id: 'FULL', label: 'Grand Mocks (160 Qs)' },
                { id: 'MATH', label: 'Mathematics (80 Qs)' },
                { id: 'PHY', label: 'Physics (40 Qs)' },
                { id: 'CHEM', label: 'Chemistry (40 Qs)' }
              ].map((sub) => {
                const active = mockSubFilter === sub.id;
                return (
                  <TouchableOpacity
                    key={sub.id}
                    style={[styles.subFilterChip, active && styles.subFilterChipActive]}
                    onPress={() => setMockSubFilter(sub.id as any)}
                  >
                    <Text style={[styles.subFilterText, active && styles.subFilterTextActive]}>{sub.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Sub-Filters for Previous Year Tests (Year Tabs) */}
          {selectedCat === 'PREVIOUS_YEAR' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subFilterRow}>
              {['ALL', '2024', '2023', '2022', '2021', '2020'].map((yr) => {
                const active = selectedPyqYear === yr;
                return (
                  <TouchableOpacity
                    key={yr}
                    style={[styles.subFilterChip, active && styles.subFilterChipActive]}
                    onPress={() => setSelectedPyqYear(yr)}
                  >
                    <Text style={[styles.subFilterText, active && styles.subFilterTextActive]}>
                      {yr === 'ALL' ? 'All Exam Years' : `${yr} Papers`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {loadingTests ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={activeCategoryInfo.color} />
              <Text style={styles.loadingText}>Loading {selectedState} {activeCategoryInfo.label.toLowerCase()}...</Text>
            </View>
          ) : testsError ? (
            <View style={styles.center}>
              <AlertCircle size={40} color="#ef4444" />
              <Text style={styles.errorText}>{testsError}</Text>
              <TouchableOpacity
                style={[styles.retryBtn, { backgroundColor: activeCategoryInfo.color }]}
                onPress={() => loadCategoryTests(selectedCat, selectedState, false)}
              >
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={filteredTests}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadCategoryTests(selectedCat, selectedState, true);
                  }}
                  colors={[activeCategoryInfo.color]}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <HelpCircle size={46} color="#cbd5e1" />
                  <Text style={styles.emptyTitle}>No {activeCategoryInfo.label} Found</Text>
                  <Text style={styles.emptySub}>
                    Published {selectedState} tests for {activeCategoryInfo.label} will appear here.
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const isResume = Boolean(item.active_attempt_id);
                const isGrandMock = (item as any).total_questions >= 100 || !(item as any).subject_id;

                const themeBorder =
                  selectedCat === 'MOCK'
                    ? '#bfdbfe'
                    : selectedCat === 'PREVIOUS_YEAR'
                    ? '#fde68a'
                    : '#fed7aa';

                const themeBg =
                  selectedCat === 'MOCK'
                    ? '#f0f9ff'
                    : selectedCat === 'PREVIOUS_YEAR'
                    ? '#fffbeb'
                    : '#fff7ed';

                const btnColor =
                  isResume
                    ? '#d97706'
                    : selectedCat === 'MOCK'
                    ? '#0284c7'
                    : '#d97706';

                return (
                  <InteractiveTestCard
                    style={[
                      styles.testCard,
                      {
                        borderColor: themeBorder,
                        backgroundColor: '#ffffff'
                      }
                    ]}
                    onPress={() => handleLaunchTest(item)}
                  >
                    {/* Top Row: Category Label & Specific State Pill (only if applicable to both) */}
                    <View style={styles.cardTop}>
                      {((item as any).is_both || (item as any).state === 'BOTH') && (
                        <View style={[styles.catBadge, { backgroundColor: '#e0e7ff' }]}>
                          <Text style={[styles.catBadgeText, { color: '#4338ca' }]}>
                            AP & TS
                          </Text>
                        </View>
                      )}

                      {Boolean((item as any).exam_year) && (
                        <View style={[styles.catBadge, { backgroundColor: '#fef3c7' }]}>
                          <Text style={[styles.catBadgeText, { color: '#92400e' }]}>
                            {(item as any).exam_year} • {(item as any).shift || 'Official Shift'}
                          </Text>
                        </View>
                      )}

                      {isGrandMock && selectedCat === 'MOCK' && (
                        <View style={[styles.catBadge, { backgroundColor: '#ecfdf5' }]}>
                          <Text style={[styles.catBadgeText, { color: '#047857' }]}>
                            Grand Mock (160 Qs)
                          </Text>
                        </View>
                      )}

                      {isResume && (
                        <View style={styles.resumeBadge}>
                          <RotateCcw size={12} color="#b45309" />
                          <Text style={styles.resumeBadgeText}>In Progress</Text>
                        </View>
                      )}
                    </View>

                    {/* Test Title & Description */}
                    <Text style={styles.testCardTitle}>{item.title}</Text>
                    {Boolean(item.description) && (
                      <Text style={styles.testCardDesc} numberOfLines={2}>
                        {item.description}
                      </Text>
                    )}

                    {/* Grand Mock Pattern Banner */}
                    {isGrandMock && selectedCat === 'MOCK' && (
                      <View style={styles.patternBanner}>
                        <Text style={styles.patternText}>
                          Maths 80 • Physics 40 • Chemistry 40 (+1 Correct / 0 Negative)
                        </Text>
                        <Text style={styles.difficultyBadge}>25% Easy • 50% Medium • 25% Hard</Text>
                      </View>
                    )}

                    {/* Meta Row: Duration, Questions, Marks */}
                    <View style={styles.metaRow}>
                      <View style={[styles.metaPill, { backgroundColor: themeBg }]}>
                        <Clock size={13} color={activeCategoryInfo.color} />
                        <Text style={[styles.metaPillText, { color: activeCategoryInfo.color }]}>
                          {item.duration_minutes} Mins
                        </Text>
                      </View>
                      <View style={[styles.metaPill, { backgroundColor: themeBg }]}>
                        <HelpCircle size={13} color={activeCategoryInfo.color} />
                        <Text style={[styles.metaPillText, { color: activeCategoryInfo.color }]}>
                          {item.total_questions || 0} Questions
                        </Text>
                      </View>
                      <View style={[styles.metaPill, { backgroundColor: themeBg }]}>
                        <Award size={13} color={activeCategoryInfo.color} />
                        <Text style={[styles.metaPillText, { color: activeCategoryInfo.color }]}>
                          {item.total_marks || item.total_questions || 0} Marks
                        </Text>
                      </View>
                    </View>

                    {/* Marking Scheme */}
                    <View style={styles.markingRow}>
                      <View style={styles.markingPill}>
                        <Check size={11} color="#059669" />
                        <Text style={styles.markingText}>+1 Correct</Text>
                      </View>
                      <View style={[styles.markingPill, { backgroundColor: '#f8fafc', borderColor: '#e2e8f0' }]}>
                        <Text style={[styles.markingText, { color: '#64748b' }]}>0 Negative Marking</Text>
                      </View>
                    </View>

                    {/* Exactly ONE Action Button */}
                    <TouchableOpacity
                      style={[styles.startBtn, { backgroundColor: btnColor }]}
                      onPress={() => handleLaunchTest(item)}
                      activeOpacity={0.88}
                    >
                      {isResume ? (
                        <>
                          <RotateCcw size={16} color="#ffffff" />
                          <Text style={styles.startBtnText}>Resume Test</Text>
                        </>
                      ) : (
                        <>
                          <PlayCircle size={16} color="#ffffff" />
                          <Text style={styles.startBtnText}>
                            {selectedCat === 'PREVIOUS_YEAR'
                              ? 'Start CBT Attempt'
                              : 'Start Mock Test'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </InteractiveTestCard>
                );
              }}
            />
          )}
        </View>
      )}

      {/* Premium Subscription Upgrade Modal */}
      <SubscriptionModal
        visible={subModalVisible}
        onClose={() => setSubModalVisible(false)}
        onSuccess={() => {
          setSubModalVisible(false);
          loadCategoryTests(selectedCat, selectedState, true);
        }}
        featureName={subFeatureName}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc'
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 14,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.4
  },
  headerSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 15
  },
  stateSwitchWrap: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
    gap: 3
  },
  stateSwitchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  stateSwitchBtnActive: {
    backgroundColor: '#0284c7'
  },
  stateSwitchText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569'
  },
  stateSwitchTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },
  categoryNavWrap: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingVertical: 10
  },
  categoryNavRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8
  },
  categoryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569'
  },
  categoryPillTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },
  subFilterRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  subFilterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  subFilterChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a'
  },
  subFilterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569'
  },
  subFilterTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },
  subModeTabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  subModeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0'
  },
  subModeTabActive: {
    backgroundColor: '#059669',
    borderColor: '#059669'
  },
  subModeTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857'
  },
  subModeTabTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },
  activeStateBanner: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12
  },
  activeStateBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534'
  },
  activeStateBannerSub: {
    fontSize: 11,
    color: '#15803d',
    marginTop: 2
  },
  stepSection: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10
  },
  stepNumPill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff'
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a'
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  choiceBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  choiceBtnActive: {
    backgroundColor: '#059669',
    borderColor: '#059669'
  },
  choiceBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569'
  },
  choiceBtnTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },
  chapterPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  chapterPickRowActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#059669'
  },
  chapterPickTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a'
  },
  chapterPickTitleActive: {
    color: '#047857'
  },
  chapterPickMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2
  },
  qCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#e2e8f0'
  },
  qCountBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569'
  },
  launchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#059669',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3
  },
  launchBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800'
  },
  metricRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a'
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2
  },
  sectionHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 10
  },
  masteryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  masteryChapterName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1
  },
  masterySub: {
    fontSize: 11,
    color: '#64748b',
    marginVertical: 4
  },
  masteryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  badgeStrong: { backgroundColor: '#dcfce7' },
  textStrong: { color: '#15803d', fontSize: 10, fontWeight: '800' },
  badgeMod: { backgroundColor: '#fef3c7' },
  textMod: { color: '#b45309', fontSize: 10, fontWeight: '800' },
  badgeWeak: { backgroundColor: '#fee2e2' },
  textWeak: { color: '#b91c1c', fontSize: 10, fontWeight: '800' },
  masteryBadgeText: { fontSize: 10, fontWeight: '800' },
  progressBarBg: {
    height: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 3,
    marginTop: 6,
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3
  },
  progText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600'
  },
  bookmarkedCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  qNumBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  qNumText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0f172a'
  },
  bmMeta: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700'
  },
  bmQText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 19,
    marginBottom: 10
  },
  optionsWrap: {
    gap: 6,
    marginBottom: 10
  },
  bmOptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  bmOptRowCorrect: {
    backgroundColor: '#ecfdf5',
    borderColor: '#10b981'
  },
  bmOptKey: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    marginRight: 6
  },
  bmOptKeyCorrect: {
    color: '#047857'
  },
  bmOptVal: {
    fontSize: 12,
    color: '#334155',
    flex: 1
  },
  bmOptValCorrect: {
    color: '#065f46',
    fontWeight: '700'
  },
  bmExpBox: {
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#10b981'
  },
  bmExpTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
    marginBottom: 4
  },
  bmExpText: {
    fontSize: 12,
    color: '#166534',
    lineHeight: 17
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 110
  },
  testCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap'
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  catBadgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  resumeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 'auto'
  },
  resumeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#b45309'
  },
  testCardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.3,
    marginBottom: 4
  },
  testCardDesc: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
    marginBottom: 8
  },
  patternBanner: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
    marginVertical: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#0284c7'
  },
  patternText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369a1'
  },
  difficultyBadge: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 8
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: '700'
  },
  markingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10
  },
  markingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0'
  },
  markingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065f46'
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 2
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800'
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600'
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    textAlign: 'center',
    fontWeight: '600'
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 10
  },
  retryBtnText: {
    color: '#ffffff',
    fontWeight: '700'
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a'
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 17
  }
});
