import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert
} from 'react-native';
import { ArrowLeft, Bell, CheckCheck, Circle, Clock } from 'lucide-react-native';
import { API } from '../../services/api';
import { AppNotification } from '../../types';

interface Props {
  onBack: () => void;
  onNotificationsChanged?: () => void;
}

export const NotificationsScreen: React.FC<Props> = ({ onBack, onNotificationsChanged }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const res = await API.getNotifications();
      if (res.success) {
        setNotifications(res.notifications || []);
        setUnreadCount(Number(res.unread_count || 0));
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkSingle = async (item: AppNotification) => {
    if (item.is_read) return;
    try {
      await API.markNotificationRead(item.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: 1 } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      onNotificationsChanged?.();
    } catch {
      // Ignore silent read error
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      const res = await API.markAllNotificationsRead();
      if (res.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
        setUnreadCount(0);
        onNotificationsChanged?.();
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to mark all as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const formatTime = (iso?: string) => {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Text style={styles.headerSub}>
            {unreadCount > 0 ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.markAllBtn, (unreadCount === 0 || markingAll) && styles.markAllDisabled]}
          onPress={handleMarkAllRead}
          disabled={unreadCount === 0 || markingAll}
        >
          <CheckCheck size={15} color={unreadCount === 0 ? '#94a3b8' : '#0284c7'} />
          <Text style={[styles.markAllText, unreadCount === 0 && styles.markAllTextDisabled]}>
            {markingAll ? 'Updating...' : 'Mark All Read'}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadNotifications(true);
              }}
              colors={['#0284c7']}
            />
          }
          renderItem={({ item }) => {
            const isUnread = !item.is_read && !item.read_at;
            return (
              <TouchableOpacity
                style={[styles.card, isUnread && styles.cardUnread]}
                activeOpacity={0.8}
                onPress={() => handleMarkSingle(item)}
              >
                <View style={styles.cardTop}>
                  <View style={styles.titleRow}>
                    {isUnread ? (
                      <Circle size={9} color="#0284c7" fill="#0284c7" />
                    ) : (
                      <Bell size={14} color="#94a3b8" />
                    )}
                    <Text style={[styles.cardTitle, isUnread && styles.cardTitleUnread]}>
                      {item.title}
                    </Text>
                  </View>
                  {item.type ? (
                    <View style={styles.typePill}>
                      <Text style={styles.typeText}>{String(item.type).replace(/_/g, ' ')}</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.cardBody}>{item.message || item.body || ''}</Text>

                <View style={styles.cardFooter}>
                  <Clock size={12} color="#94a3b8" />
                  <Text style={styles.timeText}>{formatTime(item.created_at)}</Text>
                  {isUnread && <Text style={styles.tapReadText}>Tap to mark read</Text>}
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Bell size={44} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No Notifications Yet</Text>
              <Text style={styles.emptySub}>
                Exam schedules, demo booking decisions, and official announcements will appear here.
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
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10
  },
  markAllDisabled: { backgroundColor: '#f1f5f9' },
  markAllText: { fontSize: 12, fontWeight: '700', color: '#0284c7' },
  markAllTextDisabled: { color: '#94a3b8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 70 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  cardUnread: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd'
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6
  },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#334155', flex: 1 },
  cardTitleUnread: { color: '#0f172a', fontWeight: '800' },
  typePill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  typeText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  cardBody: { fontSize: 13, color: '#475569', lineHeight: 19, marginBottom: 10 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { fontSize: 11, color: '#94a3b8', flex: 1 },
  tapReadText: { fontSize: 11, fontWeight: '700', color: '#0284c7' },
  emptyWrap: { alignItems: 'center', justifyContent: 'center', paddingTop: 72, paddingHorizontal: 28, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 }
});
