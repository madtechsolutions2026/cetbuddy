import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Image,
  Alert
} from 'react-native';
import {
  Search,
  SlidersHorizontal,
  BadgeCheck,
  Briefcase,
  MapPin,
  Calendar,
  MessageSquare,
  GraduationCap,
  X,
  ArrowUpDown,
  AlertCircle
} from 'lucide-react-native';
import Svg, { Rect, Path, Polygon, Circle } from 'react-native-svg';
import { API } from '../../services/api';
import { TutorProfile, DemoBooking } from '../../types';
import { TutorDetailScreen } from './TutorDetailScreen';
import { SubscriptionModal } from '../../components/common/SubscriptionModal';

const SchoolBooksIcon = () => (
  <View style={styles.catIconWrap}>
    <Svg width="32" height="28" viewBox="0 0 32 28" fill="none">
      <Rect x="2" y="3" width="7" height="22" rx="1.5" fill="#4ade80" />
      <Rect x="2" y="3" width="2" height="22" rx="0.5" fill="#22c55e" />
      <Rect x="11" y="1" width="7" height="24" rx="1.5" fill="#f43f5e" />
      <Rect x="11" y="1" width="2" height="24" rx="0.5" fill="#e11d48" />
      <Rect x="20" y="5" width="7" height="20" rx="1.5" fill="#38bdf8" />
      <Rect x="20" y="5" width="2" height="20" rx="0.5" fill="#0284c7" />
    </Svg>
  </View>
);

const CompetitiveCapIcon = () => (
  <View style={styles.catIconWrap}>
    <Svg width="32" height="28" viewBox="0 0 32 28" fill="none">
      <Path d="M7 13.5C7 17 10.5 19 15 19C19.5 19 23 17 23 13.5" fill="#3b0764" />
      <Polygon points="15,4 28,10.5 15,17 2,10.5" fill="#581c87" />
      <Circle cx="15" cy="10.5" r="1.5" fill="#f59e0b" />
      <Path d="M15 10.5 Q20.5 12.5 22 17" stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" />
      <Circle cx="22" cy="18" r="1.8" fill="#d97706" />
    </Svg>
  </View>
);

interface Props {
  onOpenChat: (conversationId: number | string, peerName: string) => void;
  initialTutorId?: number | string | null;
}

interface FilterState {
  category: 'all' | 'school' | 'competitive';
  board: string;
  exam: string;
  subject: string;
  location: string;
  state: string;
  district: string;
  gender: string;
  qualification: string;
  min_experience: string;
  class_level: string;
  language: string;
  mode: string;
  day: string;
  time_slot: string;
}

const EMPTY_FILTERS: FilterState = {
  category: 'all',
  board: 'All',
  exam: 'All',
  subject: 'All',
  location: '',
  state: 'All',
  district: '',
  gender: 'Any',
  qualification: '',
  min_experience: '',
  class_level: 'All',
  language: 'All',
  mode: 'both',
  day: 'All',
  time_slot: ''
};

