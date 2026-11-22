import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  Platform,
  Alert,
  Linking
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  ArrowLeft,
  X,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileText,
  AlertCircle,
  RefreshCw
} from 'lucide-react-native';
import { getServerOrigin } from '../../services/api';

interface Props {
  visible: boolean;
  title: string;
  subtitle?: string;
  pdfUrl: string | null;
  downloadUrl?: string | null;
  onClose: () => void;
  onDownloadComplete?: () => void;
}

export function resolveFullUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const origin = getServerOrigin();

  // If host is localhost or 127.0.0.1, replace with real server origin for devices/emulators
  if (trimmed.startsWith('http://localhost:5000') || trimmed.startsWith('http://127.0.0.1:5000')) {
    return trimmed.replace(/^http:\/\/(localhost|127\.0\.0\.1):5000/, origin);
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `${origin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export const PdfViewerModal: React.FC<Props> = ({
  visible,
  title,
  subtitle,
  pdfUrl,
  downloadUrl,
  onClose,
  onDownloadComplete
}) => {
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const webViewRef = useRef<WebView>(null);

  const resolvedPdfUrl = resolveFullUrl(pdfUrl);
  const resolvedDownloadUrl = resolveFullUrl(downloadUrl) || resolvedPdfUrl;

  useEffect(() => {
    if (visible) {
      setLoading(Boolean(resolvedPdfUrl));
      setError(resolvedPdfUrl ? null : 'PDF document URL is unavailable.');
      setReloadKey((k) => k + 1);
      setCurrentPage(1);
      setTotalPages(1);
    }
  }, [visible, resolvedPdfUrl]);

  const handleOpenExternal = async () => {
    const target = resolvedPdfUrl || resolvedDownloadUrl;
    if (!target) {
      Alert.alert('Unavailable', 'No PDF link is available.');
      return;
    }
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(target, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(target);
      }
    } catch (e: any) {
      Alert.alert('Open Failed', e?.message || 'Could not open PDF externally.');
    }
  };

  const handleDownload = async () => {
    const target = resolvedDownloadUrl || resolvedPdfUrl;
    if (!target) {
      Alert.alert('Unavailable', 'No downloadable PDF file is available.');
      return;
    }

    if (Platform.OS === 'web') {
      try {
        if (typeof document !== 'undefined') {
          const link = document.createElement('a');
          link.href = target;
          link.target = '_blank';
          link.download = `${title.replace(/[^a-z0-9]/gi, '_')}.pdf`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else {
          await Linking.openURL(target);
        }
        onDownloadComplete?.();
        Alert.alert('Download Started', 'The PDF download has started.');
      } catch {
        Alert.alert('Download Error', 'Failed to start download.');
      }
      return;
    }

    setDownloading(true);
    try {
      const safeName = `${title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50) || 'document'}_${Date.now()}.pdf`;
      const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
      if (!baseDir) {
        await Linking.openURL(target);
        onDownloadComplete?.();
        return;
      }
      const localUri = `${baseDir}${safeName}`;
      const result = await FileSystem.downloadAsync(target, localUri);
      if (result.status >= 200 && result.status < 300) {
        onDownloadComplete?.();
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(result.uri, {
            mimeType: 'application/pdf',
            dialogTitle: `Download: ${title}`,
            UTI: 'com.adobe.pdf'
          });
        } else {
          Alert.alert('Download Complete', `PDF saved to your device: ${safeName}`);
        }
      } else {
        throw new Error(`Server returned status ${result.status}`);
      }
    } catch (e: any) {
      Alert.alert(
        'Download Failed',
        e?.message || 'Unable to save PDF directly. Open in browser instead?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open in Browser', onPress: handleOpenExternal }
        ]
      );
    } finally {
      setDownloading(false);
    }
  };

  const sendWebviewAction = (action: string, extra: any = {}) => {
    const payload = JSON.stringify({ action, ...extra });
    webViewRef.current?.injectJavaScript(`window.postMessage(${JSON.stringify(payload)}, '*'); true;`);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      sendWebviewAction('GOTO_PAGE', { page: nextPage });
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      const prevPage = currentPage - 1;
      setCurrentPage(prevPage);
      sendWebviewAction('GOTO_PAGE', { page: prevPage });
    }
  };

  const handleZoomIn = () => sendWebviewAction('ZOOM_IN');
  const handleZoomOut = () => sendWebviewAction('ZOOM_OUT');

  // PDF.js Canvas Renderer HTML for Android & iOS (prevents native download manager)
  const pdfJsHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes">
      <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
      <style>
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; background-color: #0f172a; width: 100%; min-height: 100%; overflow-x: hidden; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
        #canvas-wrap { display: flex; flex-direction: column; align-items: center; padding: 12px 8px 80px 8px; width: 100%; }
        .page-container { position: relative; margin-bottom: 16px; background-color: #ffffff; border-radius: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.5); overflow: hidden; }
        canvas { display: block; max-width: 100%; height: auto !important; }
        .loading { color: #f8fafc; text-align: center; padding: 50px 20px; font-size: 14px; }
        .spinner { width: 36px; height: 36px; border: 3px solid rgba(255,255,255,0.2); border-top-color: #0284c7; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto 14px; }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      </style>
    </head>
    <body>
      <div id="loading" class="loading">
        <div class="spinner"></div>
        Rendering document pages...
      </div>
      <div id="canvas-wrap"></div>
      <script>
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const pdfUrl = '${resolvedPdfUrl || ''}';
        let pdfDocument = null;
        let currentScale = 1.25;

        function notifyApp(type, data) {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type, ...data }));
          }
        }

        if (!pdfUrl) {
          document.getElementById('loading').innerHTML = '<div style="color:#ef4444;">No PDF address provided</div>';
        } else {
          pdfjsLib.getDocument({ url: pdfUrl, withCredentials: false }).promise.then(function(pdf) {
            pdfDocument = pdf;
            document.getElementById('loading').style.display = 'none';
            notifyApp('LOADED', { totalPages: pdf.numPages });
            renderAllPages(pdf);
          }).catch(function(err) {
            document.getElementById('loading').innerHTML = '<div style="color:#ef4444; padding:20px;">' + (err.message || 'Unable to render PDF inline.') + '</div>';
            notifyApp('ERROR', { message: err.message });
          });
        }

        function renderAllPages(pdf) {
          const wrap = document.getElementById('canvas-wrap');
          wrap.innerHTML = '';
          for (let i = 1; i <= pdf.numPages; i++) {
            const pageDiv = document.createElement('div');
            pageDiv.className = 'page-container';
            pageDiv.id = 'page-' + i;
            const canvas = document.createElement('canvas');
            pageDiv.appendChild(canvas);
            wrap.appendChild(pageDiv);
            renderPage(pdf, i, canvas);
          }
        }

        function renderPage(pdf, num, canvas) {
          pdf.getPage(num).then(function(page) {
            const viewport = page.getViewport({ scale: currentScale });
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            const ctx = canvas.getContext('2d');
            page.render({ canvasContext: ctx, viewport: viewport });
          });
        }

        window.addEventListener('message', function(ev) {
          try {
            const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
            if (data.action === 'ZOOM_IN') {
              currentScale = Math.min(3.0, currentScale + 0.3);
              if (pdfDocument) renderAllPages(pdfDocument);
            }
            if (data.action === 'ZOOM_OUT') {
              currentScale = Math.max(0.7, currentScale - 0.3);
              if (pdfDocument) renderAllPages(pdfDocument);
            }
            if (data.action === 'GOTO_PAGE' && data.page) {
              const el = document.getElementById('page-' + data.page);
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }
          } catch(e) {}
        });
      </script>
    </body>
    </html>
  `;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Top Header with Back Button and Independent Download Button */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={onClose} accessibilityLabel="Back to list">
            <ArrowLeft size={22} color="#0f172a" />
          </TouchableOpacity>

          <View style={styles.headerMeta}>
            <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
            {subtitle ? (
              <Text style={styles.headerSub} numberOfLines={1}>{subtitle}</Text>
            ) : null}
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.downloadHeaderBtn, downloading && styles.downloadHeaderBtnDisabled]}
              onPress={handleDownload}
              disabled={downloading || !resolvedDownloadUrl}
              activeOpacity={0.8}
            >
              {downloading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Download size={15} color="#ffffff" />
                  <Text style={styles.downloadHeaderText}>Download</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconBtn}
              onPress={handleOpenExternal}
              disabled={!resolvedPdfUrl}
              accessibilityLabel="Open externally"
            >
              <ExternalLink size={17} color="#0284c7" />
            </TouchableOpacity>
          </View>
        </View>

        {/* In-App Viewer Body */}
        <View style={styles.viewerWrap}>
          {error || !resolvedPdfUrl ? (
            <View style={styles.centerState}>
              <AlertCircle size={44} color="#ef4444" />
              <Text style={styles.errorTitle}>Unable to View Document</Text>
              <Text style={styles.errorText}>{error || 'PDF address is missing or invalid.'}</Text>
              {resolvedPdfUrl ? (
                <View style={styles.retryRow}>
                  <TouchableOpacity
                    style={styles.retryBtn}
                    onPress={() => {
                      setError(null);
                      setLoading(true);
                      setReloadKey((k) => k + 1);
                    }}
                  >
                    <RefreshCw size={15} color="#ffffff" />
                    <Text style={styles.retryBtnText}>Retry Preview</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.extBtn} onPress={handleOpenExternal}>
                    <ExternalLink size={15} color="#0284c7" />
                    <Text style={styles.extBtnText}>Open in Browser</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : Platform.OS === 'web' ? (
            <View style={styles.webFrameWrap}>
              {/* @ts-ignore - iframe is valid in react-native-web */}
              <iframe
                key={reloadKey}
                src={resolvedPdfUrl}
                title={title}
                style={{ width: '100%', height: '100%', border: 'none', backgroundColor: '#0f172a' }}
                onLoad={() => setLoading(false)}
              />
              {loading && (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator size="large" color="#0284c7" />
                  <Text style={styles.loadingText}>Opening in-app PDF document...</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={{ flex: 1, backgroundColor: '#0f172a' }}>
              <WebView
                ref={webViewRef}
                key={reloadKey}
                originWhitelist={['*']}
                source={{ html: pdfJsHtml }}
                style={{ flex: 1, backgroundColor: '#0f172a' }}
                javaScriptEnabled
                domStorageEnabled
                allowFileAccess
                startInLoadingState
                onLoadEnd={() => setLoading(false)}
                onMessage={(event) => {
                  try {
                    const data = JSON.parse(event.nativeEvent.data);
                    if (data.type === 'LOADED') {
                      setTotalPages(data.totalPages || 1);
                      setLoading(false);
                    }
                    if (data.type === 'ERROR') {
                      setLoading(false);
                    }
                  } catch (e) {}
                }}
              />
            </View>
          )}
        </View>

        {/* Page Navigation & Zoom Controls Bar */}
        <View style={styles.controlsBar}>
          <View style={styles.pageGroup}>
            <TouchableOpacity
              style={[styles.pageBtn, currentPage <= 1 && styles.pageBtnDisabled]}
              onPress={handlePrevPage}
              disabled={currentPage <= 1}
            >
              <ChevronLeft size={18} color={currentPage <= 1 ? '#94a3b8' : '#0f172a'} />
            </TouchableOpacity>

            <View style={styles.pagePill}>
              <Text style={styles.pagePillText}>
                Page {currentPage} of {totalPages}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.pageBtn, currentPage >= totalPages && styles.pageBtnDisabled]}
              onPress={handleNextPage}
              disabled={currentPage >= totalPages}
            >
              <ChevronRight size={18} color={currentPage >= totalPages ? '#94a3b8' : '#0f172a'} />
            </TouchableOpacity>
          </View>

          <View style={styles.zoomGroup}>
            <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomOut} accessibilityLabel="Zoom Out">
              <ZoomOut size={16} color="#0f172a" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomIn} accessibilityLabel="Zoom In">
              <ZoomIn size={16} color="#0f172a" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8
  },
  backBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9'
  },
  headerMeta: {
    flex: 1
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a'
  },
  headerSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  downloadHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8
  },
  downloadHeaderBtnDisabled: {
    opacity: 0.6
  },
  downloadHeaderText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  },
  iconBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#f0f9ff'
  },
  viewerWrap: {
    flex: 1,
    backgroundColor: '#0f172a'
  },
  webFrameWrap: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#0f172a'
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  loadingText: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600'
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff'
  },
  errorText: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    maxWidth: 280
  },
  retryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0284c7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  },
  extBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  extBtnText: {
    color: '#0284c7',
    fontSize: 12,
    fontWeight: '700'
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0'
  },
  pageGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  pageBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9'
  },
  pageBtnDisabled: {
    opacity: 0.4
  },
  pagePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  pagePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155'
  },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  zoomBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9'
  }
});
