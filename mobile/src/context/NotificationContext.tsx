import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions
} from 'react-native';
import { CheckCircle2, AlertTriangle, XCircle, Info, Sparkles, ArrowRight } from 'lucide-react-native';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

interface NotificationOptions {
  title: string;
  message: string;
  type?: NotificationType;
  badgeText?: string;
  actionText?: string;
  onAction?: () => void;
  secondaryText?: string;
  onSecondary?: () => void;
}

interface NotificationContextValue {
  showNotification: (options: NotificationOptions) => void;
  showSuccess: (title: string, message: string, badgeText?: string, onAction?: () => void) => void;
  showError: (title: string, message: string, onRetry?: () => void) => void;
  showWarning: (title: string, message: string, onAction?: () => void) => void;
  showInfo: (title: string, message: string) => void;
  hideNotification: () => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalState, setModalState] = useState<{
    visible: boolean;
    options: NotificationOptions | null;
  }>({
    visible: false,
    options: null
  });

  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  const showNotification = useCallback((options: NotificationOptions) => {
    setModalState({ visible: true, options });
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 80,
        useNativeDriver: true
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true
      })
    ]).start();
  }, [scaleAnim, opacityAnim]);

  const hideNotification = useCallback(() => {
    Animated.timing(opacityAnim, {
      toValue: 0,
      duration: 140,
      useNativeDriver: true
    }).start(() => {
      setModalState({ visible: false, options: null });
      scaleAnim.setValue(0.85);
    });
  }, [opacityAnim, scaleAnim]);

  const showSuccess = useCallback((title: string, message: string, badgeText?: string, onAction?: () => void) => {
    showNotification({
      type: 'success',
      title,
      message,
      badgeText,
      actionText: 'Continue',
      onAction
    });
  }, [showNotification]);

  const showError = useCallback((title: string, message: string, onRetry?: () => void) => {
    showNotification({
      type: 'error',
      title,
      message,
      actionText: onRetry ? 'Try Again' : 'Close',
      onAction: onRetry,
      secondaryText: onRetry ? 'Cancel' : undefined
    });
  }, [showNotification]);

  const showWarning = useCallback((title: string, message: string, onAction?: () => void) => {
    showNotification({
      type: 'warning',
      title,
      message,
      actionText: 'Understood',
      onAction
    });
  }, [showNotification]);

  const showInfo = useCallback((title: string, message: string) => {
    showNotification({
      type: 'info',
      title,
      message,
      actionText: 'Got It'
    });
  }, [showNotification]);

  const opt = modalState.options;
  const notifType = opt?.type || 'info';

  const typeConfig = {
    success: {
      bgColor: '#ecfdf5',
      borderColor: '#a7f3d0',
      iconBoxBg: '#d1fae5',
      primaryBtnBg: '#059669',
      icon: <CheckCircle2 size={32} color="#059669" />
    },
    error: {
      bgColor: '#fff1f2',
      borderColor: '#fecdd3',
      iconBoxBg: '#fee2e2',
      primaryBtnBg: '#dc2626',
      icon: <XCircle size={32} color="#dc2626" />
    },
    warning: {
      bgColor: '#fffbeb',
      borderColor: '#fde68a',
      iconBoxBg: '#fef3c7',
      primaryBtnBg: '#d97706',
      icon: <AlertTriangle size={32} color="#d97706" />
    },
    info: {
      bgColor: '#f0f9ff',
      borderColor: '#bae6fd',
      iconBoxBg: '#e0f2fe',
      primaryBtnBg: '#0284c7',
      icon: <Info size={32} color="#0284c7" />
    }
  }[notifType];

  return (
    <NotificationContext.Provider
      value={{
        showNotification,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        hideNotification
      }}
    >
      {children}

      <Modal
        visible={modalState.visible}
        transparent
        animationType="none"
        onRequestClose={hideNotification}
      >
        <View style={styles.backdrop}>
          <Animated.View
            style={[
              styles.card,
              {
                opacity: opacityAnim,
                transform: [{ scale: scaleAnim }],
                backgroundColor: '#ffffff'
              }
            ]}
          >
            {/* Top Icon Circle */}
            <View style={[styles.iconWrapper, { backgroundColor: typeConfig.iconBoxBg }]}>
              {typeConfig.icon}
            </View>

            {/* Title & Message */}
            <Text style={styles.title}>{opt?.title || 'Notification'}</Text>
            <Text style={styles.message}>{opt?.message || ''}</Text>

            {/* Optional Highlight Badge */}
            {opt?.badgeText ? (
              <View style={[styles.badge, { backgroundColor: typeConfig.bgColor, borderColor: typeConfig.borderColor }]}>
                <Sparkles size={13} color={typeConfig.primaryBtnBg} style={{ marginRight: 5 }} />
                <Text style={[styles.badgeText, { color: typeConfig.primaryBtnBg }]}>
                  {opt.badgeText}
                </Text>
              </View>
            ) : null}

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              {opt?.secondaryText ? (
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={hideNotification}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryBtnText}>{opt.secondaryText}</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: typeConfig.primaryBtnBg }]}
                onPress={() => {
                  hideNotification();
                  if (opt?.onAction) opt.onAction();
                }}
                activeOpacity={0.88}
              >
                <Text style={styles.primaryBtnText}>
                  {opt?.actionText || 'OK'}
                </Text>
                <ArrowRight size={15} color="#ffffff" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#f1f5f9'
  },
  iconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.3
  },
  message: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 14
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800'
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569'
  },
  primaryBtn: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff'
  }
});