export const TutorScreen: React.FC<Props> = ({ onOpenChat, initialTutorId }) => {
  const [activeSubTab, setActiveSubTab] = useState<'browse' | 'bookings'>('browse');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'school' | 'competitive'>('all');
  const [selectedTutorId, setSelectedTutorId] = useState<number | string | null>(initialTutorId || null);
  const [openDemoDirectly, setOpenDemoDirectly] = useState(false);
  const [subModalVisible, setSubModalVisible] = useState(false);

  const handleSelectTutor = async (tutorId: number | string, isDemo: boolean) => {
    try {
      const accessRes = await API.checkFreemiumAccess('tutor_profile', tutorId);
      if (accessRes && accessRes.allowed === false) {
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }
    setSelectedTutorId(tutorId);
    setOpenDemoDirectly(isDemo);
  };

  const [tutors, setTutors] = useState<TutorProfile[]>([]);
  const [loadingTutors, setLoadingTutors] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tutorsError, setTutorsError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'experience_desc' | 'availability' | 'experience_asc'>('experience_desc');
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  const [filterOptions, setFilterOptions] = useState<any>({
    subjects: ['Mathematics', 'Physics', 'Chemistry'],
    languages: ['English', 'Telugu', 'Hindi'],
    classes_taught: ['Intermediate 1st Year', 'Intermediate 2nd Year', 'EAPCET Long Term'],
    states: ['AP', 'TS'],
    districts: [],
    qualifications: [],
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    time_slots: []
  });

  // Bookings & Tuition Requests
  const [demoBookings, setDemoBookings] = useState<DemoBooking[]>([]);
  const [tuitionRequests, setTuitionRequests] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  useEffect(() => {
    if (initialTutorId) setSelectedTutorId(initialTutorId);
  }, [initialTutorId]);

  const loadFilterOptions = useCallback(async () => {
    try {
      const res = await API.getTutorFilterOptions();
      if (res.success && res.options) {
        setFilterOptions(res.options);
      }
    } catch {
      // Keep default options
    }
  }, []);

  const loadTutors = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoadingTutors(true);
      setTutorsError(null);

      // Safety watchdog: ensure loading spinner never hangs indefinitely
      const safetyTimeout = setTimeout(() => {
        setLoadingTutors(false);
        setTutorsError('Tutor directory took too long to respond. Tap Retry to reload.');
      }, 9000);

      try {
        const params: string[] = [];
        if (searchQuery.trim()) params.push(`search=${encodeURIComponent(searchQuery.trim())}`);
        params.push(`sort=${encodeURIComponent(sortBy)}`);

        if (selectedCategory && selectedCategory !== 'all') {
          params.push(`category=${encodeURIComponent(selectedCategory)}`);
        }
        if (appliedFilters.board && appliedFilters.board !== 'All' && appliedFilters.board !== 'All Boards') {
          params.push(`board=${encodeURIComponent(appliedFilters.board)}`);
        }
        if (appliedFilters.exam && appliedFilters.exam !== 'All' && appliedFilters.exam !== 'All Exams') {
          params.push(`exam=${encodeURIComponent(appliedFilters.exam)}`);
        }

        if (appliedFilters.subject && appliedFilters.subject !== 'All') {
          params.push(`subject=${encodeURIComponent(appliedFilters.subject)}`);
        }
        if (appliedFilters.location.trim()) {
          params.push(`location=${encodeURIComponent(appliedFilters.location.trim())}`);
        }
        if (appliedFilters.state && appliedFilters.state !== 'All') {
          params.push(`state=${encodeURIComponent(appliedFilters.state)}`);
        }
        if (appliedFilters.district.trim() && appliedFilters.district !== 'All') {
          params.push(`district=${encodeURIComponent(appliedFilters.district.trim())}`);
        }
        if (appliedFilters.gender && appliedFilters.gender !== 'Any') {
          params.push(`gender=${encodeURIComponent(appliedFilters.gender)}`);
        }
        if (appliedFilters.qualification.trim() && appliedFilters.qualification !== 'All') {
          params.push(`qualification=${encodeURIComponent(appliedFilters.qualification.trim())}`);
        }
        if (appliedFilters.min_experience.trim()) {
          params.push(`min_experience=${encodeURIComponent(appliedFilters.min_experience.trim())}`);
        }
        if (appliedFilters.class_level && appliedFilters.class_level !== 'All') {
          params.push(`class_level=${encodeURIComponent(appliedFilters.class_level)}`);
        }
        if (appliedFilters.language && appliedFilters.language !== 'All') {
          params.push(`language=${encodeURIComponent(appliedFilters.language)}`);
        }
        if (appliedFilters.mode && appliedFilters.mode !== 'both') {
          params.push(`mode=${encodeURIComponent(appliedFilters.mode)}`);
        }
        if (appliedFilters.day && appliedFilters.day !== 'All') {
          params.push(`day=${encodeURIComponent(appliedFilters.day)}`);
        }
        if (appliedFilters.time_slot.trim()) {
          params.push(`time_slot=${encodeURIComponent(appliedFilters.time_slot.trim())}`);
        }

        const qs = params.length > 0 ? `?${params.join('&')}` : '';
        const res = await API.getTutors(qs);
        clearTimeout(safetyTimeout);
        if (res.success) {
          setTutors(res.tutors || []);
        } else {
          setTutorsError(res.message || 'Failed loading tutors.');
        }
      } catch (err: any) {
        clearTimeout(safetyTimeout);
        setTutorsError(err?.message || 'Unable to connect to tutor directory.');
      } finally {
        clearTimeout(safetyTimeout);
        setLoadingTutors(false);
        setRefreshing(false);
      }
    },
    [searchQuery, sortBy, appliedFilters, selectedCategory]
  );

  const loadMyBookingsAndRequests = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const [demoRes, reqRes] = await Promise.all([API.getMyDemoBookings(), API.getMyTutorRequests()]);
      if (demoRes.success) setDemoBookings(demoRes.bookings || []);
      if (reqRes.success) setTuitionRequests(reqRes.requests || []);
    } catch {
      // Handled smoothly
    } finally {
      setLoadingBookings(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFilterOptions();
  }, [loadFilterOptions]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTutors(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [loadTutors]);

  useEffect(() => {
    if (activeSubTab === 'bookings') {
      loadMyBookingsAndRequests();
    }
  }, [activeSubTab, loadMyBookingsAndRequests]);

  const activeFilterCount = (() => {
    let n = 0;
    if (appliedFilters.subject !== 'All') n++;
    if (appliedFilters.location.trim()) n++;
    if (appliedFilters.state !== 'All') n++;
    if (appliedFilters.district.trim()) n++;
    if (appliedFilters.gender !== 'Any') n++;
    if (appliedFilters.qualification.trim()) n++;
    if (appliedFilters.min_experience.trim()) n++;
    if (appliedFilters.class_level !== 'All') n++;
    if (appliedFilters.language !== 'All') n++;
    if (appliedFilters.mode !== 'both') n++;
    if (appliedFilters.day !== 'All') n++;
    if (appliedFilters.time_slot.trim()) n++;
    return n;
  })();

  const handleApplyFilters = () => {
    setAppliedFilters(draftFilters);
    setFilterModalVisible(false);
  };

  const handleClearFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setFilterModalVisible(false);
  };

  const handleCancelDemo = async (bookingId: number) => {
    try {
      const res = await API.cancelDemoBooking(bookingId);
      if (res.success) {
        loadMyBookingsAndRequests();
      }
    } catch (err: any) {
      Alert.alert('Cannot Cancel', err?.message || 'Failed cancelling demo.');
    }
  };

  const handleRespondReschedule = async (bookingId: number, accept: boolean) => {
    try {
      const res = await API.respondReschedule(bookingId, accept);
      if (res.success) {
        loadMyBookingsAndRequests();
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed responding to reschedule.');
    }
  };

  // Student Demo Feedback Modal State
  const [feedbackBooking, setFeedbackBooking] = useState<any | null>(null);
  const [feedbackResult, setFeedbackResult] = useState<'SUCCESSFUL' | 'NOT_SUCCESSFUL'>('SUCCESSFUL');
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackRemarks, setFeedbackRemarks] = useState<string>('');
  const [submittingFeedback, setSubmittingFeedback] = useState<boolean>(false);

  const handleSubmitFeedback = async () => {
    if (!feedbackBooking) return;
    setSubmittingFeedback(true);
    try {
      const res = await API.submitDemoFeedback(feedbackBooking.id, {
        feedback_result: feedbackResult,
        rating: feedbackRating,
        remarks: feedbackRemarks.trim()
      });
      if (res.success) {
        Alert.alert('Feedback Submitted', 'Thank you! Your feedback has been sent to the tutor and administration.');
        setFeedbackBooking(null);
        setFeedbackRemarks('');
        loadMyBookingsAndRequests();
      } else {
        Alert.alert('Failed', res.message || 'Unable to submit feedback.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed submitting feedback.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const getStatusStyle = (status: string) => {
    const s = String(status).toUpperCase();
    if (s === 'ACCEPTED' || s === 'DEMO_SUCCESSFUL') return { bg: '#d1fae5', text: '#059669' };
    if (s === 'REJECTED' || s === 'DEMO_FAILED' || s === 'CANCELLED') return { bg: '#fee2e2', text: '#dc2626' };
    if (s === 'RESCHEDULE_REQUESTED') return { bg: '#fef3c7', text: '#b45309' };
    return { bg: '#e0f2fe', text: '#0284c7' };
  };

  if (selectedTutorId) {
    return (
      <TutorDetailScreen
        tutorId={selectedTutorId}
        initialOpenDemo={openDemoDirectly}
        onBack={() => {
          setSelectedTutorId(null);
          setOpenDemoDirectly(false);
        }}
        onBookedDemo={() => {
          loadTutors(true);
          loadMyBookingsAndRequests();
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Find a Tutor</Text>
        <Text style={styles.headerSub}>Verified EAPCET faculty • Book 1-on-1 demo sessions</Text>
        <View style={styles.subTabRow}>
          <TouchableOpacity
            style={[styles.subTab, activeSubTab === 'browse' && styles.subTabActive]}
            onPress={() => setActiveSubTab('browse')}
          >
            <Text style={[styles.subTabText, activeSubTab === 'browse' && styles.subTabTextActive]}>
              Browse Tutors
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.subTab, activeSubTab === 'bookings' && styles.subTabActive]}
            onPress={() => setActiveSubTab('bookings')}
          >
            <Text style={[styles.subTabText, activeSubTab === 'bookings' && styles.subTabTextActive]}>
              My Demos & Requests
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {activeSubTab === 'browse' ? (
        <>
          {/* Two Category Cards matching user reference */}
          <View style={styles.categoryContainer}>
            <TouchableOpacity
              style={[
                styles.categoryCard,
                styles.schoolCard,
                selectedCategory === 'school' && styles.schoolCardActive
              ]}
              onPress={() => {
                setSelectedCategory((prev) => (prev === 'school' ? 'all' : 'school'));
              }}
              activeOpacity={0.88}
            >
              <SchoolBooksIcon />
              <Text style={styles.categoryTitle}>School & Intermediate</Text>
              <Text style={styles.categorySubText}>Nursery to Class 12</Text>
              <Text style={styles.categorySubText}>CBSE, ICSE, AP & TG Boards</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.categoryCard,
                styles.competitiveCard,
                selectedCategory === 'competitive' && styles.competitiveCardActive
              ]}
              onPress={() => {
                setSelectedCategory((prev) => (prev === 'competitive' ? 'all' : 'competitive'));
              }}
              activeOpacity={0.88}
            >
              <CompetitiveCapIcon />
              <Text style={styles.categoryTitle}>Competitive Exams</Text>
              <Text style={styles.categoryCompSubText}>EAPCET, JEE, NEET</Text>
              <Text style={styles.categoryCompSubText}>Subject-specialist tutors</Text>
            </TouchableOpacity>
          </View>

          {/* Quick Category Filter Bar */}
          {selectedCategory !== 'all' && (
            <View style={styles.quickFilterBar}>
              <View style={styles.catStatusRow}>
                <Text style={styles.catStatusText}>
                  {selectedCategory === 'school'
                    ? '📚 Showing School & Intermediate Tutors'
                    : '🎓 Showing Competitive Exam Tutors'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setSelectedCategory('all');
                    setAppliedFilters((f) => ({ ...f, class_level: 'All', board: 'All', exam: 'All' }));
                  }}
                >
                  <Text style={styles.clearCatText}>Clear Filter</Text>
                </TouchableOpacity>
              </View>

              {selectedCategory === 'school' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickChipsRow}>
                  {['All Classes', 'Nursery - UKG', 'Class 1 - 5', 'Class 6 - 8', 'Class 9 - 10', 'Class 11 / Inter 1st Year', 'Class 12 / Inter 2nd Year'].map((cls) => {
                    const active = appliedFilters.class_level === cls || (cls === 'All Classes' && appliedFilters.class_level === 'All');
                    return (
                      <TouchableOpacity
                        key={cls}
                        style={[styles.quickChip, active && styles.quickChipActive]}
                        onPress={() => setAppliedFilters((f) => ({ ...f, class_level: cls === 'All Classes' ? 'All' : cls }))}
                      >
                        <Text style={[styles.quickChipText, active && styles.quickChipTextActive]}>{cls}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {selectedCategory === 'competitive' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickChipsRow}>
                  {['All Exams', 'AP EAPCET', 'TG EAPCET', 'JEE Main', 'JEE Advanced', 'NEET'].map((ex) => {
                    const active = appliedFilters.exam === ex || (ex === 'All Exams' && (appliedFilters.exam === 'All' || !appliedFilters.exam));
                    return (
                      <TouchableOpacity
                        key={ex}
                        style={[styles.quickChip, styles.compQuickChip, active && styles.compQuickChipActive]}
                        onPress={() => setAppliedFilters((f) => ({ ...f, exam: ex === 'All Exams' ? 'All' : ex }))}
                      >
                        <Text style={[styles.quickChipText, active && styles.quickChipTextActive]}>{ex}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          )}

          {/* Search + Filter Trigger + Sort */}
          <View style={styles.controlsWrap}>
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Search size={17} color="#64748b" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search tutor, subject, college, location..."
                  placeholderTextColor="#94a3b8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery ? (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <X size={16} color="#94a3b8" />
                  </TouchableOpacity>
                ) : null}
              </View>

              <TouchableOpacity
                style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
                onPress={() => {
                  setDraftFilters(appliedFilters);
                  setFilterModalVisible(true);
                }}
              >
                <SlidersHorizontal size={17} color={activeFilterCount > 0 ? '#ffffff' : '#0284c7'} />
                <Text style={[styles.filterBtnText, activeFilterCount > 0 && { color: '#ffffff' }]}>
                  Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </Text>
              </TouchableOpacity>
            </View>

            {/* State Filter Tabs: All, Andhra Pradesh, Telangana */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {[
                { id: 'All', label: 'All Tutors' },
                { id: 'AP', label: '🏛️ Andhra Pradesh' },
                { id: 'TS', label: '🏛️ Telangana' }
              ].map((st) => {
                const active = (appliedFilters.state || 'All') === st.id;
                return (
                  <TouchableOpacity
                    key={st.id}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? '#0284c7' : '#f1f5f9',
                      borderWidth: 1,
                      borderColor: active ? '#0284c7' : '#e2e8f0'
                    }}
                    onPress={() => setAppliedFilters((f) => ({ ...f, state: st.id }))}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: active ? '#ffffff' : '#475569'
                      }}
                    >
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick MPC Subject Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 8 }}>
              {['All Subjects', 'Mathematics', 'Physics', 'Chemistry'].map((sub) => {
                const active = (appliedFilters.subject || 'All') === (sub === 'All Subjects' ? 'All' : sub);
                return (
                  <TouchableOpacity
                    key={sub}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 5,
                      borderRadius: 16,
                      backgroundColor: active ? '#0f172a' : '#f8fafc',
                      borderWidth: 1,
                      borderColor: active ? '#0f172a' : '#cbd5e1'
                    }}
                    onPress={() => setAppliedFilters((f) => ({ ...f, subject: sub === 'All Subjects' ? 'All' : sub }))}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#ffffff' : '#475569' }}>
                      {sub}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.sortMetaRow}>
              <Text style={styles.countText}>
                {loadingTutors ? 'Searching...' : `${tutors.length} matching tutor${tutors.length === 1 ? '' : 's'}`}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {(
                  [
                    { id: 'experience_desc', label: 'Exp: High-Low' },
                    { id: 'availability', label: 'Most Slots' },
                    { id: 'experience_asc', label: 'Exp: Low-High' }
                  ] as const
                ).map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[styles.sortPill, sortBy === s.id && styles.sortPillActive]}
                    onPress={() => setSortBy(s.id)}
                  >
                    <ArrowUpDown size={11} color={sortBy === s.id ? '#ffffff' : '#475569'} />
                    <Text style={[styles.sortText, sortBy === s.id && styles.sortTextActive]}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>

          {loadingTutors ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#0284c7" />
              <Text style={styles.loadingText}>Finding verified tutors...</Text>
            </View>
          ) : tutorsError ? (
            <View style={styles.center}>
              <AlertCircle size={40} color="#ef4444" />
              <Text style={styles.errorText}>{tutorsError}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={() => loadTutors(false)}>
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadTutors(true);
                  }}
                  colors={['#0284c7']}
                />
              }
            >
              {tutors.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <GraduationCap size={46} color="#cbd5e1" />
                  <Text style={styles.emptyTitle}>No Tutors Match Your Filters</Text>
                  <Text style={styles.emptySub}>
                    Try relaxing subject, location, or slot filters to see all verified tutors.
                  </Text>
                  <TouchableOpacity style={styles.clearEmptyBtn} onPress={handleClearFilters}>
                    <Text style={styles.clearEmptyBtnText}>Clear All Filters</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                tutors.map((t) => {
                  const initials = (t.full_name || 'ET')
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  const photo = t.photo_url || t.avatar_url;

                  return (
                    <View key={String(t.id)} style={styles.card}>
                      <View style={styles.cardTop}>
                        {photo ? (
                          <Image source={{ uri: photo }} style={styles.avatarImg} />
                        ) : (
                          <View style={styles.avatarCircle}>
                            <Text style={styles.avatarInitials}>{initials}</Text>
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <View style={styles.nameRow}>
                            <Text style={styles.tutorName} numberOfLines={1}>{t.full_name}</Text>
                            <BadgeCheck size={16} color="#059669" />
                            {t.state ? (
                              <View
                                style={{
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                  borderRadius: 6,
                                  backgroundColor: t.state === 'AP' ? '#e0f2fe' : '#f3e8ff',
                                  marginLeft: 'auto'
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10,
                                    fontWeight: '800',
                                    color: t.state === 'AP' ? '#0369a1' : '#7e22ce'
                                  }}
                                >
                                  {t.state === 'AP' ? 'AP Faculty' : 'TS Faculty'}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.qualText} numberOfLines={1}>
                            {t.qualification}
                            {t.college_university ? ` • ${t.college_university}` : ''}
                          </Text>
                          <Text style={styles.subjText} numberOfLines={1}>
                            Subjects: {t.subjects}
                          </Text>
                        </View>
                      </View>

                      {/* Classes & Boards / Exams Breakdown */}
                      <View style={styles.detailsBox}>
                        {t.classes_taught ? (
                          <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Classes:</Text>
                            <Text style={styles.detailValue} numberOfLines={1}>{t.classes_taught}</Text>
                          </View>
                        ) : null}

                        {t.boards_taught ? (
                          <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Boards:</Text>
                            <Text style={styles.detailValue} numberOfLines={1}>{t.boards_taught}</Text>
                          </View>
                        ) : null}

                        {t.competitive_exams ? (
                          <View style={styles.detailRow}>
                            <Text style={[styles.detailLabel, { color: '#7c3aed' }]}>Exams:</Text>
                            <Text style={[styles.detailValue, { color: '#6b21a8' }]} numberOfLines={1}>
                              {t.competitive_exams}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.metaChips}>
                        <View style={styles.metaChip}>
                          <Briefcase size={12} color="#475569" />
                          <Text style={styles.metaChipText}>{t.experience_years} yrs exp</Text>
                        </View>
                        <View style={styles.metaChip}>
                          <MapPin size={12} color="#475569" />
                          <Text style={styles.metaChipText}>{t.location || 'Online'}</Text>
                        </View>
                        <View style={styles.modePill}>
                          <Text style={styles.modePillText}>{t.teaching_mode}</Text>
                        </View>
                        {Number(t.available_slots_count || 0) > 0 && (
                          <View style={styles.slotsBadge}>
                            <Calendar size={11} color="#059669" />
                            <Text style={styles.slotsBadgeText}>{t.available_slots_count} demo slots</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.cardActionsRow}>
                        <TouchableOpacity
                          style={styles.viewProfileBtn}
                          onPress={() => handleSelectTutor(t.user_id || t.id, false)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.viewProfileBtnText}>View Profile</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.bookDemoBtn}
                          onPress={() => handleSelectTutor(t.user_id || t.id, true)}
                          activeOpacity={0.8}
                        >
                          <Calendar size={13} color="#ffffff" />
                          <Text style={styles.bookDemoBtnText}>Book Demo</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          )}
        </>
      ) : (
        /* My Demo Bookings & Requests */
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadMyBookingsAndRequests();
              }}
              colors={['#0284c7']}
            />
          }
        >
          {loadingBookings ? (
            <ActivityIndicator size="large" color="#0284c7" style={{ marginTop: 40 }} />
          ) : (
            <>
              <Text style={styles.groupTitle}>My Demo Bookings ({demoBookings.length})</Text>
              {demoBookings.length === 0 ? (
                <View style={styles.emptyMiniCard}>
                  <Text style={styles.emptyMiniText}>
                    You haven't booked any demo classes yet. Open any verified tutor profile to request one.
                  </Text>
                </View>
              ) : (
                demoBookings.map((b) => {
                  const stStyle = getStatusStyle(b.status);
                  const dateOnly = String(b.booking_date).slice(0, 10);
                  return (
                    <View key={String(b.id)} style={styles.bookingCard}>
                      <View style={styles.bookingTop}>
                        <Text style={styles.bookingTutor}>{b.tutor_name || `Tutor #${b.tutor_id}`}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: stStyle.bg }]}>
                          <Text style={[styles.statusBadgeText, { color: stStyle.text }]}>
                            {String(b.status).replace(/_/g, ' ')}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.bookingSubj}>{b.subject} • {b.class_level}</Text>
                      <Text style={styles.bookingTime}>
                        Scheduled: {dateOnly} • {String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)}
                      </Text>

                      {b.status === 'RESCHEDULE_REQUESTED' && b.proposed_date ? (
                        <View style={styles.reschedBox}>
                          <Text style={styles.reschedTitle}>
                            Tutor Proposed New Slot: {String(b.proposed_date).slice(0, 10)} (
                            {String(b.proposed_start_time || '').slice(0, 5)}–{String(b.proposed_end_time || '').slice(0, 5)})
                          </Text>
                          {b.reschedule_note ? <Text style={styles.reschedNote}>{b.reschedule_note}</Text> : null}
                          <View style={styles.reschedActions}>
                            <TouchableOpacity
                              style={styles.acceptReschedBtn}
                              onPress={() => handleRespondReschedule(b.id, true)}
                            >
                              <Text style={styles.acceptReschedText}>Accept Time</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.declineReschedBtn}
                              onPress={() => handleRespondReschedule(b.id, false)}
                            >
                              <Text style={styles.declineReschedText}>Decline</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : null}

                      {/* Student Evaluation Result */}
                      {(b.student_feedback_result === 'SUCCESSFUL' || b.student_feedback_result === 'NOT_SUCCESSFUL') ? (
                        <View
                          style={[
                            styles.resultBox,
                            b.student_feedback_result === 'SUCCESSFUL' ? styles.resultBoxOk : styles.resultBoxFail
                          ]}
                        >
                          <Text style={styles.resultTitle}>
                            Student Feedback: {b.student_feedback_result === 'SUCCESSFUL' ? 'Successful' : 'Not Successful'}
                          </Text>
                          {b.student_rating ? (
                            <Text style={styles.resultRatingText}>Rating: {'★'.repeat(b.student_rating)}{'☆'.repeat(5 - b.student_rating)} ({b.student_rating}/5)</Text>
                          ) : null}
                          {b.student_remarks ? <Text style={styles.resultRemarks}>"{b.student_remarks}"</Text> : null}
                        </View>
                      ) : (b.status === 'COMPLETED' || b.demo_result === 'DEMO_SUCCESSFUL' || b.demo_result === 'DEMO_FAILED') ? (
                        <View style={styles.feedbackPromptBox}>
                          <Text style={styles.feedbackPromptTitle}>Class Completed • Feedback Requested</Text>
                          <Text style={styles.feedbackPromptSub}>
                            Please evaluate your demo class with {b.tutor_name || 'the tutor'}.
                          </Text>
                          <TouchableOpacity
                            style={styles.submitFeedbackBtn}
                            onPress={() => {
                              setFeedbackBooking(b);
                              setFeedbackResult('SUCCESSFUL');
                              setFeedbackRating(5);
                              setFeedbackRemarks('');
                            }}
                          >
                            <Text style={styles.submitFeedbackBtnText}>Submit Demo Feedback</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}

                      {['PENDING', 'ACCEPTED'].includes(b.status) && (
                        <TouchableOpacity style={styles.cancelDemoBtn} onPress={() => handleCancelDemo(b.id)}>
                          <Text style={styles.cancelDemoText}>Cancel Demo Request</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}

              <Text style={[styles.groupTitle, { marginTop: 18 }]}>
                My Tuition Requests ({tuitionRequests.length})
              </Text>
              {tuitionRequests.length === 0 ? (
                <View style={styles.emptyMiniCard}>
                  <Text style={styles.emptyMiniText}>No tuition inquiries sent yet.</Text>
                </View>
              ) : (
                tuitionRequests.map((req) => {
                  const accepted = String(req.status).toLowerCase() === 'accepted';
                  return (
                    <View key={String(req.id)} style={styles.bookingCard}>
                      <View style={styles.bookingTop}>
                        <Text style={styles.bookingTutor}>{req.tutor_name || `Tutor #${req.tutor_id}`}</Text>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: accepted ? '#d1fae5' : '#f1f5f9' }
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: accepted ? '#059669' : '#475569' }
                            ]}
                          >
                            {String(req.status).toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.bookingSubj}>{req.subject} • {req.preferred_mode}</Text>
                      {accepted && (
                        <TouchableOpacity
                          style={styles.chatBtn}
                          onPress={() => onOpenChat(req.id, req.tutor_name || 'Tutor')}
                        >
                          <MessageSquare size={15} color="#ffffff" />
                          <Text style={styles.chatBtnText}>Open Messages</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* 12-Filter Advanced Filters Modal */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.filterSheet}>
            <View style={styles.filterSheetHead}>
              <Text style={styles.filterSheetTitle}>Filter Verified Tutors</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <X size={21} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
              {/* 1. Subject */}
              <Text style={styles.fLabel}>1. Subject</Text>
              <View style={styles.pillGroup}>
                {['All', ...filterOptions.subjects].map((s: string) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.fPill, draftFilters.subject === s && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, subject: s }))}
                  >
                    <Text style={[styles.fPillText, draftFilters.subject === s && styles.fPillTextActive]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 2. Location */}
              <Text style={styles.fLabel}>2. Location / City</Text>
              <TextInput
                style={styles.fInput}
                placeholder="e.g., Vijayawada, Madhapur, Online"
                placeholderTextColor="#94a3b8"
                value={draftFilters.location}
                onChangeText={(v) => setDraftFilters((f) => ({ ...f, location: v }))}
              />

              {/* 3. State Filter: Andhra Pradesh / Telangana */}
              <Text style={styles.fLabel}>3. State (Andhra Pradesh / Telangana)</Text>
              <View style={styles.pillGroup}>
                {[
                  { id: 'All', label: 'All States' },
                  { id: 'AP', label: 'Andhra Pradesh' },
                  { id: 'TS', label: 'Telangana' }
                ].map((st) => (
                  <TouchableOpacity
                    key={st.id}
                    style={[styles.fPill, draftFilters.state === st.id && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, state: st.id }))}
                  >
                    <Text style={[styles.fPillText, draftFilters.state === st.id && styles.fPillTextActive]}>{st.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 4. District */}
              <Text style={styles.fLabel}>4. District</Text>
              <TextInput
                style={styles.fInput}
                placeholder="e.g., Guntur, Hyderabad, Krishna"
                placeholderTextColor="#94a3b8"
                value={draftFilters.district}
                onChangeText={(v) => setDraftFilters((f) => ({ ...f, district: v }))}
              />
              {filterOptions.districts?.length > 0 && (
                <View style={[styles.pillGroup, { marginTop: 6 }]}>
                  {filterOptions.districts.map((d: string) => (
                    <TouchableOpacity
                      key={d}
                      style={[styles.fPill, draftFilters.district === d && styles.fPillActive]}
                      onPress={() => setDraftFilters((f) => ({ ...f, district: d }))}
                    >
                      <Text style={[styles.fPillText, draftFilters.district === d && styles.fPillTextActive]}>{d}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* 5. Gender */}
              <Text style={styles.fLabel}>5. Gender</Text>
              <View style={styles.pillGroup}>
                {['Any', 'Male', 'Female'].map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.fPill, draftFilters.gender === g && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, gender: g }))}
                  >
                    <Text style={[styles.fPillText, draftFilters.gender === g && styles.fPillTextActive]}>{g}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 6. Qualification */}
              <Text style={styles.fLabel}>6. Qualification</Text>
              <TextInput
                style={styles.fInput}
                placeholder="e.g., M.Sc, B.Tech, Ph.D, IIT, NIT"
                placeholderTextColor="#94a3b8"
                value={draftFilters.qualification}
                onChangeText={(v) => setDraftFilters((f) => ({ ...f, qualification: v }))}
              />

              {/* 7. Teaching Experience */}
              <Text style={styles.fLabel}>7. Minimum Teaching Experience (Years)</Text>
              <View style={styles.pillGroup}>
                {[
                  { label: 'Any', val: '' },
                  { label: '2+ Years', val: '2' },
                  { label: '5+ Years', val: '5' },
                  { label: '10+ Years', val: '10' }
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.label}
                    style={[styles.fPill, draftFilters.min_experience === opt.val && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, min_experience: opt.val }))}
                  >
                    <Text
                      style={[
                        styles.fPillText,
                        draftFilters.min_experience === opt.val && styles.fPillTextActive
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 8. Class Level */}
              <Text style={styles.fLabel}>8. Class Level</Text>
              <View style={styles.pillGroup}>
                {['All', ...filterOptions.classes_taught].map((cl: string) => (
                  <TouchableOpacity
                    key={cl}
                    style={[styles.fPill, draftFilters.class_level === cl && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, class_level: cl }))}
                  >
                    <Text style={[styles.fPillText, draftFilters.class_level === cl && styles.fPillTextActive]}>
                      {cl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 9. Teaching Language */}
              <Text style={styles.fLabel}>9. Teaching Language</Text>
              <View style={styles.pillGroup}>
                {['All', ...filterOptions.languages].map((lang: string) => (
                  <TouchableOpacity
                    key={lang}
                    style={[styles.fPill, draftFilters.language === lang && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, language: lang }))}
                  >
                    <Text style={[styles.fPillText, draftFilters.language === lang && styles.fPillTextActive]}>
                      {lang}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 10. Teaching Mode */}
              <Text style={styles.fLabel}>10. Teaching Mode</Text>
              <View style={styles.pillGroup}>
                {[
                  { label: 'Online & Offline', val: 'both' },
                  { label: 'Online Only', val: 'online' },
                  { label: 'Offline Only', val: 'offline' }
                ].map((m) => (
                  <TouchableOpacity
                    key={m.val}
                    style={[styles.fPill, draftFilters.mode === m.val && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, mode: m.val }))}
                  >
                    <Text style={[styles.fPillText, draftFilters.mode === m.val && styles.fPillTextActive]}>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 11. Available Days */}
              <Text style={styles.fLabel}>11. Available Days</Text>
              <View style={styles.pillGroup}>
                {['All', ...filterOptions.days].map((d: string) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.fPill, draftFilters.day === d && styles.fPillActive]}
                    onPress={() => setDraftFilters((f) => ({ ...f, day: d }))}
                  >
                    <Text style={[styles.fPillText, draftFilters.day === d && styles.fPillTextActive]}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 12. Available Time Slots */}
              <Text style={styles.fLabel}>12. Available Time Slot</Text>
              <TextInput
                style={styles.fInput}
                placeholder="e.g., 18:00, Evening, Morning"
                placeholderTextColor="#94a3b8"
                value={draftFilters.time_slot}
                onChangeText={(v) => setDraftFilters((f) => ({ ...f, time_slot: v }))}
              />
              {filterOptions.time_slots?.length > 0 && (
                <View style={[styles.pillGroup, { marginTop: 6 }]}>
                  {filterOptions.time_slots.map((ts: string) => (
                    <TouchableOpacity
                      key={ts}
                      style={[styles.fPill, draftFilters.time_slot === ts && styles.fPillActive]}
                      onPress={() => setDraftFilters((f) => ({ ...f, time_slot: ts }))}
                    >
                      <Text style={[styles.fPillText, draftFilters.time_slot === ts && styles.fPillTextActive]}>
                        {ts}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </ScrollView>

            <View style={styles.filterActionsRow}>
              <TouchableOpacity style={styles.clearFiltersBtn} onPress={handleClearFilters}>
                <Text style={styles.clearFiltersText}>Clear Filters</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyFiltersBtn} onPress={handleApplyFilters}>
                <Text style={styles.applyFiltersText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Student Demo Feedback Modal */}
      {feedbackBooking && (
        <Modal
          visible={Boolean(feedbackBooking)}
          transparent
          animationType="fade"
          onRequestClose={() => setFeedbackBooking(null)}
        >
          <View style={styles.feedbackModalOverlay}>
            <View style={styles.feedbackModalCard}>
              <View style={styles.feedbackModalHeader}>
                <Text style={styles.feedbackModalTitle}>Demo Class Evaluation</Text>
                <TouchableOpacity onPress={() => setFeedbackBooking(null)}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <Text style={styles.feedbackModalSub}>
                How was your {feedbackBooking.subject} demo session with {feedbackBooking.tutor_name || 'the tutor'}?
              </Text>

              {/* Result Choice: Successful or Not Successful */}
              <Text style={styles.fbSectionLabel}>Demo Result *</Text>
              <View style={styles.resultChoiceRow}>
                <TouchableOpacity
                  style={[
                    styles.resultChoiceBtn,
                    styles.resultChoiceSuccess,
                    feedbackResult === 'SUCCESSFUL' && styles.resultChoiceSuccessActive
                  ]}
                  onPress={() => setFeedbackResult('SUCCESSFUL')}
                >
                  <Text
                    style={[
                      styles.resultChoiceText,
                      feedbackResult === 'SUCCESSFUL' && styles.resultChoiceTextActive
                    ]}
                  >
                    ✓ Successful
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.resultChoiceBtn,
                    styles.resultChoiceFail,
                    feedbackResult === 'NOT_SUCCESSFUL' && styles.resultChoiceFailActive
                  ]}
                  onPress={() => setFeedbackResult('NOT_SUCCESSFUL')}
                >
                  <Text
                    style={[
                      styles.resultChoiceText,
                      feedbackResult === 'NOT_SUCCESSFUL' && styles.resultChoiceTextActive
                    ]}
                  >
                    ✕ Not Successful
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Rating */}
              <Text style={styles.fbSectionLabel}>Your Rating (1–5 Stars)</Text>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <TouchableOpacity key={s} onPress={() => setFeedbackRating(s)} style={{ padding: 4 }}>
                    <Text style={{ fontSize: 28, color: s <= feedbackRating ? '#eab308' : '#cbd5e1' }}>★</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Remarks */}
              <Text style={styles.fbSectionLabel}>Feedback Remarks (Optional)</Text>
              <TextInput
                style={styles.fbRemarksInput}
                multiline
                numberOfLines={3}
                placeholder="Share your thoughts on teaching clarity, pacing, understanding..."
                placeholderTextColor="#94a3b8"
                value={feedbackRemarks}
                onChangeText={setFeedbackRemarks}
              />

              <TouchableOpacity
                style={[styles.submitFeedbackModalBtn, submittingFeedback && { opacity: 0.7 }]}
                disabled={submittingFeedback}
                onPress={handleSubmitFeedback}
              >
                {submittingFeedback ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.submitFeedbackModalBtnText}>Submit Evaluation to Tutor &amp; Admin</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
      {/* Student Subscription Modal */}
      <SubscriptionModal
        visible={subModalVisible}
        onClose={() => setSubModalVisible(false)}
        onSuccess={() => setSubModalVisible(false)}
        featureName="Tutor Profiles & Demos"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 2, marginBottom: 12 },
  subTabRow: { flexDirection: 'row', gap: 8 },
  subTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center'
  },
  subTabActive: { backgroundColor: '#7c3aed' },
  subTabText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  subTabTextActive: { color: '#ffffff' },
  // 2 CATEGORY CARDS MATCHING MOCKUP
  categoryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 10,
    backgroundColor: '#ffffff'
  },
  categoryCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    minHeight: 124
  },
  catIconWrap: {
    marginBottom: 8,
    height: 30,
    justifyContent: 'center'
  },
  schoolCard: {
    backgroundColor: '#eff6ff',
    borderColor: '#dbeafe'
  },
  schoolCardActive: {
    borderColor: '#0284c7',
    backgroundColor: '#dbeafe',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 2
  },
  competitiveCard: {
    backgroundColor: '#f5f3ff',
    borderColor: '#ede9fe'
  },
  competitiveCardActive: {
    borderColor: '#7c3aed',
    backgroundColor: '#ede9fe',
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 2
  },
  categoryEmoji: { fontSize: 22, marginBottom: 6 },
  categoryTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  categorySubText: { fontSize: 12, color: '#334155', lineHeight: 17, fontWeight: '500' },
  categoryCompSubText: { fontSize: 12, color: '#5b21b6', lineHeight: 17, fontWeight: '500' },
  quickFilterBar: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  catStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6
  },
  catStatusText: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  clearCatText: { fontSize: 11, fontWeight: '700', color: '#0284c7' },
  quickChipsRow: { gap: 6, paddingVertical: 4 },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  quickChipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7'
  },
  quickChipText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  quickChipTextActive: { color: '#ffffff', fontWeight: '700' },
  compQuickChip: { borderColor: '#e9d5ff' },
  compQuickChipActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  detailsBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
    gap: 3
  },
  detailRow: { flexDirection: 'row', gap: 6 },
  detailLabel: { fontSize: 11, fontWeight: '800', color: '#475569', minWidth: 50 },
  detailValue: { fontSize: 11, color: '#334155', flex: 1, fontWeight: '600' },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10
  },
  viewProfileBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9'
  },
  viewProfileBtnText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  bookDemoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#0284c7'
  },
  bookDemoBtnText: { fontSize: 12, fontWeight: '800', color: '#ffffff' },
  controlsWrap: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10
  },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0f172a' },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 12,
    borderRadius: 12
  },
  filterBtnActive: { backgroundColor: '#0284c7' },
  filterBtnText: { fontSize: 12, fontWeight: '800', color: '#0284c7' },
  sortMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  countText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12
  },
  sortPillActive: { backgroundColor: '#0f172a' },
  sortText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  sortTextActive: { color: '#ffffff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  loadingText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  errorText: { fontSize: 14, color: '#ef4444', textAlign: 'center', fontWeight: '600' },
  retryBtn: { backgroundColor: '#0284c7', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { color: '#ffffff', fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 90 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  avatarImg: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#e2e8f0' },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#f3e8ff',
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarInitials: { fontSize: 17, fontWeight: '900', color: '#7c3aed' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tutorName: { fontSize: 16, fontWeight: '800', color: '#0f172a', flexShrink: 1 },
  qualText: { fontSize: 12, color: '#475569', marginTop: 2 },
  subjText: { fontSize: 12, fontWeight: '700', color: '#0284c7', marginTop: 2 },
  metaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  metaChipText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  modePill: { backgroundColor: '#f3e8ff', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  modePillText: { fontSize: 10, fontWeight: '800', color: '#7c3aed' },
  slotsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#d1fae5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  slotsBadgeText: { fontSize: 11, fontWeight: '800', color: '#059669' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10
  },
  langFoot: { fontSize: 11, color: '#64748b', flex: 1, paddingRight: 8 },
  viewBtn: { backgroundColor: '#7c3aed', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  viewBtnText: { fontSize: 11, fontWeight: '800', color: '#ffffff' },
  emptyWrap: { alignItems: 'center', paddingTop: 56, paddingHorizontal: 28, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 },
  clearEmptyBtn: { backgroundColor: '#0284c7', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  clearEmptyBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  groupTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  emptyMiniCard: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  emptyMiniText: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  bookingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  bookingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  bookingTutor: { fontSize: 15, fontWeight: '800', color: '#0f172a', flex: 1, paddingRight: 8 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusBadgeText: { fontSize: 10, fontWeight: '800' },
  bookingSubj: { fontSize: 13, fontWeight: '600', color: '#334155' },
  bookingTime: { fontSize: 12, color: '#64748b', marginTop: 3 },
  reschedBox: {
    marginTop: 10,
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    padding: 10
  },
  reschedTitle: { fontSize: 12, fontWeight: '800', color: '#92400e' },
  reschedNote: { fontSize: 12, color: '#78350f', marginTop: 3 },
  reschedActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  acceptReschedBtn: { backgroundColor: '#059669', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  acceptReschedText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  declineReschedBtn: { backgroundColor: '#dc2626', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  declineReschedText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  resultBox: { marginTop: 10, padding: 10, borderRadius: 10 },
  resultBoxOk: { backgroundColor: '#d1fae5' },
  resultBoxFail: { backgroundColor: '#fee2e2' },
  resultTitle: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  resultRatingText: { fontSize: 11, fontWeight: '700', color: '#854d0e', marginTop: 2 },
  resultRemarks: { fontSize: 12, color: '#334155', marginTop: 3 },
  feedbackPromptBox: {
    marginTop: 10,
    padding: 12,
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fde68a'
  },
  feedbackPromptTitle: { fontSize: 12, fontWeight: '800', color: '#92400e', marginBottom: 2 },
  feedbackPromptSub: { fontSize: 11, color: '#78350f', marginBottom: 8 },
  submitFeedbackBtn: {
    backgroundColor: '#d97706',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    alignSelf: 'flex-start'
  },
  submitFeedbackBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  feedbackModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  feedbackModalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5
  },
  feedbackModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  feedbackModalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  feedbackModalSub: { fontSize: 12, color: '#64748b', marginBottom: 14 },
  fbSectionLabel: { fontSize: 12, fontWeight: '800', color: '#334155', marginBottom: 6 },
  resultChoiceRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  resultChoiceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1.5
  },
  resultChoiceSuccess: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  resultChoiceSuccessActive: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  resultChoiceFail: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  resultChoiceFailActive: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
  resultChoiceText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  resultChoiceTextActive: { color: '#ffffff' },
  starRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  fbRemarksInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    color: '#0f172a',
    textAlignVertical: 'top',
    height: 72,
    marginBottom: 16
  },
  submitFeedbackModalBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center'
  },
  submitFeedbackModalBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  cancelDemoBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: '#fee2e2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  cancelDemoText: { fontSize: 11, fontWeight: '700', color: '#dc2626' },
  chatBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8
  },
  chatBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  filterSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    maxHeight: '88%'
  },
  filterSheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  filterSheetTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  fLabel: { fontSize: 12, fontWeight: '800', color: '#334155', marginTop: 12, marginBottom: 6 },
  fInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: '#0f172a'
  },
  pillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  fPillActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  fPillText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  fPillTextActive: { color: '#ffffff', fontWeight: '800' },
  filterActionsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0'
  },
  clearFiltersBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center'
  },
  clearFiltersText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  applyFiltersBtn: {
    flex: 1.4,
    backgroundColor: '#0284c7',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center'
  },
  applyFiltersText: { fontSize: 14, fontWeight: '800', color: '#ffffff' }
});
