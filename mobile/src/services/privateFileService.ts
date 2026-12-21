import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import { ApiError, apiRawRequest, apiRequest } from '@/api/client';
import { withNativeFilePicker } from '@/services/nativeFilePicker';
import { isPrivatePreviewRetained, releasePrivatePreviews, retainPrivatePreview } from '@/services/privatePreviewLifetime';

export type UploadPurpose = 'assignment-submissions' | 'practical-submissions' | 'harassment-reports' | 'resources';
export interface PrivateFileView {
  _id: string;
  name: string;
  size: number;
  mediaType: string;
  state: 'pending' | 'processing' | 'ready' | 'attached' | 'rejected' | 'cancelled';
  expiresAt: string | null;
  downloadAvailable: boolean;
}
export interface PickedPrivateFile { file: File; name: string; size: number; sha256: string; requestKey: string }
interface Envelope<T> { success: boolean; data: T }

const MAX_BYTES = 10 * 1024 * 1024;
const allowed = /\.(pdf|txt|png|jpe?g)$/i;
const previewCache = () => new Directory(Paths.cache, 'echo-class-private-previews');

function checkedView(value: unknown): PrivateFileView {
  if (!value || typeof value !== 'object') throw new ApiError('Invalid private-file response.', 'SERVER_ERROR');
  const view = value as PrivateFileView;
  if (typeof view._id !== 'string' || typeof view.state !== 'string' || typeof view.name !== 'string') throw new ApiError('Invalid private-file response.', 'SERVER_ERROR');
  return view;
}

export function clearPrivateFileCache({ preserveActivePreview = false }: { preserveActivePreview?: boolean } = {}): void {
  if (!preserveActivePreview) releasePrivatePreviews();
  try {
    const directory = previewCache();
    if (!directory.exists) return;
    if (!preserveActivePreview) directory.delete();
    else for (const entry of directory.list()) if (!isPrivatePreviewRetained(entry.uri)) entry.delete();
  } catch { /* Cache cleanup can be retried at the next app start. */ }
}

