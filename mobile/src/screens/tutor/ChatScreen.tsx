import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert
} from 'react-native';
import { ArrowLeft, Send, MessageSquare } from 'lucide-react-native';
import { API } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface Props {
  conversationId: number | string;
  peerName: string;
  onBack: () => void;
}

export const ChatScreen: React.FC<Props> = ({ conversationId, peerName, onBack }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const fetchChat = useCallback(async () => {
    try {
      const res = await API.getMessages(conversationId);
      if (res.success) {
        setMessages(res.messages || []);
      }
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    fetchChat();
    const t = setInterval(fetchChat, 5000);
    return () => clearInterval(t);
  }, [fetchChat]);

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || sending) return;

    setSending(true);
    try {
      const res = await API.sendMessage(conversationId, trimmed);
      if (res.success && res.message) {
        setMessages((prev) => [...prev, res.message]);
        setInputText('');
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (err: any) {
      Alert.alert('Message Not Sent', err?.message || 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <ArrowLeft size={21} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.peerName} numberOfLines={1}>{peerName}</Text>
          <Text style={styles.subText}>CetBuddy Direct Messaging</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0284c7" />
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={styles.chatArea}
          contentContainerStyle={{ padding: 16, paddingBottom: 24, flexGrow: 1 }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyWrap}>
              <MessageSquare size={40} color="#cbd5e1" />
              <Text style={styles.emptyText}>No messages yet. Say hello to start coordinating your classes.</Text>
            </View>
          ) : (
            messages.map((m, idx) => {
              const isMe = String(m.sender_id) === String(user?.id);
              return (
                <View key={String(m.id || idx)} style={[styles.bubbleWrap, isMe ? styles.meWrap : styles.peerWrap]}>
                  <View style={[styles.bubble, isMe ? styles.meBubble : styles.peerBubble]}>
                    <Text style={[styles.msgText, isMe && styles.meText]}>{m.message_text}</Text>
                    <Text style={[styles.timeText, isMe && styles.meTimeText]}>
                      {m.created_at
                        ? new Date(m.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                        : ''}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Type your message..."
          placeholderTextColor="#94a3b8"
          value={inputText}
          onChangeText={setInputText}
        />
        <TouchableOpacity style={[styles.sendBtn, sending && { opacity: 0.6 }]} onPress={handleSend} disabled={sending}>
          {sending ? <ActivityIndicator size="small" color="#ffffff" /> : <Send size={17} color="#ffffff" />}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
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
  peerName: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  subText: { fontSize: 11, color: '#64748b' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chatArea: { flex: 1 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  emptyText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  bubbleWrap: { marginBottom: 10, flexDirection: 'row' },
  meWrap: { justifyContent: 'flex-end' },
  peerWrap: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '80%',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  meBubble: { backgroundColor: '#0284c7', borderBottomRightRadius: 4 },
  peerBubble: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', borderBottomLeftRadius: 4 },
  msgText: { fontSize: 14, color: '#0f172a', lineHeight: 20 },
  meText: { color: '#ffffff' },
  timeText: { fontSize: 10, color: '#94a3b8', marginTop: 4, textAlign: 'right' },
  meTimeText: { color: '#e0f2fe' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 8
  },
  input: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderRadius: 22,
    paddingHorizontal: 16,
    height: 44,
    fontSize: 14,
    color: '#0f172a'
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center'
  }
});
