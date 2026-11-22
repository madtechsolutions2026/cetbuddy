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
  FlatList,
  Platform,
  StatusBar
} from 'react-native';
import { ArrowLeft, Search, BookOpen, Eye, Download, AlertCircle, X } from 'lucide-react-native';
import { API } from '../../services/api';
import { StudyMaterial } from '../../types';
import { PdfViewerModal } from '../../components/PdfViewerModal';
import { SubscriptionModal } from '../../components/SubscriptionModal';
import { downloadDocumentFile } from '../../services/downloadHelper';

interface Props {
  onBack: () => void;
}

const STATE_TABS = [
  { id: 'AP', label: 'AP EAPCET' },
  { id: 'TS', label: 'TS EAPCET' }
];

const SUBJECT_TABS = [
  { id: '', label: 'All MPC' },
  { id: '1', label: 'Mathematics' },
  { id: '2', label: 'Physics' },
  { id: '3', label: 'Chemistry' }
];

const INTER_YEAR_TABS = [
  { id: 'ALL', label: 'All Years' },
  { id: 'FIRST_YEAR', label: '1st Year' },
  { id: 'SECOND_YEAR', label: '2nd Year' }
];

const CATEGORY_TABS = [
  { id: 'ALL', label: 'All Types' },
  { id: 'notes', label: 'Revision Notes' },
  { id: 'important_questions', label: 'Important Questions' },
  { id: 'formula_sheet', label: 'Formula Sheets' }
];

