import { AppState } from 'react-native';

const previews = new Map<string, () => void>();
const MAX_PREVIEW_MS = 60 * 60 * 1000;

export const isPrivatePreviewRetained = (uri: string) => previews.has(uri);

// Android resolves File.preview at handoff, before the other app reads its URI.
// Retain only that file until the viewer trip ends, with a bounded fallback.
export function retainPrivatePreview(uri: string, discard: () => void): () => void {
  previews.get(uri)?.();
  let leftApp = false;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    clearTimeout(timer);
    listener.remove();
    previews.delete(uri);
    discard();
  };
  const listener = AppState.addEventListener('change', state => {
    if (state !== 'active') leftApp = true;
    else if (leftApp) release();
  });
  const timer = setTimeout(release, MAX_PREVIEW_MS);
  previews.set(uri, release);
  return release;
}

export function releasePrivatePreviews(): void {
  for (const release of previews.values()) release();
}
