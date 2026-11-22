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
  Alert,
  FlatList
} from 'react-native';
import {
  ArrowLeft,
  Search,
  FileText,
  Download,
  Eye,
  KeyRound,
  PlayCircle,
  Filter,
  AlertCircle,
  X
} from 'lucide-react-native';
import { API } from '../../services/api';
import { PreviousPaper } from '../../types';
import { PdfViewerModal } from '../../components/PdfViewerModal';
import { SubscriptionModal } from '../../components/SubscriptionModal';
import { downloadDocumentFile } from '../../services/downloadHelper';

interface Props {
  onBack: () => void;
  onStartPaperTest?: (testId: number | string) => void;
}

export const PreviousPapersScreen: React.FC<Props> = ({ onBack, onStartPaperTest }) => {
  const [papers, setPapers] = useState<PreviousPaper[]>([]);
  const [stateOptions, setStateOptions] = useState<Array<{ code: string; name: string; total_papers: number }>>([]);
  const [yearOptions, setYearOptions] = useState<Array<{ year: number; total: number }>>([]);

  const [selectedState, setSelectedState] = useState<string>('AP');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedSession, setSelectedSession] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingPaperId, setDownloadingPaperId] = useState<number | string | null>(null);
  const [startingPaperId, setStartingPaperId] = useState<number | string | null>(null);
  const [subModalVisible, setSubModalVisible] = useState(false);

  const handleStartCbtAttempt = async (item: PreviousPaper) => {
    if (!onStartPaperTest) return;
    try {
      setStartingPaperId(item.id);
      if (item.mock_test_id) {
        onStartPaperTest(item.mock_test_id);
        return;
      }
      const res = await API.startPreviousPaperCBT(item.id);
      if (res.success && res.test_id) {
        onStartPaperTest(res.test_id);
      } else {
        Alert.alert('Unable to Start Test', res.message || 'Could not prepare CBT test for this paper.');
      }
    } catch (err: any) {
      Alert.alert('Test Error', err?.message || 'Failed to start CBT test.');
    } finally {
      setStartingPaperId(null);
    }
  };

  const [pdfModal, setPdfModal] = useState<{
    visible: boolean;
    title: string;
    subtitle?: string;
    pdfUrl: string | null;
    downloadUrl?: string | null;
  }>({ visible: false, title: '', pdfUrl: null });

  const loadFilters = useCallback(async () => {
    try {
      const res = await API.getPreviousPapersFilters();
      if (res.success && res.filters) {
        setStateOptions(res.filters.states || []);
        setYearOptions(res.filters.years || []);
      }
    } catch {
      // Non-fatal: filter pills simply show All if unavailable
    }
  }, []);

  const loadPapers = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoading(true);
      setError(null);
      try {
        const params: string[] = [];
        if (selectedState !== 'ALL') params.push(`state=${encodeURIComponent(selectedState)}`);
        if (selectedSubject !== 'ALL') params.push(`exam=${encodeURIComponent(selectedSubject)}`);
        if (selectedYear !== 'ALL') params.push(`year=${encodeURIComponent(selectedYear)}`);
        if (selectedSession !== 'ALL') params.push(`session=${encodeURIComponent(selectedSession)}`);
        if (searchQuery.trim()) params.push(`search=${encodeURIComponent(searchQuery.trim())}`);
        const qs = params.length > 0 ? `?${params.join('&')}` : '';

        const res = await API.getPreviousPapers(qs);
        if (res.success) {
          setPapers(res.papers || []);
        } else {
          setError(res.message || 'Failed to load previous papers.');
        }
      } catch (err: any) {
        setError(err?.message || 'Unable to connect to server.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedState, selectedSubject, selectedYear, selectedSession, searchQuery]
  );

  useEffect(() => {
    loadFilters();
  }, [loadFilters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPapers(false);
    }, 200);
    return () => clearTimeout(timer);
  }, [loadPapers]);

  const openDocument = async (paperId: number | string, title: string, subtitle: string, pdfUrl?: string | null, downloadUrl?: string | null) => {
    if (!pdfUrl && !downloadUrl) {
      Alert.alert('Unavailable', 'PDF file is not attached to this item yet.');
      return;
    }
    try {
      const access = await API.checkFreemiumAccess('previous_paper', paperId);
      if (access && access.allowed === false) {
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }
    setPdfModal({
      visible: true,
      title,
      subtitle,
      pdfUrl: pdfUrl || downloadUrl || null,
      downloadUrl: downloadUrl || pdfUrl || null
    });
  };

  const handleDownloadPaper = async (item: PreviousPaper) => {
    const targetUrl = item.download_url || item.pdf_url;
    if (!targetUrl) {
      Alert.alert('File Unavailable', 'No PDF file is available for this question paper.');
      return;
    }
    try {
      const access = await API.checkFreemiumAccess('previous_paper', item.id);
      if (access && access.allowed === false) {
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }
    setDownloadingPaperId(item.id);
    try {
      await downloadDocumentFile({
        url: targetUrl,
        title: `${item.exam_name}_${item.year}`,
        fileType: 'pdf'
      });
    } finally {
      setDownloadingPaperId(null);
    }
  };

  const totalPapersCount = stateOptions.reduce((sum, s) => sum + Number(s.total_papers || 0), 0);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Previous Question Papers</Text>
          <Text style={styles.headerSub}>
            {totalPapersCount > 0 ? `${totalPapersCount} published EAPCET/EAMCET shifts` : `${papers.length} papers loaded`}
          </Text>
        </View>
      </View>

      <View style={styles.filterContainer}>
        <View style={styles.searchBox}>
          <Search size={17} color="#64748b" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search year, shift, date, exam..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.stateTwoFilterRow}>
          <TouchableOpacity
            style={[styles.stateTwoFilterBtn, selectedState === 'AP' && styles.stateTwoFilterBtnActive]}
            onPress={() => setSelectedState('AP')}
            activeOpacity={0.85}
          >
            <Text style={[styles.stateTwoFilterText, selectedState === 'AP' && styles.stateTwoFilterTextActive]}>
              🏛️ AP EAPCET Previous Year Tests
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.stateTwoFilterBtn, (selectedState === 'TG' || selectedState === 'TS') && styles.stateTwoFilterBtnActive]}
            onPress={() => setSelectedState('TG')}
            activeOpacity={0.85}
          >
            <Text style={[styles.stateTwoFilterText, (selectedState === 'TG' || selectedState === 'TS') && styles.stateTwoFilterTextActive]}>
              🏛️ TS EAPCET Previous Year Tests
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {[
            { id: 'ALL', label: 'All Subjects' },
            { id: 'Engineering', label: 'Engineering (MPC)' },
            { id: 'Mathematics', label: 'Mathematics' },
            { id: 'Physics', label: 'Physics' },
            { id: 'Chemistry', label: 'Chemistry' }
          ].map((sub) => (
            <TouchableOpacity
              key={sub.id}
              style={[styles.chip, selectedSubject === sub.id && styles.chipActive]}
              onPress={() => setSelectedSubject(sub.id)}
            >
              <Text style={[styles.chipText, selectedSubject === sub.id && styles.chipTextActive]}>
                {sub.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <TouchableOpacity
            style={[styles.yearChip, selectedYear === 'ALL' && styles.yearChipActive]}
            onPress={() => setSelectedYear('ALL')}
          >
            <Text style={[styles.yearChipText, selectedYear === 'ALL' && styles.yearChipTextActive]}>All Years</Text>
          </TouchableOpacity>
          {yearOptions.map((yr) => (
            <TouchableOpacity
              key={String(yr.year)}
              style={[styles.yearChip, selectedYear === String(yr.year) && styles.yearChipActive]}
              onPress={() => setSelectedYear(String(yr.year))}
            >
              <Text style={[styles.yearChipText, selectedYear === String(yr.year) && styles.yearChipTextActive]}>
                {yr.year} ({yr.total})
              </Text>
            </TouchableOpacity>
          ))}
          {(['ALL', 'Morning', 'Afternoon'] as const).map((sess) => (
            <TouchableOpacity
              key={sess}
              style={[styles.sessChip, selectedSession === sess && styles.sessChipActive]}
              onPress={() => setSelectedSession(sess)}
            >
              <Text style={[styles.sessChipText, selectedSession === sess && styles.sessChipTextActive]}>
                {sess === 'ALL' ? 'All Sessions' : sess}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Fetching verified papers...</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <AlertCircle size={40} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadPapers(false)}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={papers}
          keyExtractor={(item) => String(item.id || item.paper_code)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFilters();
                loadPapers(true);
              }}
              colors={['#0284c7']}
            />
          }
          ListHeaderComponent={
            <View style={styles.resultCountRow}>
              <Filter size={13} color="#64748b" />
              <Text style={styles.resultCountText}>Showing {papers.length} question papers</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={[styles.stateBadge, item.state === 'AP' ? styles.apBadge : styles.tgBadge]}>
                  <Text style={[styles.stateBadgeText, item.state === 'AP' ? styles.apBadgeText : styles.tgBadgeText]}>
                    {item.state} • {item.year}
                  </Text>
                </View>
                {item.session ? (
                  <View style={styles.metaBadge}>
                    <Text style={styles.metaBadgeText}>{item.session}</Text>
                  </View>
                ) : null}
                {item.shift ? (
                  <View style={styles.metaBadge}>
                    <Text style={styles.metaBadgeText}>{item.shift}</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.cardTitle}>{item.exam_name}</Text>
              {item.subject ? <Text style={styles.subjectLabel}>{item.subject}</Text> : null}
              {item.description ? <Text style={styles.descLabel} numberOfLines={2}>{item.description}</Text> : null}

              <View style={styles.metaRow}>
                {item.exam_date ? <Text style={styles.metaItem}>Date: {item.exam_date}</Text> : null}
                {item.medium ? <Text style={styles.metaItem}>Medium: {item.medium}</Text> : null}
                {item.page_count ? <Text style={styles.metaItem}>{item.page_count} Pages</Text> : null}
                {item.file_size_mb ? <Text style={styles.metaItem}>{item.file_size_mb} MB</Text> : null}
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() =>
                    openDocument(
                      item.id,
                      item.exam_name,
                      `${item.state} EAPCET ${item.year}${item.shift ? ` • ${item.shift}` : ''}`,
                      item.watermarked_url || item.pdf_url,
                      null
                    )
                  }
                  activeOpacity={0.8}
                >
                  <Eye size={14} color="#ffffff" />
                  <Text style={styles.primaryBtnText}>View PDF</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.secondaryBtn, downloadingPaperId === item.id && styles.secondaryBtnDisabled]}
                  onPress={() => handleDownloadPaper(item)}
                  disabled={downloadingPaperId === item.id}
                  activeOpacity={0.8}
                >
                  {downloadingPaperId === item.id ? (
                    <ActivityIndicator size="small" color="#0284c7" />
                  ) : (
                    <>
                      <Download size={14} color="#0284c7" />
                      <Text style={styles.secondaryBtnText}>Download</Text>
                    </>
                  )}
                </TouchableOpacity>

                {item.answer_key_url ? (
                  <TouchableOpacity
                    style={styles.keyBtn}
                    onPress={() =>
                      openDocument(
                        item.id,
                        `${item.exam_name} — Answer Key`,
                        'Official Verified Answer Key',
                        item.answer_key_url,
                        null
                      )
                    }
                    activeOpacity={0.8}
                  >
                    <KeyRound size={14} color="#059669" />
                    <Text style={styles.keyBtnText}>Answer Key</Text>
                  </TouchableOpacity>
                ) : null}

                {onStartPaperTest ? (
                  <TouchableOpacity
                    style={styles.practiceBtn}
                    onPress={() => handleStartCbtAttempt(item)}
                    disabled={startingPaperId === item.id}
                    activeOpacity={0.8}
                  >
                    {startingPaperId === item.id ? (
                      <ActivityIndicator size="small" color="#7c3aed" />
                    ) : (
                      <>
                        <PlayCircle size={14} color="#7c3aed" />
                        <Text style={styles.practiceBtnText}>Attempt CBT Test</Text>
                      </>
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <FileText size={44} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No Matching Papers</Text>
              <Text style={styles.emptySub}>Try resetting your year, state, or search filters.</Text>
              <TouchableOpacity
                style={styles.resetFilterBtn}
                onPress={() => {
                  setSelectedState('ALL');
                  setSelectedYear('ALL');
                  setSelectedSession('ALL');
                  setSearchQuery('');
                }}
              >
                <Text style={styles.resetFilterBtnText}>Reset Filters</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      <PdfViewerModal
        visible={pdfModal.visible}
        title={pdfModal.title}
        subtitle={pdfModal.subtitle}
        pdfUrl={pdfModal.pdfUrl}
        downloadUrl={pdfModal.downloadUrl}
        onClose={() => setPdfModal((prev) => ({ ...prev, visible: false }))}
      />

      <SubscriptionModal
        visible={subModalVisible}
        onClose={() => setSubModalVisible(false)}
        onSuccess={() => setSubModalVisible(false)}
        featureName="Previous Year Papers"
      />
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
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 12
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  filterContainer: {
    backgroundColor: '#ffffff',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
    paddingTop: 12
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    height: 42,
    gap: 8
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0f172a' },
  stateTwoFilterRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 3,
    gap: 4
  },
  stateTwoFilterBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stateTwoFilterBtnActive: {
    backgroundColor: '#0284c7',
    shadowColor: '#0284c7',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2
  },
  stateTwoFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center'
  },
  stateTwoFilterTextActive: {
    color: '#ffffff'
  },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  chipActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#ffffff' },
  yearChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  yearChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  yearChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  yearChipTextActive: { color: '#ffffff' },
  sessChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  sessChipActive: { backgroundColor: '#e0f2fe', borderColor: '#0284c7' },
  sessChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  sessChipTextActive: { color: '#0284c7', fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  loadingText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  errorText: { fontSize: 14, color: '#ef4444', textAlign: 'center', fontWeight: '600' },
  retryBtn: { backgroundColor: '#0284c7', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { color: '#ffffff', fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 70 },
  resultCountRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  resultCountText: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  cardHeader: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  stateBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  apBadge: { backgroundColor: '#e0f2fe' },
  tgBadge: { backgroundColor: '#f3e8ff' },
  stateBadgeText: { fontSize: 11, fontWeight: '800' },
  apBadgeText: { color: '#0284c7' },
  tgBadgeText: { color: '#7e22ce' },
  metaBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  metaBadgeText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  subjectLabel: { fontSize: 12, fontWeight: '700', color: '#0284c7', marginBottom: 4 },
  descLabel: { fontSize: 12, color: '#64748b', marginBottom: 8, lineHeight: 16 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
  metaItem: { fontSize: 12, color: '#64748b' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10
  },
  primaryBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10
  },
  secondaryBtnDisabled: { opacity: 0.6 },
  secondaryBtnText: { color: '#0284c7', fontSize: 12, fontWeight: '700' },
  keyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#d1fae5',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10
  },
  keyBtnText: { color: '#059669', fontSize: 12, fontWeight: '700' },
  practiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f3e8ff',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10
  },
  practiceBtnText: { color: '#7c3aed', fontSize: 12, fontWeight: '700' },
  emptyWrap: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 28, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  resetFilterBtn: {
    marginTop: 6,
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10
  },
  resetFilterBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 12 }
});
