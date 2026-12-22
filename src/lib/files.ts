/**
 * Picking and opening attachments.
 *
 * MVP storage: files stay on the device. On phones the picked file lives in the
 * app's cache; on web it is kept as a data URL, so it is size-limited. Phase 3
 * moves files to server storage.
 */
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import { Platform } from 'react-native';

export interface PickedFile {
  uri: string;
  name: string;
  mimeType?: string;
}

const WEB_LIMIT = 1.5 * 1024 * 1024; // keep browser storage (≈5 MB) from filling up

export class FileTooLarge extends Error {}

function checkSize(uri: string) {
  if (Platform.OS === 'web' && uri.length > WEB_LIMIT * 1.37) throw new FileTooLarge('File is too large for the browser demo (max ~1.5 MB).');
}

export async function takePhoto(): Promise<PickedFile | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Camera permission was not granted.');
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.5 });
  if (r.canceled) return null;
  const a = r.assets[0];
  checkSize(a.uri);
  return { uri: a.uri, name: a.fileName ?? `Photo ${new Date().toLocaleDateString('en-IN')}.jpg`, mimeType: a.mimeType ?? 'image/jpeg' };
}

export async function pickImage(): Promise<PickedFile | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
  if (r.canceled) return null;
  const a = r.assets[0];
  checkSize(a.uri);
  return { uri: a.uri, name: a.fileName ?? 'Image.jpg', mimeType: a.mimeType ?? 'image/jpeg' };
}

export async function pickDocument(): Promise<PickedFile | null> {
  const r = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/*'],
    copyToCacheDirectory: true,
    base64: Platform.OS === 'web', // web: get a data URL that survives a reload
  });
  if (r.canceled) return null;
  const a = r.assets[0];
  let uri = a.uri;
  if (Platform.OS === 'web' && a.base64 && !uri.startsWith('data:')) uri = `data:${a.mimeType ?? 'application/pdf'};base64,${a.base64}`;
  checkSize(uri);
  return { uri, name: a.name, mimeType: a.mimeType };
}

export const isImage = (mime?: string, uri?: string) => !!mime?.startsWith('image/') || /^data:image\//.test(uri ?? '');

/** Open a PDF (or other document) in the system viewer / a new browser tab. */
export async function openDocument(uri: string) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    window.open(URL.createObjectURL(blob), '_blank');
    return;
  }
  await Print.printAsync({ uri }); // native print preview doubles as a PDF viewer
}