export const privateFileService = {
  async pick(): Promise<PickedPrivateFile | null> {
    const result = await withNativeFilePicker(() => DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'text/plain', 'image/png', 'image/jpeg'], copyToCacheDirectory: true, multiple: false }));
    if (result.canceled || !result.assets[0]) return null;
    const asset = result.assets[0];
    const file = new File(asset.uri);
    const name = asset.name;
    const size = file.size;
    if (!file.exists || !Number.isSafeInteger(size) || size <= 0 || size > MAX_BYTES || name.length > 160 || !allowed.test(name)) {
      try { if (file.exists) file.delete(); } catch { /* Temporary provider copy may already be gone. */ }
      throw new ApiError('Choose a nonempty PDF, UTF-8 text, PNG or JPEG no larger than 10 MiB, with a name of at most 160 characters.', 'VALIDATION_ERROR');
    }
    return { file, name, size, sha256: await file.digest('SHA-256'), requestKey: Crypto.randomUUID() };
  },

  discardPicked(picked: PickedPrivateFile): void {
    try { if (picked.file.exists) picked.file.delete(); } catch { /* Cache cleanup can be retried by the OS. */ }
  },

  async intent(picked: PickedPrivateFile, purpose: UploadPurpose, taskId?: string, recordId?: string, resourceContext?: { classId: string; subjectId: string }): Promise<PrivateFileView> {
    if (['assignment-submissions', 'practical-submissions'].includes(purpose) && !taskId) throw new ApiError('A coursework task is required for this upload.', 'VALIDATION_ERROR');
    if (purpose === 'resources' && (!resourceContext?.classId || !resourceContext.subjectId)) throw new ApiError('A class and subject are required for this resource.', 'VALIDATION_ERROR');
    const context = purpose === 'assignment-submissions' ? { assignmentId: taskId } : purpose === 'practical-submissions' ? { practicalExerciseId: taskId } : purpose === 'resources' ? resourceContext : {};
    const response = await apiRequest<Envelope<unknown>>('/files/intents', { authenticated: true, method: 'POST', body: { resource: purpose, name: picked.name, size: picked.size, sha256: picked.sha256, requestKey: picked.requestKey, ...(recordId ? { recordId } : {}), ...context } });
    if (!response.success) throw new ApiError('File reservation was not confirmed. Check the upload before retrying.', 'SERVER_ERROR');
    return checkedView(response.data);
  },

  async inspect(id: string): Promise<PrivateFileView> {
    const response = await apiRequest<Envelope<unknown>>(`/files/${encodeURIComponent(id)}`, { authenticated: true });
    if (!response.success) throw new ApiError('Could not inspect the private file.', 'SERVER_ERROR');
    return checkedView(response.data);
  },

  async upload(picked: PickedPrivateFile, intent: PrivateFileView, signal?: AbortSignal): Promise<PrivateFileView> {
    if (intent.state === 'ready' || intent.state === 'attached') return intent;
    if (!['pending', 'processing'].includes(intent.state)) throw new ApiError('This file cannot be uploaded. Choose it again.', 'CONFLICT');
    const payload = await apiRawRequest<Envelope<unknown>>(`/files/${encodeURIComponent(intent._id)}/content`, { method: 'PUT', file: picked.file, signal, timeoutMs: 120000 });
    if (!payload.success) throw new ApiError('Upload outcome is unconfirmed. Inspect the file before retrying.', 'SERVER_ERROR');
    return checkedView(payload.data);
  },

  async cancel(id: string): Promise<PrivateFileView> {
    const response = await apiRequest<Envelope<unknown>>(`/files/${encodeURIComponent(id)}`, { authenticated: true, method: 'DELETE' });
    if (!response.success) throw new ApiError('Cancellation was not confirmed. Inspect the file state.', 'SERVER_ERROR');
    return checkedView(response.data);
  },

  async preview(id: string, signal?: AbortSignal): Promise<void> {
    const view = await this.inspect(id);
    if (view.state !== 'attached' || !view.downloadAvailable) throw new ApiError('This file is not attached or downloadable.', 'CONFLICT');
    if (!Number.isSafeInteger(view.size) || view.size <= 0 || view.size > MAX_BYTES) throw new ApiError('Invalid private-file size.', 'SERVER_ERROR');
    const bytes = await apiRawRequest<Uint8Array>(`/files/${encodeURIComponent(id)}/content`, { signal, timeoutMs: 60000 });
    if (signal?.aborted) throw new ApiError('Download cancelled.', 'UNKNOWN');
    if (bytes.length !== view.size || bytes.length > MAX_BYTES) throw new ApiError('The downloaded file size did not match the server record.', 'SERVER_ERROR');
    const directory = previewCache(); directory.create({ idempotent: true });
    const extension = view.name.match(allowed)?.[0]?.toLowerCase() ?? '.bin';
    const file = new File(directory, `${Crypto.randomUUID()}${extension}`);
    let releasePreview: (() => void) | undefined;
    try {
      await file.write(bytes);
      if (signal?.aborted) throw new ApiError('Download cancelled.', 'UNKNOWN');
      if (!await file.canPreview({ mimeType: view.mediaType })) throw new ApiError('No compatible file viewer is available on this device.', 'UNKNOWN');
      if (signal?.aborted) throw new ApiError('Download cancelled.', 'UNKNOWN');
      releasePreview = retainPrivatePreview(file.uri, () => { try { if (file.exists) file.delete(); } catch { /* Next sign-out/startup retries cleanup. */ } });
      await file.preview({ title: view.name, mimeType: view.mediaType });
    } catch (error) { releasePreview?.(); try { if (file.exists) file.delete(); } catch { /* Best effort. */ } throw error; }
  },
};
