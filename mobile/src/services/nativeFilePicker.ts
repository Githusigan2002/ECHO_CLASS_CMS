// Only an app-initiated picker may retain its caller behind the privacy cover.
// No file, account data or draft is stored here.
let activePickers = 0;

export const isNativeFilePickerActive = () => activePickers > 0;

export async function withNativeFilePicker<T>(pick: () => Promise<T>): Promise<T> {
  activePickers++;
  try { return await pick(); }
  finally { activePickers--; }
}
