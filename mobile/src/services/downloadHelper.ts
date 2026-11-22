import { Platform, Alert, Linking } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { resolveFullUrl } from '../components/PdfViewerModal';

export interface DownloadOptions {
  url?: string | null;
  title: string;
  fileType?: string;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export async function downloadDocumentFile(
  optsOrUrl: DownloadOptions | string,
  titleParam?: string,
  fileTypeParam?: string
): Promise<boolean> {
  let opts: DownloadOptions;
  if (typeof optsOrUrl === 'string') {
    opts = { url: optsOrUrl, title: titleParam || 'document', fileType: fileTypeParam || 'pdf' };
  } else {
    opts = optsOrUrl;
  }
  const {
    url,
    title,
    fileType = 'pdf',
    onSuccess,
    onError
  } = opts;
  const resolvedUrl = resolveFullUrl(url);
  if (!resolvedUrl) {
    Alert.alert('File Unavailable', 'No document file URL is attached to this item.');
    return false;
  }

  const cleanExt = (fileType || 'pdf').toLowerCase().replace(/^\./, '');
  const cleanTitle = title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'document';
  const fileName = `${cleanTitle}.${cleanExt}`;

  // Web environment
  if (Platform.OS === 'web') {
    try {
      if (typeof document !== 'undefined') {
        const link = document.createElement('a');
        link.href = resolvedUrl;
        link.target = '_blank';
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        await Linking.openURL(resolvedUrl);
      }
      onSuccess?.();
      Alert.alert('Download Started', `Downloading "${fileName}" to your device.`);
      return true;
    } catch (err: any) {
      onError?.(err);
      Alert.alert('Download Failed', err?.message || 'Could not download file.');
      return false;
    }
  }

  // Native Android / iOS
  try {
    const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
    if (!baseDir) {
      await Linking.openURL(resolvedUrl);
      onSuccess?.();
      return true;
    }

    const localUri = `${baseDir}${cleanTitle}_${Date.now()}.${cleanExt}`;
    const result = await FileSystem.downloadAsync(resolvedUrl, localUri);

    if (result.status >= 200 && result.status < 300) {
      onSuccess?.();

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        Alert.alert(
          'Download Complete',
          `"${fileName}" has been downloaded. Would you like to save or share it?`,
          [
            {
              text: 'Save / Share',
              onPress: async () => {
                try {
                  await Sharing.shareAsync(result.uri, {
                    mimeType: cleanExt === 'pdf' ? 'application/pdf' : 'application/octet-stream',
                    dialogTitle: `Save ${title}`,
                    UTI: cleanExt === 'pdf' ? 'com.adobe.pdf' : undefined
                  });
                } catch {
                  // user dismissed share sheet
                }
              }
            },
            { text: 'Done', style: 'cancel' }
          ]
        );
      } else {
        Alert.alert('Download Complete', `"${fileName}" has been saved successfully to your device storage.`);
      }
      return true;
    } else {
      throw new Error(`Server returned HTTP ${result.status}`);
    }
  } catch (err: any) {
    onError?.(err);
    Alert.alert(
      'Download Failed',
      err?.message || 'Unable to download file directly. Would you like to open it in a browser?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open in Browser',
          onPress: () => {
            Linking.openURL(resolvedUrl).catch(() => {});
          }
        }
      ]
    );
    return false;
  }
}
