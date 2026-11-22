import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Alert,
  Platform
} from 'react-native';
import { ArrowLeft, Bell, ExternalLink, Calendar, AlertCircle } from 'lucide-react-native';
import { API } from '../../services/api';
import { GovtUpdate } from '../../types';
import { resolveFullUrl } from '../../components/PdfViewerModal';

interface Props {
  onBack: () => void;
}

export const GovtUpdatesScreen: React.FC<Props> = ({ onBack }) => {
  const [updates, setUpdates] = useState<GovtUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUpdates = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const res = await API.getGovtUpdates();
      if (res.success) {
        setUpdates(res.updates || []);
      } else {
        setError(res.message || 'Failed loading government updates.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadUpdates(false);
  }, [loadUpdates]);

  const openOfficialLink = async (rawUrl?: string | null) => {
    const resolved = resolveFullUrl(rawUrl);
    if (!resolved) {
      Alert.alert('No External Link', 'Official URL is not attached to this circular.');
      return;
    }
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(resolved, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(resolved);
      }
    } catch (e: any) {
      Alert.alert('Cannot Open Link', e?.message || 'Unable to open official portal link.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Government Updates</Text>
          <Text style={styles.headerSub}>AP & Telangana EAPCET official circulars</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Fetching official updates...</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <AlertCircle size={40} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadUpdates(false)}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={updates}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadUpdates(true);
              }}
              colors={['#0284c7']}
            />
          }
          renderItem={({ item }) => {
            const catLabel = String(item.category || item.state_exam || 'EAPCET_UPDATE').replace(/_/g, ' ');
            const dateLabel = item.date || (item.published_on ? String(item.published_on).slice(0, 10) : '');
            const summaryText = item.summary || item.description || '';
            const linkUrl = item.official_url || item.source_url;

            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeText}>{catLabel}</Text>
                  </View>
                  {dateLabel ? (
                    <View style={styles.dateRow}>
                      <Calendar size={12} color="#64748b" />
                      <Text style={styles.dateText}>{dateLabel}</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.cardTitle}>{item.title}</Text>
                {summaryText ? <Text style={styles.summaryText}>{summaryText}</Text> : null}

                {linkUrl ? (
                  <TouchableOpacity style={styles.linkBtn} onPress={() => openOfficialLink(linkUrl)}>
                    <ExternalLink size={14} color="#0284c7" />
                    <Text style={styles.linkBtnText}>View Official Circular</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Bell size={44} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No Official Updates Yet</Text>
              <Text style={styles.emptySub}>
                New AP EAPCET & TG EAPCET government circulars published by Admin will appear here.
              </Text>
            </View>
          }
        />
      )}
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  loadingText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  errorText: { fontSize: 14, color: '#ef4444', textAlign: 'center', fontWeight: '600' },
  retryBtn: { backgroundColor: '#0284c7', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { color: '#ffffff', fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 70 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  catBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 6 },
  catBadgeText: { fontSize: 11, fontWeight: '800', color: '#b45309' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dateText: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 6 },
  summaryText: { fontSize: 13, color: '#475569', lineHeight: 19, marginBottom: 12 },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10
  },
  linkBtnText: { fontSize: 12, fontWeight: '700', color: '#0284c7' },
  emptyWrap: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 28, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 }
});