export const StudyMaterialsScreen: React.FC<Props> = ({ onBack }) => {
  const [selectedState, setSelectedState] = useState<string>('AP');
  const [selectedInterYear, setSelectedInterYear] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | string | null>(null);
  const [subModalVisible, setSubModalVisible] = useState(false);

  const [pdfModal, setPdfModal] = useState<{
    visible: boolean;
    item?: StudyMaterial;
    title: string;
    subtitle?: string;
    pdfUrl: string | null;
  }>({ visible: false, title: '', pdfUrl: null });

  const loadMaterials = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoading(true);
      setError(null);
      try {
        const params: string[] = [];
        if (selectedState && selectedState !== 'ALL') params.push(`state=${encodeURIComponent(selectedState)}`);
        if (selectedInterYear && selectedInterYear !== 'ALL') params.push(`inter_year=${encodeURIComponent(selectedInterYear)}`);
        if (selectedCategory && selectedCategory !== 'ALL') params.push(`category=${encodeURIComponent(selectedCategory)}`);
        if (selectedSubject) params.push(`subject_id=${encodeURIComponent(selectedSubject)}`);
        if (searchQuery.trim()) params.push(`search=${encodeURIComponent(searchQuery.trim())}`);
        const qs = params.length > 0 ? `?${params.join('&')}` : '';

        const res = await API.getStudyMaterials(qs);
        if (res.success) {
          setMaterials(res.materials || []);
        } else {
          setError(res.message || 'Failed loading study materials.');
        }
      } catch (err: any) {
        setError(err?.message || 'Unable to connect to server.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedState, selectedInterYear, selectedCategory, selectedSubject, searchQuery]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMaterials(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [loadMaterials]);

  const handleOpenMaterial = async (item: StudyMaterial) => {
    if (!item.file_url) {
      Alert.alert('File Unavailable', 'No document file is attached to this study material yet.');
      return;
    }
    try {
      const access = await API.checkFreemiumAccess('study_material', item.id);
      if (access && access.allowed === false) {
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }
    setPdfModal({
      visible: true,
      item,
      title: item.title,
      subtitle: `${item.subject_name || 'MPC'}${item.chapter_name ? ` • ${item.chapter_name}` : ''}`,
      pdfUrl: item.file_url
    });
  };

  const handleDownloadMaterial = async (item: StudyMaterial) => {
    if (!item.file_url) {
      Alert.alert('File Unavailable', 'No document file is attached to this study material yet.');
      return;
    }
    try {
      const access = await API.checkFreemiumAccess('study_material', item.id);
      if (access && access.allowed === false) {
        setSubModalVisible(true);
        return;
      }
    } catch {
      // Fallback
    }
    setDownloadingId(item.id);
    try {
      await downloadDocumentFile({
        url: item.file_url,
        title: item.title,
        fileType: item.file_type || item.material_type || 'pdf',
        onSuccess: () => trackDownload(item)
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const trackDownload = async (item?: StudyMaterial) => {
    if (!item) return;
    try {
      await API.incrementMaterialDownload(item.id);
      setMaterials((prev) =>
        prev.map((m) =>
          m.id === item.id ? { ...m, download_count: Number(m.download_count || 0) + 1 } : m
        )
      );
    } catch {
      // Silent count failure
    }
  };

  return (
    <View style={styles.container}>
      {/* 1. Header with back button & title */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.8}>
          <ArrowLeft size={20} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Study Materials</Text>
          <Text style={styles.headerSub}>{materials.length} verified notes, formula sheets & questions</Text>
        </View>
      </View>

      {/* 2. Search & Compact Filters Wrapper */}
      <View style={styles.controlsWrap}>
        {/* Search Bar */}
        <View style={styles.searchBox}>
          <Search size={16} color="#64748b" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search notes, chapters, topics..."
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

        {/* 3. Exactly One AP EAPCET / TS EAPCET State Selector */}
        <View style={styles.stateSwitchRow}>
          {STATE_TABS.map((tab) => {
            const active = selectedState === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.stateSwitchBtn, active && styles.stateSwitchBtnActive]}
                onPress={() => setSelectedState(tab.id)}
                activeOpacity={0.85}
              >
                <Text style={[styles.stateSwitchText, active && styles.stateSwitchTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 4. Compact Filter Section */}
        {/* Row A: Subject Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {SUBJECT_TABS.map((tab) => {
            const active = selectedSubject === tab.id;
            return (
              <TouchableOpacity
                key={tab.id || 'all'}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedSubject(tab.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Row B: Year Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {INTER_YEAR_TABS.map((tab) => {
            const active = selectedInterYear === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedInterYear(tab.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Row C: Material Type Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {CATEGORY_TABS.map((tab) => {
            const active = selectedCategory === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategory(tab.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 5. Study Material Cards List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Loading study materials...</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <AlertCircle size={40} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadMaterials(false)}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={materials}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadMaterials(true);
              }}
              colors={['#0284c7']}
            />
          }
          renderItem={({ item }) => {
            const isBoth = (item as any).state === 'BOTH' || (item as any).state_exam === 'BOTH';
            const catLabel = (item as any).material_category
              ? String((item as any).material_category).replace(/_/g, ' ')
              : 'Study Notes';

            return (
              <View style={styles.card}>
                {/* Metadata Pills Header: Subject, Year, Type, and small AP & TS badge only when available for both */}
                <View style={styles.cardTop}>
                  <View style={styles.subjBadge}>
                    <Text style={styles.subjBadgeText}>{item.subject_name || 'MPC'}</Text>
                  </View>

                  {(item as any).inter_year_label && (item as any).inter_year !== 'BOTH' && (
                    <View style={styles.interYearBadge}>
                      <Text style={styles.interYearBadgeText}>{(item as any).inter_year_label}</Text>
                    </View>
                  )}

                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>
                      {catLabel.charAt(0).toUpperCase() + catLabel.slice(1)}
                    </Text>
                  </View>

                  {/* Only show state badge if material is available for BOTH states */}
                  {isBoth && (
                    <View style={styles.bothBadge}>
                      <Text style={styles.bothBadgeText}>AP &amp; TS</Text>
                    </View>
                  )}

                  <View style={styles.formatBadge}>
                    <Text style={styles.formatBadgeText}>{item.file_type || item.material_type || 'PDF'}</Text>
                  </View>
                </View>

                {/* Title */}
                <Text style={styles.cardTitle}>{item.title}</Text>

                {/* Subject & Chapter / Topic */}
                {item.chapter_name ? (
                  <Text style={styles.chapterText}>
                    {item.chapter_name}{item.topic ? ` • ${item.topic}` : ''}
                  </Text>
                ) : item.topic ? (
                  <Text style={styles.chapterText}>{item.topic}</Text>
                ) : null}

                {/* Description if present */}
                {Boolean(item.description) && (
                  <Text style={styles.descText} numberOfLines={2}>
                    {item.description}
                  </Text>
                )}

                {/* Card Footer: Download count + exactly 1 Open action and 1 Download action */}
                <View style={styles.cardFooter}>
                  <Text style={styles.dlCount}>
                    {Number(item.download_count || 0)} download{Number(item.download_count || 0) === 1 ? '' : 's'}
                  </Text>
                  <View style={styles.actionBtnsRow}>
                    <TouchableOpacity
                      style={styles.openBtn}
                      onPress={() => handleOpenMaterial(item)}
                      activeOpacity={0.8}
                    >
                      <Eye size={14} color="#0284c7" />
                      <Text style={styles.openBtnText}>Open / View</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.downloadBtn, downloadingId === item.id && styles.downloadBtnDisabled]}
                      onPress={() => handleDownloadMaterial(item)}
                      disabled={downloadingId === item.id}
                      activeOpacity={0.8}
                    >
                      {downloadingId === item.id ? (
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
              <BookOpen size={42} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No Study Materials Found</Text>
              <Text style={styles.emptySub}>
                Try adjusting the subject, year, or search query.
              </Text>
            </View>
          }
        />
      )}

      {/* PDF Reading Modal (Opening displays PDF; does not download) */}
      <PdfViewerModal
        visible={pdfModal.visible}
        title={pdfModal.title}
        subtitle={pdfModal.subtitle}
        pdfUrl={pdfModal.pdfUrl}
        downloadUrl={pdfModal.pdfUrl}
        onClose={() => setPdfModal((prev) => ({ ...prev, visible: false }))}
        onDownloadComplete={() => trackDownload(pdfModal.item)}
      />

      {/* Premium Upgrade Modal */}
      <SubscriptionModal
        visible={subModalVisible}
        onClose={() => setSubModalVisible(false)}
        onSuccess={() => setSubModalVisible(false)}
        featureName="Study Materials"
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
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 12
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a'
  },
  headerSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1
  },
  controlsWrap: {
    backgroundColor: '#ffffff',
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 8
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    marginHorizontal: 16,
    paddingHorizontal: 10,
    height: 38,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0
  },
  stateSwitchRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 2.5,
    gap: 4
  },
  stateSwitchBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stateSwitchBtnActive: {
    backgroundColor: '#0284c7',
    shadowColor: '#0284c7',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2
  },
  stateSwitchText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
    textAlign: 'center'
  },
  stateSwitchTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },
  tabRow: {
    paddingHorizontal: 16,
    gap: 6
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  chipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7'
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569'
  },
  chipTextActive: {
    color: '#ffffff',
    fontWeight: '700'
  },
  listContent: {
    padding: 14,
    paddingBottom: 110
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap'
  },
  subjBadge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6
  },
  subjBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0284c7'
  },
  interYearBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6
  },
  interYearBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400e'
  },
  typeBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569'
  },
  bothBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#a7f3d0'
  },
  bothBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#047857'
  },
  formatBadge: {
    backgroundColor: '#f8fafc',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  formatBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748b'
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 20
  },
  chapterText: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 3,
    fontWeight: '500'
  },
  descText: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 4,
    lineHeight: 16
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  dlCount: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500'
  },
  actionBtnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4
  },
  openBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0284c7'
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284c7',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4
  },
  downloadBtnDisabled: {
    opacity: 0.6
  },
  downloadBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#ffffff'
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
    fontSize: 13,
    color: '#ef4444',
    textAlign: 'center',
    fontWeight: '600'
  },
  retryBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8
  },
  retryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 6
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 8
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center'
  }
});
