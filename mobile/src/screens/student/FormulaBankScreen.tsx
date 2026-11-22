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
import { ArrowLeft, Search, Calculator, Eye, Download, AlertCircle, X, FileText, CheckCircle2 } from 'lucide-react-native';
import { API } from '../../services/api';
import { PdfViewerModal } from '../../components/PdfViewerModal';
import { SubscriptionModal } from '../../components/SubscriptionModal';
import { downloadDocumentFile } from '../../services/downloadHelper';

interface Props {
  onBack: () => void;
}

const SUBJECT_TABS = [
  { id: '', label: 'All MPC' },
  { id: '1', label: 'Mathematics' },
  { id: '2', label: 'Physics' },
  { id: '3', label: 'Chemistry' }
];

const STATE_FILTERS = [
  { id: 'ALL', label: 'Both AP & TG' },
  { id: 'AP_EAPCET', label: 'AP EAPCET' },
  { id: 'TS_EAPCET', label: 'TG EAPCET' }
];

export const FormulaBankScreen: React.FC<Props> = ({ onBack }) => {
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [selectedChapter, setSelectedChapter] = useState<string>('all');
  const [chapters, setChapters] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [formulas, setFormulas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | string | null>(null);
  const [subModalVisible, setSubModalVisible] = useState(false);

  const [pdfModal, setPdfModal] = useState<{
    visible: boolean;
    title: string;
    subtitle?: string;
    pdfUrl: string | null;
  }>({ visible: false, title: '', pdfUrl: null });

  // Fetch chapters for filtering
  useEffect(() => {
    fetch('/api/home/chapters')
      .then(r => r.json())
      .then(d => d.success && setChapters(d.chapters || []))
      .catch(() => {});
  }, []);

  const loadFormulas = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoading(true);
      setError(null);
      try {
        const params: string[] = [];
        if (selectedSubject) params.push(`subject_id=${encodeURIComponent(selectedSubject)}`);
        if (selectedState !== 'ALL') params.push(`state_exam=${encodeURIComponent(selectedState)}`);
        if (selectedChapter !== 'all') params.push(`chapter_id=${encodeURIComponent(selectedChapter)}`);
        if (searchQuery.trim()) params.push(`search=${encodeURIComponent(searchQuery.trim())}`);
        const qs = params.length > 0 ? `?${params.join('&')}` : '';

        const res = await API.getFormulas(qs);
        if (res.success) {
          setFormulas(res.formulas || []);
        } else {
          setError(res.message || 'Failed loading formula documents.');
        }
      } catch (err: any) {
        setError(err?.message || 'Unable to connect to server.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedSubject, selectedState, selectedChapter, searchQuery]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFormulas(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [loadFormulas]);

  const handleOpenFormulaPdf = async (item: any) => {
    const pdf = item.pdf_url || item.file_url;
    if (!pdf) {
      Alert.alert('File Unavailable', 'No PDF document is attached to this formula entry.');
      return;
    }
    try {
      const access = await API.checkFreemiumAccess('formula', item.id);
      if (access && access.allowed === false) {
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }
    setPdfModal({
      visible: true,
      title: item.title,
      subtitle: `${item.subject_name || 'MPC'}${item.chapter_name ? ` • ${item.chapter_name}` : ''}`,
      pdfUrl: pdf
    });
  };

  const handleDownloadFormulaPdf = async (item: any) => {
    const pdf = item.pdf_url || item.file_url;
    if (!pdf) {
      Alert.alert('File Unavailable', 'No downloadable PDF file is attached to this formula entry.');
      return;
    }
    try {
      const access = await API.checkFreemiumAccess('formula', item.id);
      if (access && access.allowed === false) {
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }
    setDownloadingId(item.id);
    try {
      await downloadDocumentFile(pdf, item.title);
      // Track download on server
      fetch(`/api/home/formulas/${item.id}/download`, { method: 'POST' }).catch(() => {});
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredChapters = chapters.filter(c => !selectedSubject || String(c.subject_id) === String(selectedSubject));

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Formula Bank</Text>
          <Text style={styles.headerSub}>{formulas.length} official formula PDF handbooks</Text>
        </View>
      </View>

      {/* Filter and Search Controls */}
      <View style={styles.controlsWrap}>
        <View style={styles.searchBox}>
          <Search size={17} color="#64748b" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search formula PDF, topic, chapter..."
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

        {/* Subject Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {SUBJECT_TABS.map((tab) => {
            const active = selectedSubject === tab.id;
            return (
              <TouchableOpacity
                key={tab.id || 'all'}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => {
                  setSelectedSubject(tab.id);
                  setSelectedChapter('all');
                }}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* State Filter Pills */}
        <View style={styles.stateRow}>
          {STATE_FILTERS.map((s) => {
            const active = selectedState === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                style={[styles.statePill, active && styles.statePillActive]}
                onPress={() => setSelectedState(s.id)}
              >
                <Text style={[styles.statePillText, active && styles.statePillTextActive]}>{s.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Chapter Filter Bar (if subject chosen) */}
        {selectedSubject !== '' && filteredChapters.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chapRow}>
            <TouchableOpacity
              style={[styles.chapChip, selectedChapter === 'all' && styles.chapChipActive]}
              onPress={() => setSelectedChapter('all')}
            >
              <Text style={[styles.chapChipText, selectedChapter === 'all' && styles.chapChipTextActive]}>
                All Chapters
              </Text>
            </TouchableOpacity>
            {filteredChapters.map((c) => {
              const active = String(selectedChapter) === String(c.id);
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.chapChip, active && styles.chapChipActive]}
                  onPress={() => setSelectedChapter(String(c.id))}
                >
                  <Text style={[styles.chapChipText, active && styles.chapChipTextActive]}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Content Area */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Loading formula PDFs...</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <AlertCircle size={40} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadFormulas(false)}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={formulas}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFormulas(true);
              }}
              colors={['#0284c7']}
            />
          }
          renderItem={({ item }) => {
            const subjName = item.subject_name || 'MPC';
            const subjBadge =
              String(item.subject_id) === '1'
                ? { bg: '#eff6ff', text: '#0284c7' }
                : String(item.subject_id) === '2'
                ? { bg: '#faf5ff', text: '#7c3aed' }
                : { bg: '#ecfdf5', text: '#059669' };

            const isDownloading = downloadingId === item.id;

            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={[styles.subjBadge, { backgroundColor: subjBadge.bg }]}>
                    <Text style={[styles.subjBadgeText, { color: subjBadge.text }]}>{subjName}</Text>
                  </View>
                  <View style={styles.scopeBadge}>
                    <Text style={styles.scopeBadgeText}>
                      {item.chapter_name ? item.chapter_name : 'Complete Subject Formula Book'}
                    </Text>
                  </View>
                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>PDF {item.file_size ? `• ${item.file_size}` : ''}</Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{item.title}</Text>

                {item.topic ? (
                  <Text style={styles.topicText}>Topic: {item.topic}</Text>
                ) : null}

                {item.description ? (
                  <Text style={styles.descText} numberOfLines={3}>{item.description}</Text>
                ) : null}

                {/* Independent View & Download Buttons */}
                <View style={styles.cardFooter}>
                  <Text style={styles.dlCount}>
                    {Number(item.download_count || 0)} download{Number(item.download_count || 0) === 1 ? '' : 's'}
                  </Text>
                  <View style={styles.actionBtnsRow}>
                    <TouchableOpacity
                      style={styles.openBtn}
                      onPress={() => handleOpenFormulaPdf(item)}
                      activeOpacity={0.8}
                    >
                      <Eye size={14} color="#0284c7" />
                      <Text style={styles.openBtnText}>View PDF</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.downloadBtn, isDownloading && styles.downloadBtnDisabled]}
                      onPress={() => handleDownloadFormulaPdf(item)}
                      disabled={isDownloading}
                      activeOpacity={0.8}
                    >
                      {isDownloading ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Download size={14} color="#ffffff" />
                          <Text style={styles.downloadBtnText}>Download</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Calculator size={44} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No Formula PDFs Found</Text>
              <Text style={styles.emptySub}>
                Formula documents published from the Admin Portal appear here automatically.
              </Text>
            </View>
          }
        />
      )}

      {/* In-App PDF Viewer Modal */}
      <PdfViewerModal
        visible={pdfModal.visible}
        title={pdfModal.title}
        subtitle={pdfModal.subtitle}
        pdfUrl={pdfModal.pdfUrl}
        onClose={() => setPdfModal((prev) => ({ ...prev, visible: false }))}
      />

      <SubscriptionModal
        visible={subModalVisible}
        onClose={() => setSubModalVisible(false)}
        onSuccess={() => setSubModalVisible(false)}
        featureName="Formula Bank"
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 12
  },
  backBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a'
  },
  headerSub: {
    fontSize: 12,
    color: '#64748b'
  },
  controlsWrap: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    marginVertical: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    padding: 0
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  tabActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7'
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569'
  },
  tabTextActive: {
    color: '#ffffff'
  },
  stateRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 6
  },
  statePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  statePillActive: {
    backgroundColor: '#e0f2fe',
    borderColor: '#38bdf8'
  },
  statePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b'
  },
  statePillTextActive: {
    color: '#0284c7',
    fontWeight: '700'
  },
  chapRow: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: 8,
    paddingBottom: 4
  },
  chapChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f1f5f9'
  },
  chapChipActive: {
    backgroundColor: '#334155'
  },
  chapChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569'
  },
  chapChipTextActive: {
    color: '#ffffff'
  },
  listContent: {
    padding: 16,
    gap: 12
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600'
  },
  errorText: {
    fontSize: 13,
    color: '#ef4444',
    textAlign: 'center'
  },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#0284c7',
    borderRadius: 8
  },
  retryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8
  },
  subjBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  subjBadgeText: {
    fontSize: 11,
    fontWeight: '800'
  },
  scopeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#f1f5f9'
  },
  scopeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569'
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b'
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4
  },
  topicText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#7c3aed',
    marginBottom: 4
  },
  descText: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
    marginBottom: 10
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10
  },
  dlCount: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600'
  },
  actionBtnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd'
  },
  openBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284c7'
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#0284c7'
  },
  downloadBtnDisabled: {
    opacity: 0.7
  },
  downloadBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff'
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#334155'
  },
  emptySub: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center'
  }
});
