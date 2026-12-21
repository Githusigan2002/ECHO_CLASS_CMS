import { apiClient } from './apiClient';
export interface PrivateFile { _id: string; name: string; size: number; mediaType?: string; state: string; downloadAvailable: boolean }
export type FileTarget = { resource: string; recordId?: string; [key: string]: unknown };
export const privateFileService = {
  metadata: (id: string) => apiClient.get<{ data: PrivateFile }>(`/files/${id}`).then(result => result.data.data),
  cancel: (id: string) => apiClient.delete(`/files/${id}`),
  async upload(file: File, target: FileTarget, requestKey: string, signal: AbortSignal, progress: (value: number) => void, intent: (id: string) => void) {
    if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Choose a nonempty file no larger than 10 MiB.');
    const checksum = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), value => value.toString(16).padStart(2, '0')).join('');
    if (signal.aborted) throw new DOMException('Upload cancelled.', 'AbortError');
    const created = (await apiClient.post<{ data: PrivateFile }>('/files/intents', { ...target, name: file.name, size: file.size, sha256: checksum, requestKey }, { signal })).data.data;
    intent(created._id);
    if (!['pending', 'processing', 'ready'].includes(created.state)) throw new Error('This upload was rejected or cancelled. Select the file again.');
    return (await apiClient.put<{ data: PrivateFile }>(`/files/${created._id}/content`, file, { signal, timeout: 120000, headers: { 'Content-Type': 'application/octet-stream' }, onUploadProgress: event => progress(Math.min(100, Math.round(100 * event.loaded / (event.total || file.size)))) })).data.data;
  },
  async download(file: PrivateFile) {
    let blob: Blob;
    try { blob = (await apiClient.get<Blob>(`/files/${file._id}/content`, { responseType: 'blob', timeout: 60000 })).data; }
    catch (error) {
      const candidate = error as { response?: { data?: Blob } };
      if (candidate.response?.data instanceof Blob) {
        let message = 'The private file could not be downloaded.';
        try { message = JSON.parse(await candidate.response.data.text()).message || message; } catch { /* Keep the safe fallback. */ }
        throw new Error(message, { cause: error });
      }
      throw error;
    }
    const url = URL.createObjectURL(blob), anchor = document.createElement('a'); anchor.href = url; anchor.download = file.name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
