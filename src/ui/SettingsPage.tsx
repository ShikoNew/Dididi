import React, { useState } from "react";
import { ReactNative, clipboard } from "@vendetta/metro/common";
import { storage } from "@vendetta/plugin";
import { useProxy } from "@vendetta/storage";
import { showToast } from "@vendetta/ui/toasts";
import { getAssetIDByName } from "@vendetta/ui/assets";
import { BackVoidStorage } from "../storage";
import {
  WINTER_THEMES,
  getWinterThemeById,
  toVendettaThemeJson,
} from "../themes/winterThemes";
import { getThemeController } from "../themes/themeManager";
import { getMessageTranslator } from "../translator/messageTranslator";

const { ScrollView, View, Text, Switch, TouchableOpacity, StyleSheet } = ReactNative;

function safeToast(message: string, iconName?: string) {
  try {
    const icon = iconName ? getAssetIDByName(iconName) : undefined;
    showToast(message, icon);
  } catch {
    // Ignore toast unavailability on custom builds
  }
}

export default function SettingsPage() {
  useProxy(storage);
  const cfg = storage as BackVoidStorage;
  const [, forceRefresh] = useState(0);

  const activeWinterTheme = getWinterThemeById(cfg.selectedThemeId);
  const palette = cfg.themeEnabled
    ? activeWinterTheme.preview
    : {
        bg: "#111214",
        card: "#1E1F22",
        accent: "#5CE1E6",
        text: "#F2F3F5",
      };

  const mutedText = cfg.themeEnabled ? "#9EC0DA" : "#B5BAC1";
  const borderColor = cfg.themeEnabled ? `${palette.accent}3A` : "#2B2D31";
  const subCardBg = cfg.themeEnabled ? `${palette.bg}CC` : "#17181B";

  const translator = getMessageTranslator();
  const stats = translator.getStats();

  function handleToggleTheme(nextValue: boolean) {
    cfg.themeEnabled = nextValue;
    const themeCtrl = getThemeController();
    if (nextValue) {
      const applied = themeCtrl.apply(cfg.selectedThemeId);
      safeToast(`Motyw zimowy włączony: ${applied.name}`, "Check");
    } else {
      themeCtrl.disable();
      safeToast("Motyw zimowy wyłączony", "Check");
    }
    forceRefresh((n) => n + 1);
  }

  function handleSelectWinterTheme(themeId: string) {
    cfg.selectedThemeId = themeId;
    if (cfg.themeEnabled) {
      const applied = getThemeController().apply(themeId);
      safeToast(`Zmieniono motyw na: ${applied.name}`, "Check");
    }
    forceRefresh((n) => n + 1);
  }

  function handleCopyThemeJson() {
    const json = JSON.stringify(toVendettaThemeJson(activeWinterTheme), null, 2);
    try {
      if (clipboard && typeof clipboard.setString === "function") {
        clipboard.setString(json);
        safeToast(`Skopiowano JSON motywu „${activeWinterTheme.name}”`, "Check");
        return;
      }
    } catch {
      // Fallback below
    }
    safeToast("Schowek jest niedostępny w tej wersji klienta");
  }

  function handleToggleTranslator(nextValue: boolean) {
    cfg.translatorEnabled = nextValue;
    if (nextValue) {
      translator.enable();
      safeToast("Tłumacz na język polski włączony", "Check");
    } else {
      translator.disable();
      safeToast("Tłumacz wyłączony (przywrócono oryginały)", "Check");
    }
    forceRefresh((n) => n + 1);
  }

  function handleToggleHistory(nextValue: boolean) {
    cfg.translateHistory = nextValue;
    if (cfg.translatorEnabled && nextValue) {
      translator.clearCacheAndRescan();
    }
    forceRefresh((n) => n + 1);
  }

  function handleToggleLangTag(nextValue: boolean) {
    cfg.showLangTag = nextValue;
    translator.refreshFormatting();
    forceRefresh((n) => n + 1);
  }

  function handleClearCache() {
    translator.clearCacheAndRescan();
    safeToast("Wyczyszczono pamięć tłumaczeń", "Check");
    forceRefresh((n) => n + 1);
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={styles.content}
    >
      {/* Header Banner */}
      <View
        style={[
          styles.headerCard,
          { backgroundColor: palette.card, borderColor },
        ]}
      >
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          ❄️ BackVoid plugin
        </Text>
        <Text style={[styles.headerSubtitle, { color: mutedText }]}>
          Zimowe motywy i automatyczny tłumacz wiadomości na język polski
        </Text>
      </View>

      {/* OPTION 1: Zmień motyw */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.card, borderColor },
        ]}
      >
        <View style={styles.rowBetween}>
          <View style={styles.rowTextWrap}>
            <Text style={[styles.optionTitle, { color: palette.text }]}>
              1. Zmień motyw
            </Text>
            <Text style={[styles.optionDesc, { color: mutedText }]}>
              Włącz lub wyłącz zimowy wygląd aplikacji Discord.
            </Text>
          </View>
          <Switch
            value={Boolean(cfg.themeEnabled)}
            onValueChange={handleToggleTheme}
            trackColor={{ false: "#3E4149", true: palette.accent }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: cfg.themeEnabled ? `${palette.accent}24` : "#2B2D31",
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              { color: cfg.themeEnabled ? palette.accent : mutedText },
            ]}
          >
            Status: {cfg.themeEnabled ? `WŁĄCZONY (${activeWinterTheme.name})` : "WYŁĄCZONY"}
          </Text>
        </View>

        {cfg.themeEnabled && (
          <View style={styles.themeList}>
            <Text style={[styles.subLabel, { color: mutedText }]}>
              Wybierz motyw zimowy:
            </Text>

            {WINTER_THEMES.map((theme) => {
              const selected = cfg.selectedThemeId === theme.id;
              return (
                <TouchableOpacity
                  key={theme.id}
                  activeOpacity={0.75}
                  onPress={() => handleSelectWinterTheme(theme.id)}
                  style={[
                    styles.themeItem,
                    {
                      backgroundColor: subCardBg,
                      borderColor: selected ? theme.preview.accent : borderColor,
                      borderWidth: selected ? 1.5 : 1,
                    },
                  ]}
                >
                  <View style={styles.swatchRow}>
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: theme.preview.bg },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: theme.preview.card },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: theme.preview.accent },
                      ]}
                    />
                  </View>

                  <View style={styles.themeItemText}>
                    <Text style={[styles.themeName, { color: palette.text }]}>
                      {theme.emoji} {theme.name}
                    </Text>
                    <Text style={[styles.themeSub, { color: mutedText }]}>
                      {theme.subtitle}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.checkMark,
                      { color: selected ? theme.preview.accent : "transparent" },
                    ]}
                  >
                    ✓
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleCopyThemeJson}
              style={[
                styles.secondaryButton,
                { borderColor: palette.accent, backgroundColor: `${palette.accent}18` },
              ]}
            >
              <Text style={[styles.secondaryButtonText, { color: palette.accent }]}>
                Kopiuj JSON aktywnego motywu
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* OPTION 2: Tłumacz */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.card, borderColor },
        ]}
      >
        <View style={styles.rowBetween}>
          <View style={styles.rowTextWrap}>
            <Text style={[styles.optionTitle, { color: palette.text }]}>
              2. Tłumacz
            </Text>
            <Text style={[styles.optionDesc, { color: mutedText }]}>
              Automatycznie tłumaczy każdą wiadomość w języku innym niż polski na
              polski i fizycznie podmienia jej treść.
            </Text>
          </View>
          <Switch
            value={Boolean(cfg.translatorEnabled)}
            onValueChange={handleToggleTranslator}
            trackColor={{ false: "#3E4149", true: palette.accent }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: cfg.translatorEnabled
                ? `${palette.accent}24`
                : "#2B2D31",
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              { color: cfg.translatorEnabled ? palette.accent : mutedText },
            ]}
          >
            Status: {cfg.translatorEnabled ? "WŁĄCZONY (Auto → PL)" : "WYŁĄCZONY"}
          </Text>
        </View>

        {cfg.translatorEnabled && (
          <View style={styles.subOptions}>
            <View style={[styles.subSwitchRow, { borderTopColor: borderColor }]}>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.subOptionTitle, { color: palette.text }]}>
                  Tłumacz również historię kanału
                </Text>
                <Text style={[styles.subOptionDesc, { color: mutedText }]}>
                  Tłumaczy już wczytane wiadomości po otwarciu czatu.
                </Text>
              </View>
              <Switch
                value={Boolean(cfg.translateHistory)}
                onValueChange={handleToggleHistory}
                trackColor={{ false: "#3E4149", true: palette.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={[styles.subSwitchRow, { borderTopColor: borderColor }]}>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.subOptionTitle, { color: palette.text }]}>
                  Pokaż znacznik języka (np. EN → PL)
                </Text>
                <Text style={[styles.subOptionDesc, { color: mutedText }]}>
                  Wyłączone = czysta podmiana samej treści wiadomości.
                </Text>
              </View>
              <Switch
                value={Boolean(cfg.showLangTag)}
                onValueChange={handleToggleLangTag}
                trackColor={{ false: "#3E4149", true: palette.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={[styles.statsBox, { backgroundColor: subCardBg, borderColor }]}>
              <Text style={[styles.statsText, { color: mutedText }]}>
                Przetłumaczone w sesji: {stats.translatedCount} • Podmienione w czacie:{" "}
                {stats.activeReplaced} • Cache: {stats.cached}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleClearCache}
              style={[
                styles.secondaryButton,
                { borderColor, backgroundColor: subCardBg },
              ]}
            >
              <Text style={[styles.secondaryButtonText, { color: palette.text }]}>
                Wyczyść pamięć tłumaczeń
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Text style={[styles.footerNote, { color: mutedText }]}>
        BackVoid plugin v1.0.0 • Android 7–16 • Bez roota (Revenge / Bunny / Kettu)
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  headerCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  optionDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  statusPill: {
    marginTop: 12,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignSelf: "flex-start",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  themeList: {
    marginTop: 14,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    marginBottom: 8,
    letterSpacing: 0.4,
  },
  themeItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  swatchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 12,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  themeItemText: {
    flex: 1,
  },
  themeName: {
    fontSize: 14,
    fontWeight: "600",
  },
  themeSub: {
    fontSize: 12,
    marginTop: 2,
  },
  checkMark: {
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 8,
  },
  subOptions: {
    marginTop: 12,
  },
  subSwitchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 12,
  },
  subOptionTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  subOptionDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  statsBox: {
    marginTop: 12,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  statsText: {
    fontSize: 12,
    textAlign: "center",
  },
  secondaryButton: {
    marginTop: 10,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  footerNote: {
    textAlign: "center",
    fontSize: 12,
    marginTop: 6,
  },
});
