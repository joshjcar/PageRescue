import { DEFAULT_SETTINGS, SETTINGS_KEY, sanitizeSettings } from "./core.js";

export async function getSettings() {
  const result = await chrome.storage.sync.get(SETTINGS_KEY);
  return sanitizeSettings({ ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] || {}) });
}

export async function saveSettings(nextSettings) {
  const settings = sanitizeSettings(nextSettings);
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
  return settings;
}

export async function patchSettings(patch) {
  const current = await getSettings();
  return saveSettings({ ...current, ...patch });
}

export async function ensureDefaultSettings() {
  const result = await chrome.storage.sync.get(SETTINGS_KEY);
  if (!result[SETTINGS_KEY]) {
    await chrome.storage.sync.set({ [SETTINGS_KEY]: { ...DEFAULT_SETTINGS } });
  } else {
    await saveSettings(result[SETTINGS_KEY]);
  }
}
