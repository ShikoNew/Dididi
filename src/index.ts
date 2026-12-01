import { initStorage } from "./storage";
import { getThemeController } from "./themes/themeManager";
import { getMessageTranslator } from "./translator/messageTranslator";
import SettingsPage from "./ui/SettingsPage";
import { registerBackVoidSettingsTab } from "./ui/registerSettingsTab";

let unregisterSettingsTab: (() => void) | null = null;

export default {
  onLoad() {
    const cfg = initStorage();

    unregisterSettingsTab = registerBackVoidSettingsTab(SettingsPage);

    if (cfg.themeEnabled) {
      getThemeController().apply(cfg.selectedThemeId);
    }

    if (cfg.translatorEnabled) {
      getMessageTranslator().enable();
    }
  },

  onUnload() {
    if (unregisterSettingsTab) {
      unregisterSettingsTab();
      unregisterSettingsTab = null;
    }

    getThemeController().disable();
    getMessageTranslator().disable();
  },

  settings: SettingsPage,
};
