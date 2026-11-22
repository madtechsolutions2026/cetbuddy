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
  Linking
} from 'react-native';
import {
  ArrowLeft,
  Search,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Sparkles,
  HelpCircle,
  BookOpen,
  CheckCircle,
  Lightbulb,
  X,
  Mail,
  MessageSquare
} from 'lucide-react-native';
import { API } from '../../services/api';

const FAQ_CATEGORIES = [
  'All FAQs',
  'Getting Started & Account',
  'Tests & Practice',
  'Study Materials & Formulas',
  'Tutors & Demos',
  'Institute Exams',
  'Subscriptions & Payments',
  'Help & Support'
];

interface QAItem {
  id: number;
  category: string;
  question: string;
  answer: string;
  display_order: number;
  is_bookmarked?: boolean;
}

interface Props {
  onBack: () => void;
}

export const QAScreen: React.FC<Props> = ({ onBack }) => {
  const [items, setItems] = useState<QAItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All FAQs');
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set([1, 2]));

  const fetchQA = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.getQAEntries({
        category: selectedCategory === 'All FAQs' ? undefined : selectedCategory,
        search: search.trim() || undefined,
        bookmarked_only: showBookmarksOnly
      });
      if (res.success && Array.isArray(res.entries)) {
        setItems(res.entries);
      }
    } catch (err) {
      console.error('Fetch QA error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCategory, search, showBookmarksOnly]);

  useEffect(() => {
    fetchQA();
  }, [fetchQA]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchQA();
  };

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleBookmark = async (id: number) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, is_bookmarked: !it.is_bookmarked } : it))
    );
    try {
      await API.toggleQABookmark(id);
    } catch (err) {
      console.error('Failed toggling bookmark:', err);
      setItems((prev) =>
        prev.map((it) => (it.id === id ? { ...it, is_bookmarked: !it.is_bookmarked } : it))
      );
    }
  };

  const getCategoryTheme = (cat: string) => {
    if (cat.includes('Started') || cat.includes('Account')) {
      return { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8', badgeBg: '#dbeafe' };
    }
    if (cat.includes('Tests')) {
      return { bg: '#faf5ff', border: '#e9d5ff', text: '#7e22ce', badgeBg: '#f3e8ff' };
    }
    if (cat.includes('Materials') || cat.includes('Formulas')) {
      return { bg: '#ecfdf5', border: '#a7f3d0', text: '#047857', badgeBg: '#d1fae5' };
    }
    if (cat.includes('Tutors')) {
      return { bg: '#fdf4ff', border: '#f5d0fe', text: '#a21caf', badgeBg: '#fae8ff' };
    }
    if (cat.includes('Institute')) {
      return { bg: '#fff7ed', border: '#fed7aa', text: '#c2410c', badgeBg: '#ffedd5' };
    }
    if (cat.includes('Subscription') || cat.includes('Payment')) {
      return { bg: '#fefce8', border: '#fef08a', text: '#a16207', badgeBg: '#fef9c3' };
    }
    return { bg: '#f8fafc', border: '#e2e8f0', text: '#475569', badgeBg: '#f1f5f9' };
  };

  const handleContactSupport = () => {
    Linking.openURL('mailto:support@cetbuddy.com?subject=CetBuddy%20Student%20Support');
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.8}>
          <ArrowLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Q&A – App Help Centre</Text>
          <Text style={styles.headerSubtitle}>Guides on using CetBuddy, tests, tutors &amp; subscriptions</Text>
        </View>
        <TouchableOpacity
          onPress={() => setShowBookmarksOnly((prev) => !prev)}
          style={[styles.bookmarkHeaderBtn, showBookmarksOnly && styles.bookmarkHeaderBtnActive]}
          activeOpacity={0.8}
        >
          <Bookmark
            size={18}
            color={showBookmarksOnly ? '#ffffff' : '#64748b'}
            fill={showBookmarksOnly ? '#ffffff' : 'transparent'}
          />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Search size={18} color="#94a3b8" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search how to subscribe, attempt tests, book tutors..."
            placeholderTextColor="#94a3b8"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.clearSearchBtn}>
              <X size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Horizontal Category Scroller */}
      <View style={styles.categoryScrollerWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroller}
        >
          {FAQ_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[styles.catChip, active && styles.catChipActive]}
                activeOpacity={0.85}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content List */}
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Results Counter Banner */}
        <View style={styles.counterRow}>
          <View style={styles.counterBadge}>
            <Sparkles size={12} color="#4f46e5" style={{ marginRight: 4 }} />
            <Text style={styles.counterText}>
              {loading ? 'Finding guides...' : `${items.length} Help Guides & FAQs Available`}
            </Text>
          </View>
        </View>

        {loading && items.length === 0 ? (
          <View style={styles.centerWrap}>
            <ActivityIndicator size="large" color="#4f46e5" />
            <Text style={styles.loadingLabel}>Loading CetBuddy help centre...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyWrap}>
            <HelpCircle size={44} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No FAQs Found</Text>
            <Text style={styles.emptySubtitle}>
              Try searching with different keywords or switch categories.
            </Text>
            {(search || selectedCategory !== 'All FAQs' || showBookmarksOnly) && (
              <TouchableOpacity
                onPress={() => {
                  setSearch('');
                  setSelectedCategory('All FAQs');
                  setShowBookmarksOnly(false);
                }}
                style={styles.resetFiltersBtn}
              >
                <Text style={styles.resetFiltersBtnText}>Reset Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          items.map((item, index) => {
            const isExpanded = expandedIds.has(item.id);
            const theme = getCategoryTheme(item.category);

            return (
              <View
                key={item.id}
                style={[styles.qaCard, { borderColor: isExpanded ? theme.border : '#e2e8f0' }]}
              >
                {/* Accordion Header */}
                <TouchableOpacity
                  style={[styles.qaHeaderRow, isExpanded && { backgroundColor: theme.bg }]}
                  onPress={() => toggleExpand(item.id)}
                  activeOpacity={0.88}
                >
                  <View style={styles.qNumberCircle}>
                    <Text style={styles.qNumberText}>{index + 1}</Text>
                  </View>

                  <View style={styles.qMainTextContainer}>
                    <View style={styles.tagRow}>
                      <View style={[styles.categoryTag, { backgroundColor: theme.badgeBg }]}>
                        <Text style={[styles.categoryTagText, { color: theme.text }]}>
                          {item.category}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.questionTitle}>{item.question}</Text>
                  </View>

                  <View style={styles.headerRightActions}>
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        handleToggleBookmark(item.id);
                      }}
                      style={styles.bookmarkBtn}
                      activeOpacity={0.8}
                    >
                      <Bookmark
                        size={16}
                        color={item.is_bookmarked ? '#4f46e5' : '#94a3b8'}
                        fill={item.is_bookmarked ? '#4f46e5' : 'transparent'}
                      />
                    </TouchableOpacity>
                    <View style={styles.expandChevron}>
                      {isExpanded ? (
                        <ChevronUp size={20} color="#6366f1" />
                      ) : (
                        <ChevronDown size={20} color="#94a3b8" />
                      )}
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Accordion Body */}
                {isExpanded && (
                  <View style={styles.qaBody}>
                    <View style={styles.answerBox}>
                      <View style={styles.answerHeaderRow}>
                        <Lightbulb size={16} color="#4f46e5" style={{ marginRight: 6 }} />
                        <Text style={styles.answerHeaderTitle}>CetBuddy Guide</Text>
                      </View>
                      <Text style={styles.answerBodyText}>{item.answer}</Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })
        )}

        {/* Contact Support Footer Card */}
        <View style={styles.supportCard}>
          <View style={styles.supportTop}>
            <View style={styles.supportIconWrap}>
              <Mail size={22} color="#4f46e5" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.supportTitle}>Still need assistance?</Text>
              <Text style={styles.supportSubtitle}>
                Our student support team is here to help with your account, exams, or payments.
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.supportBtn} onPress={handleContactSupport} activeOpacity={0.88}>
            <MessageSquare size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.supportBtnText}>Contact Support Team</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  headerTitleContainer: {
    flex: 1
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a'
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1
  },
  bookmarkHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  bookmarkHeaderBtnActive: {
    backgroundColor: '#4f46e5'
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 44
  },
  searchIcon: {
    marginRight: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '500'
  },
  clearSearchBtn: {
    padding: 4
  },
  categoryScrollerWrap: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc'
  },
  categoryScroller: {
    paddingHorizontal: 16,
    gap: 8
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  catChipActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5'
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569'
  },
  catChipTextActive: {
    color: '#ffffff'
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 90
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  counterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eef2ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  counterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338ca'
  },
  qaCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    backgroundColor: '#ffffff',
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1
  },
  qaHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14
  },
  qNumberCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  qNumberText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#475569'
  },
  qMainTextContainer: {
    flex: 1,
    paddingRight: 6
  },
  tagRow: {
    flexDirection: 'row',
    marginBottom: 4
  },
  categoryTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  categoryTagText: {
    fontSize: 10,
    fontWeight: '800'
  },
  questionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 20
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  bookmarkBtn: {
    padding: 6
  },
  expandChevron: {
    padding: 2
  },
  qaBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    backgroundColor: '#ffffff'
  },
  answerBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  answerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6
  },
  answerHeaderTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4338ca'
  },
  answerBodyText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
    fontWeight: '500'
  },
  centerWrap: {
    alignItems: 'center',
    paddingVertical: 50
  },
  loadingLabel: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600'
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a'
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    maxWidth: 240
  },
  resetFiltersBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#4f46e5'
  },
  resetFiltersBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  },
  supportCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#e0e7ff',
    marginTop: 10,
    gap: 12
  },
  supportTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  supportIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center'
  },
  supportTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a'
  },
  supportSubtitle: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 16,
    marginTop: 2
  },
  supportBtn: {
    backgroundColor: '#4f46e5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12
  },
  supportBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff'
  }
});
