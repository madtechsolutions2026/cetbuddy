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
  Switch
} from 'react-native';
import {
  LayoutDashboard,
  UserCircle,
  BookOpen,
  CalendarClock,
  CalendarCheck,
  Users,
  Bell,
  Settings,
  LogOut,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  MessageSquare,
  X,
  BadgeCheck
} from 'lucide-react-native';
import { API } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { TutorSlot, DemoBooking } from '../../types';
import { NotificationsScreen } from '../student/NotificationsScreen';

interface Props {
  onOpenChat: (conversationId: number | string, peerName: string) => void;
}

type TutorSection =
  | 'dashboard'
  | 'profile'
  | 'subjects'
  | 'availability'
  | 'demos'
  | 'requests'
  | 'notifications'
  | 'settings';

const SUBJECT_CHOICES = ['Mathematics', 'Physics', 'Chemistry', 'BiPC Biology'];
const CLASS_CHOICES = ['Intermediate 1st Year', 'Intermediate 2nd Year', 'EAPCET Long Term', 'Crash Course'];
const DAY_CHOICES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const TutorPortalScreen: React.FC<Props> = ({ onOpenChat }) => {
  const { user, logout, refreshUser } = useAuth();
  const [section, setSection] = useState<TutorSection>('dashboard');
  const [overview, setOverview] = useState<any>(null);
  const [slots, setSlots] = useState<TutorSlot[]>([]);
  const [demoBookings, setDemoBookings] = useState<DemoBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Profile / Subjects edit state
  const [profName, setProfName] = useState('');
  const [profQual, setProfQual] = useState('');
  const [profCollege, setProfCollege] = useState('');
  const [profExp, setProfExp] = useState('');
  const [profMode, setProfMode] = useState<'online' | 'offline' | 'both'>('both');
  const [profState, setProfState] = useState('');
  const [profDistrict, setProfDistrict] = useState('');
  const [profLanguages, setProfLanguages] = useState('English, Telugu');
  const [profBio, setProfBio] = useState('');
  const [profFee, setProfFee] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);

  // Availability Slot Creator
  const [newSlotDate, setNewSlotDate] = useState('');
  const [newStartTime, setNewStartTime] = useState('17:00');
  const [newEndTime, setNewEndTime] = useState('18:00');
  const [creatingSlot, setCreatingSlot] = useState(false);

  // Reschedule / Complete Demo Modals
  const [reschedModalBooking, setReschedModalBooking] = useState<DemoBooking | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedStart, setReschedStart] = useState('18:00');
  const [reschedEnd, setReschedEnd] = useState('19:00');
  const [reschedNote, setReschedNote] = useState('');

  const [completeModalBooking, setCompleteModalBooking] = useState<DemoBooking | null>(null);
  const [evalResult, setEvalResult] = useState<'DEMO_SUCCESSFUL' | 'DEMO_FAILED'>('DEMO_SUCCESSFUL');
  const [evalRemarks, setEvalRemarks] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  // Account Settings (Reset password / Feedback)
  const [resetEmailStep, setResetEmailStep] = useState<'idle' | 'code_sent'>('idle');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Logout confirmation modal
  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  const handleToggleAvailability = async (newStatus: 'active' | 'inactive') => {
    setTogglingAvailability(true);
    try {
      const res = await API.updateTutorAvailabilityStatus(newStatus);
      if (res.success) {
        setStatusBanner({
          type: 'ok',
          text: newStatus === 'active'
            ? 'Profile is now ACTIVE. You are visible to students and accepting enquiries.'
            : 'Profile is now INACTIVE. Hidden from public discovery and new enquiries.'
        });
        setOverview((prev: any) => ({
          ...prev,
          profile: {
            ...prev?.profile,
            availability_status: newStatus
          }
        }));
      } else {
        setStatusBanner({ type: 'err', text: res.message || 'Failed updating availability status.' });
      }
    } catch (e: any) {
      setStatusBanner({ type: 'err', text: e?.message || 'Network error updating availability.' });
    } finally {
      setTogglingAvailability(false);
    }
  };

  const loadAll = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [ovRes, slRes, dbRes] = await Promise.all([
        API.getTutorDashboard(),
        API.getTutorSlots(),
        API.getTutorDemoBookings()
      ]);

      if (ovRes.success) {
        setOverview(ovRes);
        const p = ovRes.profile;
        if (p) {
          setProfName(p.full_name || user?.full_name || '');
          setProfQual(p.qualification || '');
          setProfCollege(p.college_university || '');
          setProfExp(String(p.experience_years ?? ''));
          const m = String(p.teaching_mode || 'both').toLowerCase();
          setProfMode(m === 'online' || m === 'offline' ? m : 'both');
          setProfState(p.state || '');
          setProfDistrict(p.district || '');
          setProfLanguages(p.languages || 'English, Telugu');
          setProfBio(p.introduction || p.bio || '');
          setProfFee(String(p.expected_monthly_fee || ''));
          setSelectedSubjects(p.subjects_list || ['Mathematics']);
          setSelectedClasses(p.classes_taught_list || ['Intermediate 2nd Year']);
          setSelectedDays(p.available_days || []);
        }
      }
      if (slRes.success) setSlots(slRes.slots || []);
      if (dbRes.success) setDemoBookings(dbRes.bookings || []);
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Failed loading tutor dashboard.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.full_name]);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  const handleSaveProfileOrSubjects = async (extraPayload: any = {}) => {
    setSavingProfile(true);
    setStatusBanner(null);
    try {
      const res = await API.updateTutorProfile({
        full_name: profName.trim(),
        qualification: profQual.trim(),
        college_university: profCollege.trim(),
        experience_years: parseInt(profExp, 10) || 0,
        teaching_mode: profMode,
        state: profState.trim(),
        district: profDistrict.trim(),
        languages: profLanguages.split(',').map((s) => s.trim()).filter(Boolean),
        bio: profBio.trim(),
        introduction: profBio.trim(),
        expected_monthly_fee: parseFloat(profFee) || 3000,
        subjects: selectedSubjects,
        classes_taught: selectedClasses,
        available_days: selectedDays,
        ...extraPayload
      });
      if (res.success) {
        setStatusBanner({ type: 'ok', text: 'Profile updated successfully.' });
        refreshUser();
        loadAll(true);
      }
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Failed saving changes.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleItem = (list: string[], val: string, setter: (next: string[]) => void) => {
    if (list.includes(val)) setter(list.filter((x) => x !== val));
    else setter([...list, val]);
  };

  const handleCreateSlot = async () => {
    if (!newSlotDate.trim() || !newStartTime.trim() || !newEndTime.trim()) {
      setStatusBanner({ type: 'err', text: 'Enter slot date (YYYY-MM-DD), start time (HH:MM), and end time (HH:MM).' });
      return;
    }
    setCreatingSlot(true);
    setStatusBanner(null);
    try {
      const start = newStartTime.trim().length === 5 ? `${newStartTime.trim()}:00` : newStartTime.trim();
      const end = newEndTime.trim().length === 5 ? `${newEndTime.trim()}:00` : newEndTime.trim();
      const res = await API.createTutorSlot({
        slot_date: newSlotDate.trim(),
        start_time: start,
        end_time: end,
        is_demo_slot: true
      });
      if (res.success) {
        setNewSlotDate('');
        setStatusBanner({ type: 'ok', text: 'Demo availability slot added.' });
        loadAll(true);
      }
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Failed creating slot.' });
    } finally {
      setCreatingSlot(false);
    }
  };

  const handleDeleteSlot = async (slotId: number) => {
    try {
      const res = await API.deleteTutorSlot(slotId);
      if (res.success) {
        loadAll(true);
      }
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Cannot delete slot.' });
    }
  };

  const handleToggleSlotStatus = async (slot: TutorSlot) => {
    try {
      const nextStatus = slot.status === 'cancelled' ? 'available' : 'cancelled';
      const res = await API.updateTutorSlot(slot.id, { status: nextStatus });
      if (res.success) loadAll(true);
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Cannot update slot status.' });
    }
  };

  const handleDemoDecision = async (bookingId: number, decision: 'ACCEPT' | 'REJECT' | 'RESCHEDULE') => {
    setSubmittingAction(true);
    setStatusBanner(null);
    try {
      const payload: any = { decision };
      if (decision === 'RESCHEDULE') {
        if (!reschedDate.trim() || !reschedStart.trim() || !reschedEnd.trim()) {
          setStatusBanner({ type: 'err', text: 'Enter proposed date, start time, and end time.' });
          setSubmittingAction(false);
          return;
        }
        payload.proposed_date = reschedDate.trim();
        payload.proposed_start_time = reschedStart.trim().length === 5 ? `${reschedStart.trim()}:00` : reschedStart.trim();
        payload.proposed_end_time = reschedEnd.trim().length === 5 ? `${reschedEnd.trim()}:00` : reschedEnd.trim();
        payload.reschedule_note = reschedNote.trim();
      }
      const res = await API.decideDemoBooking(bookingId, payload);
      if (res.success) {
        setReschedModalBooking(null);
        setStatusBanner({ type: 'ok', text: res.message || 'Demo booking updated.' });
        loadAll(true);
      }
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Failed updating demo.' });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCompleteDemo = async () => {
    if (!completeModalBooking) return;
    setSubmittingAction(true);
    try {
      const res = await API.completeDemoBooking(completeModalBooking.id, {
        demo_result: evalResult,
        tutor_remarks: evalRemarks.trim()
      });
      if (res.success) {
        setCompleteModalBooking(null);
        setEvalRemarks('');
        setStatusBanner({ type: 'ok', text: 'Demo evaluation saved. Student & Admin notified.' });
        loadAll(true);
      }
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Failed completing demo evaluation.' });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRequestAction = async (requestId: number, action: 'accept' | 'reject') => {
    try {
      const res = await API.respondTutorRequest(requestId, { action });
      if (res.success) {
        setStatusBanner({ type: 'ok', text: res.message || 'Request updated.' });
        loadAll(true);
      }
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Action failed.' });
    }
  };

  const stats = overview?.stats || {};
  const requests = overview?.requests || [];
  const tutorAvailStatus = String(overview?.profile?.availability_status || 'active').toLowerCase();
  const isTutorActive = tutorAvailStatus === 'active';

  if (section === 'notifications') {
    return (
      <NotificationsScreen
        onBack={() => setSection('dashboard')}
        onNotificationsChanged={() => loadAll(true)}
      />
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.headerTitle}>Tutor Portal</Text>
            <View style={styles.verBadge}>
              <BadgeCheck size={12} color="#059669" />
              <Text style={styles.verText}>
                {overview?.profile?.verification_status || user?.verification_status || 'APPROVED'}
              </Text>
            </View>
          </View>
          <Text style={styles.headerSub}>Welcome, {user?.full_name || 'Faculty'}</Text>
        </View>

        <TouchableOpacity style={styles.iconBtn} onPress={() => setSection('notifications')}>
          <Bell size={19} color="#0f172a" />
          {Number(stats.unread_notifications || 0) > 0 && (
            <View style={styles.notifDot}>
              <Text style={styles.notifDotText}>{stats.unread_notifications}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={[styles.iconBtn, { backgroundColor: '#fee2e2' }]} onPress={() => setLogoutConfirmVisible(true)}>
          <LogOut size={18} color="#dc2626" />
        </TouchableOpacity>
      </View>

      {/* Section Switcher Bar (All 9 Tutor Sections Easily Accessible) */}
      <View style={styles.navStripWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navStrip}>
          {(
            [
              { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
              { id: 'demos', label: 'Demo Requests', Icon: CalendarCheck },
              { id: 'availability', label: 'Availability', Icon: CalendarClock },
              { id: 'requests', label: 'Student Requests', Icon: Users },
              { id: 'profile', label: 'My Profile', Icon: UserCircle },
              { id: 'subjects', label: 'My Subjects', Icon: BookOpen },
              { id: 'notifications', label: 'Notifications', Icon: Bell },
              { id: 'settings', label: 'Account Settings', Icon: Settings }
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <TouchableOpacity
                key={id}
                style={[styles.navPill, active && styles.navPillActive]}
                onPress={() => setSection(id)}
              >
                <Icon size={14} color={active ? '#ffffff' : '#475569'} />
                <Text style={[styles.navPillText, active && styles.navPillTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {statusBanner ? (
        <View style={[styles.banner, statusBanner.type === 'ok' ? styles.bannerOk : styles.bannerErr]}>
          <Text style={styles.bannerText}>{statusBanner.text}</Text>
          <TouchableOpacity onPress={() => setStatusBanner(null)}>
            <X size={15} color="#475569" />
          </TouchableOpacity>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#7c3aed" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAll(true);
              }}
              colors={['#7c3aed']}
            />
          }
        >
          {section === 'dashboard' && (
            <>
              {/* Tutor Availability Status (Active / Inactive Toggle) */}
              <View style={[styles.availabilityCard, isTutorActive ? styles.availabilityCardActive : styles.availabilityCardInactive]}>
                <View style={styles.availabilityRow}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                      <View style={[styles.statusIndicatorDot, isTutorActive ? styles.indicatorActive : styles.indicatorInactive]} />
                      <Text style={[styles.availabilityTitle, isTutorActive ? { color: '#065f46' } : { color: '#475569' }]}>
                        {isTutorActive ? 'Availability: ACTIVE' : 'Availability: INACTIVE'}
                      </Text>
                      <View style={[styles.availBadge, isTutorActive ? styles.availBadgeActive : styles.availBadgeInactive]}>
                        <Text style={[styles.availBadgeText, isTutorActive ? styles.availBadgeTextActive : styles.availBadgeTextInactive]}>
                          {isTutorActive ? 'Visible to Students' : 'Hidden'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.availabilityDesc}>
                      {isTutorActive
                        ? 'You are accepting new tuition enquiries and demo bookings. Visible in student search.'
                        : 'Your profile is hidden from student search and new enquiries. Tap to reactivate.'}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                    {togglingAvailability ? (
                      <ActivityIndicator size="small" color="#7c3aed" />
                    ) : (
                      <Switch
                        value={isTutorActive}
                        onValueChange={(val) => handleToggleAvailability(val ? 'active' : 'inactive')}
                        trackColor={{ false: '#cbd5e1', true: '#a7f3d0' }}
                        thumbColor={isTutorActive ? '#059669' : '#64748b'}
                      />
                    )}
                    <Text style={[styles.switchStatusLabel, isTutorActive ? { color: '#059669' } : { color: '#64748b' }]}>
                      {isTutorActive ? 'ACCEPTING' : 'PAUSED'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.statsGrid}>
                <TouchableOpacity style={styles.statCard} onPress={() => setSection('demos')}>
                  <Text style={styles.statVal}>{stats.demo_pending_count || 0}</Text>
                  <Text style={styles.statLbl}>Pending Demos</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.statCard} onPress={() => setSection('demos')}>
                  <Text style={[styles.statVal, { color: '#059669' }]}>{stats.demo_accepted_count || 0}</Text>
                  <Text style={styles.statLbl}>Accepted Demos</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.statCard} onPress={() => setSection('availability')}>
                  <Text style={[styles.statVal, { color: '#0284c7' }]}>{stats.available_slots_count || 0}</Text>
                  <Text style={styles.statLbl}>Open Demo Slots</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.statCard} onPress={() => setSection('requests')}>
                  <Text style={[styles.statVal, { color: '#d97706' }]}>{stats.pending_count || 0}</Text>
                  <Text style={styles.statLbl}>Student Requests</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Tutor Quick Actions</Text>
                <View style={styles.quickGrid}>
                  <TouchableOpacity style={styles.quickBtn} onPress={() => setSection('availability')}>
                    <CalendarClock size={18} color="#7c3aed" />
                    <Text style={styles.quickBtnText}>Manage Slots</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.quickBtn} onPress={() => setSection('demos')}>
                    <CalendarCheck size={18} color="#059669" />
                    <Text style={styles.quickBtnText}>Evaluate Demos</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.quickBtn} onPress={() => setSection('profile')}>
                    <UserCircle size={18} color="#0284c7" />
                    <Text style={styles.quickBtnText}>Edit Profile</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.quickBtn} onPress={() => setSection('subjects')}>
                    <BookOpen size={18} color="#d97706" />
                    <Text style={styles.quickBtnText}>Update Subjects</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}

          {section === 'profile' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>My Tutor Profile</Text>
              <Text style={styles.label}>Full Name</Text>
              <TextInput style={styles.input} value={profName} onChangeText={setProfName} />

              <Text style={styles.label}>Qualification</Text>
              <TextInput style={styles.input} value={profQual} onChangeText={setProfQual} />

              <Text style={styles.label}>College / University</Text>
              <TextInput style={styles.input} value={profCollege} onChangeText={setProfCollege} />

              <Text style={styles.label}>Experience (Years)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={profExp} onChangeText={setProfExp} />

              <Text style={styles.label}>Teaching Mode</Text>
              <View style={styles.rowPills}>
                {(['online', 'offline', 'both'] as const).map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.selPill, profMode === m && styles.selPillActive]}
                    onPress={() => setProfMode(m)}
                  >
                    <Text style={[styles.selPillText, profMode === m && styles.selPillTextActive]}>
                      {m.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>State (AP / TS)</Text>
              <TextInput style={styles.input} value={profState} onChangeText={setProfState} />

              <Text style={styles.label}>District / City</Text>
              <TextInput style={styles.input} value={profDistrict} onChangeText={setProfDistrict} />

              <Text style={styles.label}>Languages (comma-separated)</Text>
              <TextInput style={styles.input} value={profLanguages} onChangeText={setProfLanguages} />

              <Text style={styles.label}>Monthly Tuition Fee (Rs.)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={profFee} onChangeText={setProfFee} />

              <Text style={styles.label}>Introduction / About</Text>
              <TextInput
                style={[styles.input, { height: 84, textAlignVertical: 'top', paddingTop: 10 }]}
                multiline
                value={profBio}
                onChangeText={setProfBio}
              />

              <TouchableOpacity
                style={styles.saveBtn}
                disabled={savingProfile}
                onPress={() => handleSaveProfileOrSubjects()}
              >
                <Text style={styles.saveBtnText}>{savingProfile ? 'Saving...' : 'Save Profile Changes'}</Text>
              </TouchableOpacity>
            </View>
          )}

          {section === 'subjects' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>My Subjects & Classes Taught</Text>

              <Text style={styles.label}>Subjects</Text>
              <View style={styles.rowPills}>
                {SUBJECT_CHOICES.map((s) => {
                  const active = selectedSubjects.includes(s);
                  return (
                    <TouchableOpacity
                      key={s}
                      style={[styles.selPill, active && styles.selPillActive]}
                      onPress={() => toggleItem(selectedSubjects, s, setSelectedSubjects)}
                    >
                      <Text style={[styles.selPillText, active && styles.selPillTextActive]}>{s}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Classes Taught</Text>
              <View style={styles.rowPills}>
                {CLASS_CHOICES.map((c) => {
                  const active = selectedClasses.includes(c);
                  return (
                    <TouchableOpacity
                      key={c}
                      style={[styles.selPill, active && styles.selPillActive]}
                      onPress={() => toggleItem(selectedClasses, c, setSelectedClasses)}
                    >
                      <Text style={[styles.selPillText, active && styles.selPillTextActive]}>{c}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Regular Teaching Days</Text>
              <View style={styles.rowPills}>
                {DAY_CHOICES.map((d) => {
                  const active = selectedDays.includes(d);
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[styles.selPill, active && styles.selPillActive]}
                      onPress={() => toggleItem(selectedDays, d, setSelectedDays)}
                    >
                      <Text style={[styles.selPillText, active && styles.selPillTextActive]}>{d}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.saveBtn}
                disabled={savingProfile}
                onPress={() => handleSaveProfileOrSubjects()}
              >
                <Text style={styles.saveBtnText}>{savingProfile ? 'Updating...' : 'Save Subjects & Schedule'}</Text>
              </TouchableOpacity>
            </View>
          )}

          {section === 'availability' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Add Demo Availability Slot</Text>
                <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="2027-01-25"
                  placeholderTextColor="#94a3b8"
                  value={newSlotDate}
                  onChangeText={setNewSlotDate}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Start Time</Text>
                    <TextInput style={styles.input} value={newStartTime} onChangeText={setNewStartTime} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>End Time</Text>
                    <TextInput style={styles.input} value={newEndTime} onChangeText={setNewEndTime} />
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.saveBtn}
                  disabled={creatingSlot}
                  onPress={handleCreateSlot}
                >
                  <Plus size={16} color="#ffffff" />
                  <Text style={styles.saveBtnText}>{creatingSlot ? 'Adding...' : 'Add Available Slot'}</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.sectionSubTitle}>Your Scheduled Slots ({slots.length})</Text>
              {slots.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>No availability slots created yet.</Text>
                </View>
              ) : (
                slots.map((sl) => (
                  <View key={String(sl.id)} style={styles.itemCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>
                        {String(sl.slot_date).slice(0, 10)} • {String(sl.start_time).slice(0, 5)}–{String(sl.end_time).slice(0, 5)}
                      </Text>
                      <Text style={styles.itemSub}>
                        Status: {String(sl.status).toUpperCase()}
                        {sl.booked_student_name ? ` • Student: ${sl.booked_student_name}` : ''}
                      </Text>
                    </View>
                    {sl.status !== 'booked' && (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity style={styles.miniBtn} onPress={() => handleToggleSlotStatus(sl)}>
                          <Text style={styles.miniBtnText}>{sl.status === 'cancelled' ? 'Enable' : 'Pause'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.miniBtn, { backgroundColor: '#fee2e2' }]}
                          onPress={() => handleDeleteSlot(sl.id)}
                        >
                          <Trash2 size={14} color="#dc2626" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))
              )}
            </>
          )}

          {section === 'demos' && (
            <>
              <Text style={styles.sectionSubTitle}>Demo Bookings ({demoBookings.length})</Text>
              {demoBookings.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>No student demo bookings yet.</Text>
                </View>
              ) : (
                demoBookings.map((b) => (
                  <View key={String(b.id)} style={styles.itemCardCol}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>{b.student_name || `Student #${b.student_id}`}</Text>
                      <View style={styles.statusChip}>
                        <Text style={styles.statusChipText}>{String(b.status).replace(/_/g, ' ')}</Text>
                      </View>
                    </View>
                    <Text style={styles.itemSub}>{b.subject} • {b.class_level}</Text>
                    <Text style={styles.itemSub}>
                      {String(b.booking_date).slice(0, 10)} • {String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)}
                    </Text>
                    {b.student_email && (
                      <Text style={styles.itemSub}>Contact: {b.student_email}</Text>
                    )}

                    {b.status === 'PENDING' && (
                      <View style={styles.actionBtnRow}>
                        <TouchableOpacity
                          style={[styles.actBtn, { backgroundColor: '#059669' }]}
                          onPress={() => handleDemoDecision(b.id, 'ACCEPT')}
                        >
                          <CheckCircle2 size={14} color="#ffffff" />
                          <Text style={styles.actBtnText}>Accept</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actBtn, { backgroundColor: '#d97706' }]}
                          onPress={() => {
                            setReschedDate(String(b.booking_date).slice(0, 10));
                            setReschedModalBooking(b);
                          }}
                        >
                          <Clock size={14} color="#ffffff" />
                          <Text style={styles.actBtnText}>Reschedule</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actBtn, { backgroundColor: '#dc2626' }]}
                          onPress={() => handleDemoDecision(b.id, 'REJECT')}
                        >
                          <XCircle size={14} color="#ffffff" />
                          <Text style={styles.actBtnText}>Reject</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {b.status === 'ACCEPTED' && (
                      <TouchableOpacity
                        style={[styles.actBtn, { backgroundColor: '#7c3aed', marginTop: 10, alignSelf: 'flex-start' }]}
                        onPress={() => {
                          setEvalResult('DEMO_SUCCESSFUL');
                          setEvalRemarks('');
                          setCompleteModalBooking(b);
                        }}
                      >
                        <CheckCircle2 size={14} color="#ffffff" />
                        <Text style={styles.actBtnText}>Mark Demo Completed</Text>
                      </TouchableOpacity>
                    )}

                    {/* Student Feedback Display */}
                    {(b.student_feedback_result === 'SUCCESSFUL' || b.student_feedback_result === 'NOT_SUCCESSFUL') ? (
                      <View
                        style={[
                          styles.feedbackBox,
                          b.student_feedback_result === 'SUCCESSFUL' ? styles.feedbackBoxSuccess : styles.feedbackBoxFail
                        ]}
                      >
                        <Text style={styles.feedbackTitle}>
                          Student Feedback: {b.student_feedback_result === 'SUCCESSFUL' ? '✓ Successful' : '✕ Not Successful'}
                        </Text>
                        {b.student_rating ? (
                          <Text style={styles.feedbackRating}>Rating: {'★'.repeat(b.student_rating)}{'☆'.repeat(5 - b.student_rating)} ({b.student_rating}/5)</Text>
                        ) : null}
                        {b.student_remarks ? (
                          <Text style={styles.feedbackRemarks}>Student note: "{b.student_remarks}"</Text>
                        ) : null}
                      </View>
                    ) : (b.status === 'COMPLETED') ? (
                      <View style={styles.pendingFeedbackBadge}>
                        <Clock size={12} color="#b45309" />
                        <Text style={styles.pendingFeedbackText}>Pending Student Feedback (Awaiting student evaluation)</Text>
                      </View>
                    ) : null}

                    {b.tutor_remarks ? (
                      <Text style={styles.remarksNote}>Your notes: {b.tutor_remarks}</Text>
                    ) : null}
                  </View>
                ))
              )}
            </>
          )}

          {section === 'requests' && (
            <>
              <Text style={styles.sectionSubTitle}>Student Tuition Requests ({requests.length})</Text>
              {requests.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>No tuition requests received yet.</Text>
                </View>
              ) : (
                requests.map((r: any) => {
                  const statusLower = String(r.status).toLowerCase();
                  return (
                    <View key={String(r.id)} style={styles.itemCardCol}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.itemTitle}>{r.student_name}</Text>
                        <View style={styles.statusChip}>
                          <Text style={styles.statusChipText}>{String(r.status).toUpperCase()}</Text>
                        </View>
                      </View>
                      <Text style={styles.itemSub}>{r.subject} • {r.preferred_mode}</Text>
                      <Text style={styles.itemSub}>Email: {r.student_email} | Phone: {r.student_phone}</Text>
                      {r.message ? <Text style={styles.itemSub}>"{r.message}"</Text> : null}

                      {statusLower === 'pending' ? (
                        <View style={styles.actionBtnRow}>
                          <TouchableOpacity
                            style={[styles.actBtn, { backgroundColor: '#059669' }]}
                            onPress={() => handleRequestAction(r.id, 'accept')}
                          >
                            <Text style={styles.actBtnText}>Accept Request</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actBtn, { backgroundColor: '#dc2626' }]}
                            onPress={() => handleRequestAction(r.id, 'reject')}
                          >
                            <Text style={styles.actBtnText}>Decline</Text>
                          </TouchableOpacity>
                        </View>
                      ) : statusLower === 'accepted' ? (
                        <TouchableOpacity
                          style={[styles.actBtn, { backgroundColor: '#0284c7', marginTop: 10, alignSelf: 'flex-start' }]}
                          onPress={() => onOpenChat(r.id, r.student_name)}
                        >
                          <MessageSquare size={14} color="#ffffff" />
                          <Text style={styles.actBtnText}>Chat with Student</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  );
                })
              )}
            </>
          )}

          {section === 'settings' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Account Settings</Text>
              <Text style={styles.itemSub}>Signed in as: {user?.email}</Text>
              <Text style={[styles.itemSub, { marginBottom: 14 }]}>
                Role: TUTOR • Verification: {overview?.profile?.verification_status || 'PENDING'}
              </Text>

              <Text style={styles.label}>Change Password</Text>
              {resetEmailStep === 'idle' ? (
                <TouchableOpacity
                  style={styles.miniActionBtn}
                  onPress={async () => {
                    try {
                      const res = await API.forgotPassword({ email: user?.email });
                      if (res.success) {
                        setResetEmailStep('code_sent');
                        setStatusBanner({ type: 'ok', text: `Reset code generated (Dev OTP: ${res.verification_code || 'sent'})` });
                      }
                    } catch (e: any) {
                      setStatusBanner({ type: 'err', text: e?.message || 'Failed initiating reset.' });
                    }
                  }}
                >
                  <Text style={styles.miniActionText}>Request Password Reset Code</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ gap: 8 }}>
                  <TextInput
                    style={styles.input}
                    placeholder="6-digit Reset Code"
                    value={resetToken}
                    onChangeText={setResetToken}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="New Password"
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity
                    style={styles.saveBtn}
                    onPress={async () => {
                      try {
                        const res = await API.resetPassword({
                          email: user?.email,
                          reset_code: resetToken.trim(),
                          new_password: newPassword
                        });
                        if (res.success) {
                          setResetEmailStep('idle');
                          setResetToken('');
                          setNewPassword('');
                          setStatusBanner({ type: 'ok', text: 'Password updated successfully.' });
                        }
                      } catch (e: any) {
                        setStatusBanner({ type: 'err', text: e?.message || 'Failed resetting password.' });
                      }
                    }}
                  >
                    <Text style={styles.saveBtnText}>Confirm New Password</Text>
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                style={styles.logoutFullBtn}
                onPress={() => setLogoutConfirmVisible(true)}
              >
                <LogOut size={17} color="#ffffff" />
                <Text style={styles.logoutFullText}>Sign Out of Tutor Account</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      {/* Propose Reschedule Modal */}
      <Modal visible={Boolean(reschedModalBooking)} transparent animationType="fade">
        <View style={styles.modalCenter}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Propose Another Time</Text>
            <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
            <TextInput style={styles.input} value={reschedDate} onChangeText={setReschedDate} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Start</Text>
                <TextInput style={styles.input} value={reschedStart} onChangeText={setReschedStart} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>End</Text>
                <TextInput style={styles.input} value={reschedEnd} onChangeText={setReschedEnd} />
              </View>
            </View>
            <Text style={styles.label}>Message to Student</Text>
            <TextInput style={styles.input} value={reschedNote} onChangeText={setReschedNote} placeholder="Optional note" />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setReschedModalBooking(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.okBtn}
                disabled={submittingAction}
                onPress={() => reschedModalBooking && handleDemoDecision(reschedModalBooking.id, 'RESCHEDULE')}
              >
                <Text style={styles.okText}>Send Proposal</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Complete Demo Evaluation Modal */}
      <Modal visible={Boolean(completeModalBooking)} transparent animationType="fade">
        <View style={styles.modalCenter}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Evaluate Completed Demo</Text>
            <Text style={styles.label}>Demo Outcome</Text>
            <View style={styles.rowPills}>
              <TouchableOpacity
                style={[styles.selPill, evalResult === 'DEMO_SUCCESSFUL' && { backgroundColor: '#059669', borderColor: '#059669' }]}
                onPress={() => setEvalResult('DEMO_SUCCESSFUL')}
              >
                <Text style={[styles.selPillText, evalResult === 'DEMO_SUCCESSFUL' && { color: '#ffffff' }]}>
                  Demo Successful
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.selPill, evalResult === 'DEMO_FAILED' && { backgroundColor: '#dc2626', borderColor: '#dc2626' }]}
                onPress={() => setEvalResult('DEMO_FAILED')}
              >
                <Text style={[styles.selPillText, evalResult === 'DEMO_FAILED' && { color: '#ffffff' }]}>
                  Demo Failed
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Feedback & Remarks</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top', paddingTop: 10 }]}
              multiline
              placeholder="Assessment of student readiness & recommended study plan..."
              value={evalRemarks}
              onChangeText={setEvalRemarks}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCompleteModalBooking(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.okBtn, { backgroundColor: '#7c3aed' }]}
                disabled={submittingAction}
                onPress={handleCompleteDemo}
              >
                <Text style={styles.okText}>{submittingAction ? 'Saving...' : 'Submit Evaluation'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal visible={logoutConfirmVisible} transparent animationType="fade">
        <View style={styles.modalCenter}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Sign Out?</Text>
            <Text style={{ fontSize: 13, color: '#475569', marginBottom: 16 }}>
              Are you sure you want to log out of your Tutor session?
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setLogoutConfirmVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.okBtn, { backgroundColor: '#dc2626' }]}
                onPress={async () => {
                  setLogoutConfirmVisible(false);
                  await logout();
                }}
              >
                <Text style={styles.okText}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  verBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#d1fae5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  verText: { fontSize: 10, fontWeight: '800', color: '#059669' },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  notifDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#dc2626',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3
  },
  notifDotText: { color: '#ffffff', fontSize: 9, fontWeight: '800' },
  navStripWrap: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingVertical: 10
  },
  navStrip: { paddingHorizontal: 14, gap: 8 },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18
  },
  navPillActive: { backgroundColor: '#7c3aed' },
  navPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  navPillTextActive: { color: '#ffffff' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  bannerOk: { backgroundColor: '#d1fae5' },
  bannerErr: { backgroundColor: '#fee2e2' },
  bannerText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0f172a', paddingRight: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  statVal: { fontSize: 24, fontWeight: '900', color: '#7c3aed' },
  statLbl: { fontSize: 12, fontWeight: '700', color: '#64748b', marginTop: 3 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickBtn: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  quickBtnText: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 10, marginBottom: 5 },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: '#0f172a'
  },
  rowPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  selPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  selPillActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  selPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  selPillTextActive: { color: '#ffffff' },
  saveBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#7c3aed',
    paddingVertical: 13,
    borderRadius: 12
  },
  saveBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  sectionSubTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  emptyText: { fontSize: 13, color: '#64748b' },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10
  },
  itemCardCol: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  itemTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  itemSub: { fontSize: 12, color: '#475569', marginTop: 2 },
  statusChip: { backgroundColor: '#f3e8ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusChipText: { fontSize: 10, fontWeight: '800', color: '#7c3aed' },
  miniBtn: { backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  miniBtnText: { fontSize: 11, fontWeight: '700', color: '#0f172a' },
  actionBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  actBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9
  },
  actBtnText: { fontSize: 12, fontWeight: '800', color: '#ffffff' },
  remarksNote: { marginTop: 8, fontSize: 12, color: '#334155', fontStyle: 'italic' },
  feedbackBox: { marginTop: 10, padding: 10, borderRadius: 10 },
  feedbackBoxSuccess: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0' },
  feedbackBoxFail: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca' },
  feedbackTitle: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  feedbackRating: { fontSize: 11, fontWeight: '700', color: '#854d0e', marginTop: 2 },
  feedbackRemarks: { fontSize: 11, color: '#334155', marginTop: 3 },
  pendingFeedbackBadge: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fffbeb',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fde68a'
  },
  pendingFeedbackText: { fontSize: 11, fontWeight: '700', color: '#b45309' },
  miniActionBtn: {
    backgroundColor: '#e0f2fe',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center'
  },
  miniActionText: { fontSize: 13, fontWeight: '800', color: '#0284c7' },
  logoutFullBtn: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#dc2626',
    paddingVertical: 13,
    borderRadius: 12
  },
  logoutFullText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  modalCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  modalCard: { width: '100%', maxWidth: 400, backgroundColor: '#ffffff', borderRadius: 18, padding: 18 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center'
  },
  cancelText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  okBtn: {
    flex: 1,
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center'
  },
  okText: { fontSize: 13, fontWeight: '800', color: '#ffffff' },
  // Availability Status Card
  availabilityCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1.5
  },
  availabilityCardActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0'
  },
  availabilityCardInactive: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0'
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  statusIndicatorDot: {
    width: 10,
    height: 10,
    borderRadius: 5
  },
  indicatorActive: {
    backgroundColor: '#10b981'
  },
  indicatorInactive: {
    backgroundColor: '#94a3b8'
  },
  availabilityTitle: {
    fontSize: 14,
    fontWeight: '800'
  },
  availBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  availBadgeActive: {
    backgroundColor: '#d1fae5'
  },
  availBadgeInactive: {
    backgroundColor: '#e2e8f0'
  },
  availBadgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  availBadgeTextActive: {
    color: '#065f46'
  },
  availBadgeTextInactive: {
    color: '#475569'
  },
  availabilityDesc: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 16,
    marginTop: 2
  },
  switchStatusLabel: {
    fontSize: 9,
    fontWeight: '900',
    marginTop: 2,
    letterSpacing: 0.5
  }
});
