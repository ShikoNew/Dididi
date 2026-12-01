import { storage } from "@vendetta/plugin";

export interface BackVoidStorage {
  themeEnabled: boolean;
  selectedThemeId: string;
  translatorEnabled: boolean;
  showLangTag: boolean;
  translateHistory: boolean;
}

export const DEFAULT_CONFIG: BackVoidStorage = {
  themeEnabled: false,
  selectedThemeId: "arctic-frost",
  translatorEnabled: false,
  showLangTag: false,
  translateHistory: true,
};

export function initStorage(): BackVoidStorage {
  if (typeof storage.themeEnabled !== "boolean") {
    storage.themeEnabled = DEFAULT_CONFIG.themeEnabled;
  }
  if (typeof storage.selectedThemeId !== "string" || !storage.selectedThemeId) {
    storage.selectedThemeId = DEFAULT_CONFIG.selectedThemeId;
  }
  if (typeof storage.translatorEnabled !== "boolean") {
    storage.translatorEnabled = DEFAULT_CONFIG.translatorEnabled;
  }
  if (typeof storage.showLangTag !== "boolean") {
    storage.showLangTag = DEFAULT_CONFIG.showLangTag;
  }
  if (typeof storage.translateHistory !== "boolean") {
    storage.translateHistory = DEFAULT_CONFIG.translateHistory;
  }
  return storage as BackVoidStorage;
}

export function getStorage(): BackVoidStorage {
  return storage as BackVoidStorage;
}
