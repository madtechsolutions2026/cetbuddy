import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Image,
  BackHandler
} from 'react-native';
import {
  ArrowLeft,
  BadgeCheck,
  GraduationCap,
  Briefcase,
  MapPin,
  Globe,
  Clock,
  Calendar,
  BookOpen,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  X
} from 'lucide-react-native';
import { API, ApiError } from '../../services/api';
import { TutorProfile, TutorSlot } from '../../types';

interface Props {
  tutorId: number | string;
  onBack: () => void;
  onBookedDemo?: () => void;
  initialOpenDemo?: boolean;
}

const DEFAULT_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry'];
const CLASS_LEVELS = ['Intermediate 1st Year', 'Intermediate 2nd Year', 'EAPCET Long Term'];

export const TutorDetailScreen: React.FC<Props> = ({
  tutorId,
  onBack,
  onBookedDemo,
  initialOpenDemo
}) => {
  const [tutor, setTutor] = useState<TutorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Demo Booking Modal
  const [demoModalVisible, setDemoModalVisible] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<TutorSlot | null>(null);
  const [customDate, setCustomDate] = useState('');
  const [customStart, setCustomStart] = useState('17:00');
  const [customEnd, setCustomEnd] = useState('18:00');
  const [demoSubject, setDemoSubject] = useState('Mathematics');
  const [demoClassLevel, setDemoClassLevel] = useState('Intermediate 2nd Year');
  const [demoNotes, setDemoNotes] = useState('');
  const [submittingDemo, setSubmittingDemo] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  // Tuition Request Modal
  const [reqModalVisible, setReqModalVisible] = useState(false);
  const [reqSubject, setReqSubject] = useState('Mathematics');
  const [reqMode, setReqMode] = useState<'online' | 'offline' | 'either'>('online');
  const [reqSchedule, setReqSchedule] = useState('Evenings / Weekends');
  const [reqMessage, setReqMessage] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  const [bannerMessage, setBannerMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadTutor = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await API.getTutorDetails(tutorId);
      if (res.success && res.tutor) {
        setTutor(res.tutor);
        const subs = res.tutor.subjects_list || DEFAULT_SUBJECTS;
        if (subs.length > 0) {
          setDemoSubject(subs[0]);
          setReqSubject(subs[0]);
        }
        const slots: TutorSlot[] = res.tutor.available_slots || [];
        if (slots.length > 0) {
          setSelectedSlot(slots[0]);
        } else {
          setSelectedSlot(null);
        }
      } else {
        setError(res.message || 'Verified tutor profile not found.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load tutor details.');
    } finally {
      setLoading(false);
    }
  }, [tutorId]);

  useEffect(() => {
    loadTutor();
  }, [loadTutor]);

  useEffect(() => {
    if (initialOpenDemo && tutor) {
      setDemoModalVisible(true);
    }
  }, [initialOpenDemo, tutor]);

  // Handle Android hardware back to return to tutor list
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const formatSlotDate = (raw: string) => {
    try {
      const d = new Date(raw);
      return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });
    } catch {
      return String(raw).slice(0, 10);
    }
  };

  const handleBookDemo = async () => {
    if (!tutor) return;
    setDemoError(null);
    const hasOpenSlots = (tutor.available_slots || []).length > 0;
    if (hasOpenSlots && !selectedSlot) {
      setDemoError('Please select an available demo slot.');
      return;
    }
    if (!hasOpenSlots && (!customDate.trim() || !customStart.trim() || !customEnd.trim())) {
      setDemoError('Please enter preferred date (YYYY-MM-DD), start time (HH:MM), and end time (HH:MM).');
      return;
    }

    setSubmittingDemo(true);
    try {
      const payload = selectedSlot
        ? {
            slot_id: selectedSlot.id,
            subject: demoSubject,
            class_level: demoClassLevel,
            notes: demoNotes.trim()
          }
        : {
            booking_date: customDate.trim(),
            start_time: customStart.trim().length === 5 ? `${customStart.trim()}:00` : customStart.trim(),
            end_time: customEnd.trim().length === 5 ? `${customEnd.trim()}:00` : customEnd.trim(),
            subject: demoSubject,
            class_level: demoClassLevel,
            notes: demoNotes.trim()
          };

      const res = await API.bookDemo(tutor.user_id, payload);
      if (res.success) {
        setDemoModalVisible(false);
        setDemoNotes('');
        setBannerMessage({
          type: 'success',
          text: res.message || 'Demo booking request submitted! The tutor will review and confirm shortly.'
        });
        await loadTutor();
        onBookedDemo?.();
      } else {
        setDemoError(res.message || 'Failed booking demo slot.');
      }
    } catch (err: any) {
      setDemoError(err?.message || 'Unable to submit demo request.');
      if (err instanceof ApiError && err.status === 409) {
        loadTutor();
      }
    } finally {
      setSubmittingDemo(false);
    }
  };

  const handleSubmitTuitionRequest = async () => {
    if (!tutor) return;
    setSubmittingReq(true);
    try {
      const res = await API.requestTutor(tutor.user_id, {
        subject: reqSubject,
        preferred_mode: reqMode,
        preferred_schedule: reqSchedule.trim() || 'Flexible',
        message: reqMessage.trim() || 'Looking for structured EAPCET coaching.'
      });
      if (res.success) {
        setReqModalVisible(false);
        setReqMessage('');
        setBannerMessage({
          type: 'success',
          text: res.message || 'Tuition request sent to tutor.'
        });
      }
    } catch (err: any) {
      setBannerMessage({ type: 'error', text: err?.message || 'Failed sending tuition request.' });
      setReqModalVisible(false);
    } finally {
      setSubmittingReq(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading verified tutor profile...</Text>
      </View>
    );
  }

  if (error || !tutor) {
    return (
      <View style={styles.center}>
        <AlertCircle size={42} color="#ef4444" />
        <Text style={styles.errorTitle}>Profile Unavailable</Text>
        <Text style={styles.errorSub}>{error || 'Tutor profile could not be loaded.'}</Text>
        <TouchableOpacity style={styles.backFallbackBtn} onPress={onBack}>
          <Text style={styles.backFallbackText}>Back to Tutors</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const photo = tutor.photo_url || tutor.avatar_url;
  const initials = (tutor.full_name || 'ET')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const subjectsList = tutor.subjects_list || (tutor.subjects ? tutor.subjects.split(',').map((s) => s.trim()) : []);
  const classesList = tutor.classes_taught_list || (tutor.classes_taught ? tutor.classes_taught.split(',').map((s) => s.trim()) : []);
  const languagesList = tutor.languages_list || (tutor.languages ? tutor.languages.split(',').map((s) => s.trim()) : []);
  const availableSlots = tutor.available_slots || [];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={21} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{tutor.full_name}</Text>
          <Text style={styles.headerSub}>Verified EAPCET Faculty Profile</Text>
        </View>
        <View style={styles.verifiedBadge}>
          <BadgeCheck size={14} color="#059669" />
          <Text style={styles.verifiedText}>{tutor.verification_status || 'APPROVED'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {bannerMessage ? (
          <View style={[styles.banner, bannerMessage.type === 'success' ? styles.bannerOk : styles.bannerErr]}>
            {bannerMessage.type === 'success' ? (
              <CheckCircle2 size={16} color="#059669" />
            ) : (
              <AlertCircle size={16} color="#dc2626" />
            )}
            <Text style={styles.bannerText}>{bannerMessage.text}</Text>
            <TouchableOpacity onPress={() => setBannerMessage(null)}>
              <X size={15} color="#475569" />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.tutorName}>{tutor.full_name}</Text>
              {tutor.headline ? <Text style={styles.headline}>{tutor.headline}</Text> : null}
              <View style={styles.tagRow}>
                <View style={styles.modeTag}>
                  <Text style={styles.modeTagText}>{tutor.teaching_mode}</Text>
                </View>
                <View style={styles.expTag}>
                  <Briefcase size={12} color="#0f172a" />
                  <Text style={styles.expTagText}>{tutor.experience_years} yrs exp</Text>
                </View>
                {tutor.gender ? (
                  <View style={styles.genderTag}>
                    <Text style={styles.genderTagText}>{tutor.gender}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.privacyNotice}>
            <Text style={styles.privacyText}>
              Protected Profile: Direct phone number & email remain private until tutor accepts your request.
            </Text>
          </View>
        </View>

        {/* Academic Background & Details */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Credentials & Teaching Details</Text>

          <View style={styles.infoRow}>
            <GraduationCap size={17} color="#0284c7" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Qualification</Text>
              <Text style={styles.infoValue}>{tutor.qualification}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <BookOpen size={17} color="#0284c7" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>College / University</Text>
              <Text style={styles.infoValue}>{tutor.college_university || 'Not specified'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <MapPin size={17} color="#0284c7" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Location</Text>
              <Text style={styles.infoValue}>{tutor.location || tutor.teaching_locations || 'Online'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Globe size={17} color="#0284c7" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Teaching Languages</Text>
              <Text style={styles.infoValue}>{languagesList.join(', ') || 'English'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Clock size={17} color="#0284c7" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>General Availability</Text>
              <Text style={styles.infoValue}>
                {tutor.availability || 'Flexible'}
                {tutor.available_time_slots?.length ? ` (${tutor.available_time_slots.join(', ')})` : ''}
              </Text>
            </View>
          </View>

          {tutor.expected_monthly_fee ? (
            <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
              <Text style={styles.feeLabel}>Estimated Tuition Fee:</Text>
              <Text style={styles.feeValue}>Rs. {tutor.expected_monthly_fee} / month</Text>
            </View>
          ) : null}
        </View>

        {/* Subjects & Classes Taught */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Subjects Taught</Text>
          <View style={styles.chipsWrap}>
            {subjectsList.map((s) => (
              <View key={s} style={styles.subjChip}>
                <Text style={styles.subjChipText}>{s}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Classes Taught</Text>
          <View style={styles.chipsWrap}>
            {classesList.map((c) => (
              <View key={c} style={styles.clsChip}>
                <Text style={styles.clsChipText}>{c}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Introduction / About */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Introduction & About</Text>
          <Text style={styles.bioText}>
            {tutor.introduction || tutor.bio || 'Experienced faculty guiding AP & TG EAPCET MPC aspirants.'}
          </Text>
        </View>

        {/* Available Demo Slots */}
        <View style={styles.sectionCard}>
          <View style={styles.slotHeader}>
            <Text style={styles.sectionTitle}>Available Demo Slots</Text>
            <Text style={styles.slotCountBadge}>{availableSlots.length} Open</Text>
          </View>

          {availableSlots.length === 0 ? (
            <Text style={styles.emptySlotText}>
              No fixed calendar slots published yet. Tap "Request Demo" below to propose a preferred date & time.
            </Text>
          ) : (
            <View style={styles.slotsList}>
              {availableSlots.map((slot) => {
                const chosen = selectedSlot?.id === slot.id;
                return (
                  <TouchableOpacity
                    key={String(slot.id)}
                    style={[styles.slotCard, chosen && styles.slotCardSelected]}
                    onPress={() => setSelectedSlot(slot)}
                  >
                    <Calendar size={16} color={chosen ? '#0284c7' : '#64748b'} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.slotDateText}>{formatSlotDate(slot.slot_date)}</Text>
                      <Text style={styles.slotTimeText}>
                        {String(slot.start_time).slice(0, 5)} – {String(slot.end_time).slice(0, 5)}
                      </Text>
                    </View>
                    <View style={[styles.pickPill, chosen && styles.pickPillSelected]}>
                      <Text style={[styles.pickPillText, chosen && styles.pickPillTextSelected]}>
                        {chosen ? 'Selected' : 'Select'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.msgBtn} onPress={() => setReqModalVisible(true)}>
          <MessageSquare size={17} color="#0284c7" />
          <Text style={styles.msgBtnText}>Tuition Inquiry</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bookDemoBtn}
          onPress={() => {
            setDemoError(null);
            setDemoModalVisible(true);
          }}
        >
          <Calendar size={17} color="#ffffff" />
          <Text style={styles.bookDemoBtnText}>Request Demo</Text>
        </TouchableOpacity>
      </View>

      {/* Request Demo Modal */}
      <Modal visible={demoModalVisible} transparent animationType="slide" onRequestClose={() => setDemoModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Book Demo with {tutor.full_name}</Text>
              <TouchableOpacity onPress={() => setDemoModalVisible(false)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }}>
              {availableSlots.length > 0 ? (
                <>
                  <Text style={styles.inputLabel}>Select Available Slot</Text>
                  <View style={{ gap: 8, marginBottom: 12 }}>
                    {availableSlots.map((slot) => {
                      const active = selectedSlot?.id === slot.id;
                      return (
                        <TouchableOpacity
                          key={String(slot.id)}
                          style={[styles.slotOption, active && styles.slotOptionActive]}
                          onPress={() => setSelectedSlot(slot)}
                        >
                          <Text style={[styles.slotOptionText, active && { color: '#0284c7', fontWeight: '800' }]}>
                            {formatSlotDate(slot.slot_date)} • {String(slot.start_time).slice(0, 5)}–{String(slot.end_time).slice(0, 5)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.inputLabel}>Preferred Date (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="2027-01-20"
                    placeholderTextColor="#94a3b8"
                    value={customDate}
                    onChangeText={setCustomDate}
                  />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Start Time (HH:MM)</Text>
                      <TextInput style={styles.input} value={customStart} onChangeText={setCustomStart} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>End Time (HH:MM)</Text>
                      <TextInput style={styles.input} value={customEnd} onChangeText={setCustomEnd} />
                    </View>
                  </View>
                </>
              )}

              <Text style={styles.inputLabel}>Subject</Text>
              <View style={styles.pillSelectRow}>
                {(subjectsList.length > 0 ? subjectsList : DEFAULT_SUBJECTS).map((sub) => (
                  <TouchableOpacity
                    key={sub}
                    style={[styles.selPill, demoSubject === sub && styles.selPillActive]}
                    onPress={() => setDemoSubject(sub)}
                  >
                    <Text style={[styles.selPillText, demoSubject === sub && styles.selPillTextActive]}>{sub}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Class Level</Text>
              <View style={styles.pillSelectRow}>
                {CLASS_LEVELS.map((cls) => (
                  <TouchableOpacity
                    key={cls}
                    style={[styles.selPill, demoClassLevel === cls && styles.selPillActive]}
                    onPress={() => setDemoClassLevel(cls)}
                  >
                    <Text style={[styles.selPillText, demoClassLevel === cls && styles.selPillTextActive]}>{cls}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Topics / Notes for Tutor (Optional)</Text>
              <TextInput
                style={[styles.input, { height: 76, textAlignVertical: 'top', paddingTop: 10 }]}
                multiline
                placeholder="e.g., Need help with Calculus & Coordinate Geometry"
                placeholderTextColor="#94a3b8"
                value={demoNotes}
                onChangeText={setDemoNotes}
              />

              {demoError ? (
                <View style={styles.errBox}>
                  <Text style={styles.errText}>{demoError}</Text>
                </View>
              ) : null}
            </ScrollView>

            <TouchableOpacity
              style={[styles.submitModalBtn, submittingDemo && { opacity: 0.7 }]}
              disabled={submittingDemo}
              onPress={handleBookDemo}
            >
              {submittingDemo ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.submitModalText}>Confirm Demo Booking Request</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Tuition Inquiry Modal */}
      <Modal visible={reqModalVisible} transparent animationType="slide" onRequestClose={() => setReqModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tuition Request</Text>
              <TouchableOpacity onPress={() => setReqModalVisible(false)}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Subject</Text>
            <View style={styles.pillSelectRow}>
              {(subjectsList.length > 0 ? subjectsList : DEFAULT_SUBJECTS).map((sub) => (
                <TouchableOpacity
                  key={sub}
                  style={[styles.selPill, reqSubject === sub && styles.selPillActive]}
                  onPress={() => setReqSubject(sub)}
                >
                  <Text style={[styles.selPillText, reqSubject === sub && styles.selPillTextActive]}>{sub}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Preferred Mode</Text>
            <View style={styles.pillSelectRow}>
              {(['online', 'offline', 'either'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.selPill, reqMode === m && styles.selPillActive]}
                  onPress={() => setReqMode(m)}
                >
                  <Text style={[styles.selPillText, reqMode === m && styles.selPillTextActive]}>
                    {m.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Preferred Schedule</Text>
            <TextInput style={styles.input} value={reqSchedule} onChangeText={setReqSchedule} />

            <Text style={styles.inputLabel}>Message</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top', paddingTop: 10 }]}
              multiline
              placeholder="Share your EAPCET target and syllabus requirements..."
              placeholderTextColor="#94a3b8"
              value={reqMessage}
              onChangeText={setReqMessage}
            />

            <TouchableOpacity
              style={[styles.submitModalBtn, submittingReq && { opacity: 0.7 }]}
              disabled={submittingReq}
              onPress={handleSubmitTuitionRequest}
            >
              {submittingReq ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.submitModalText}>Send Tuition Request</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  loadingText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  errorTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  errorSub: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  backFallbackBtn: { backgroundColor: '#0284c7', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  backFallbackText: { color: '#ffffff', fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#d1fae5',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8
  },
  verifiedText: { fontSize: 10, fontWeight: '800', color: '#059669' },
  scrollContent: { padding: 16, paddingBottom: 100 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12
  },
  bannerOk: { backgroundColor: '#d1fae5' },
  bannerErr: { backgroundColor: '#fee2e2' },
  bannerText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0f172a' },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12
  },
  heroTopRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  avatarImg: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#e2e8f0' },
  avatarFallback: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarInitials: { fontSize: 22, fontWeight: '900', color: '#0284c7' },
  tutorName: { fontSize: 19, fontWeight: '800', color: '#0f172a' },
  headline: { fontSize: 13, color: '#475569', marginTop: 2 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  modeTag: { backgroundColor: '#f3e8ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  modeTagText: { fontSize: 10, fontWeight: '800', color: '#7e22ce' },
  expTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  expTagText: { fontSize: 11, fontWeight: '700', color: '#0f172a' },
  genderTag: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  genderTagText: { fontSize: 11, fontWeight: '600', color: '#475569', textTransform: 'capitalize' },
  privacyNotice: {
    marginTop: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  privacyText: { fontSize: 11, color: '#64748b', lineHeight: 16 },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  infoLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  infoValue: { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 1 },
  feeLabel: { fontSize: 13, fontWeight: '700', color: '#475569' },
  feeValue: { fontSize: 14, fontWeight: '800', color: '#059669' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  subjChip: { backgroundColor: '#e0f2fe', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  subjChipText: { fontSize: 12, fontWeight: '700', color: '#0284c7' },
  clsChip: { backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  clsChipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  bioText: { fontSize: 13, color: '#334155', lineHeight: 20 },
  slotHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  slotCountBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
    backgroundColor: '#d1fae5',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8
  },
  emptySlotText: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  slotsList: { gap: 8 },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  slotCardSelected: { backgroundColor: '#f0f9ff', borderColor: '#0284c7' },
  slotDateText: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  slotTimeText: { fontSize: 12, color: '#475569', marginTop: 1 },
  pickPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#e2e8f0' },
  pickPillSelected: { backgroundColor: '#0284c7' },
  pickPillText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  pickPillTextSelected: { color: '#ffffff' },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#ffffff',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0'
  },
  msgBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#e0f2fe',
    paddingVertical: 13,
    borderRadius: 12
  },
  msgBtnText: { fontSize: 13, fontWeight: '800', color: '#0284c7' },
  bookDemoBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#7c3aed',
    paddingVertical: 13,
    borderRadius: 12
  },
  bookDemoBtnText: { fontSize: 13, fontWeight: '800', color: '#ffffff' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    maxHeight: '88%'
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a', flex: 1, paddingRight: 8 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 8 },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 8
  },
  slotOption: {
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc'
  },
  slotOptionActive: { borderColor: '#0284c7', backgroundColor: '#f0f9ff' },
  slotOptionText: { fontSize: 13, color: '#0f172a', fontWeight: '600' },
  pillSelectRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  selPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  selPillActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  selPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  selPillTextActive: { color: '#ffffff' },
  errBox: { backgroundColor: '#fee2e2', borderRadius: 10, padding: 10, marginVertical: 8 },
  errText: { fontSize: 12, color: '#b91c1c', fontWeight: '700' },
  submitModalBtn: {
    backgroundColor: '#7c3aed',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12
  },
  submitModalText: { color: '#ffffff', fontSize: 14, fontWeight: '800' }
});
