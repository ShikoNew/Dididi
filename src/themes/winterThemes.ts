export interface WinterThemeDefinition {
  id: string;
  name: string;
  subtitle: string;
  emoji: string;
  preview: {
    bg: string;
    card: string;
    accent: string;
    text: string;
  };
  semanticColors: Record<string, string[]>;
  rawColors: Record<string, string>;
}

interface PaletteSpec {
  id: string;
  name: string;
  subtitle: string;
  emoji: string;
  bgPrimary: string;
  bgSecondary: string;
  bgTertiary: string;
  bgFloating: string;
  bgInput: string;
  bgSelected: string;
  bgHover: string;
  cardPrimary: string;
  cardSecondary: string;
  accent: string;
  accentSoft: string;
  accentDark: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderStrong: string;
  link: string;
}

function buildWinterTheme(p: PaletteSpec): WinterThemeDefinition {
  const semanticColors: Record<string, string[]> = {
    // Classic Discord semantic tokens
    HEADER_PRIMARY: [p.textPrimary],
    HEADER_SECONDARY: [p.textSecondary],
    TEXT_NORMAL: [p.textPrimary],
    TEXT_MUTED: [p.textMuted],
    TEXT_LINK: [p.link],
    TEXT_BRAND: [p.accent],
    INTERACTIVE_NORMAL: [p.textSecondary],
    INTERACTIVE_HOVER: [p.textPrimary],
    INTERACTIVE_ACTIVE: [p.accent],
    INTERACTIVE_MUTED: [p.textMuted],
    CHANNELS_DEFAULT: [p.textSecondary],
    CHANNEL_ICON: [p.accentSoft],
    BACKGROUND_PRIMARY: [p.bgPrimary],
    BACKGROUND_SECONDARY: [p.bgSecondary],
    BACKGROUND_SECONDARY_ALT: [p.bgTertiary],
    BACKGROUND_TERTIARY: [p.bgTertiary],
    BACKGROUND_ACCENT: [p.accentDark],
    BACKGROUND_FLOATING: [p.bgFloating],
    BACKGROUND_MOBILE_PRIMARY: [p.bgPrimary],
    BACKGROUND_MOBILE_SECONDARY: [p.bgSecondary],
    BACKGROUND_NESTED_FLOATING: [p.cardSecondary],
    BACKGROUND_MODIFIER_HOVER: [p.bgHover],
    BACKGROUND_MODIFIER_ACTIVE: [p.bgSelected],
    BACKGROUND_MODIFIER_SELECTED: [p.bgSelected],
    BACKGROUND_MODIFIER_ACCENT: [p.borderSubtle],
    BACKGROUND_MENTIONED: [`${p.accent}22`],
    BACKGROUND_MENTIONED_HOVER: [`${p.accent}33`],
    CHAT_BACKGROUND: [p.bgPrimary],
    CHAT_BORDER: [p.borderSubtle],
    CHAT_INPUT_CONTAINER_BACKGROUND: [p.bgInput],
    CHANNELTEXTAREA_BACKGROUND: [p.bgInput],
    EMBED_BACKGROUND: [p.cardSecondary],
    SPOILER_HIDDEN_BACKGROUND: [p.bgSelected],
    KEYBOARD: [p.bgTertiary],

    // Modern Discord Mobile Redesign (200.x - 355.x+) semantic tokens
    BG_BASE_PRIMARY: [p.bgPrimary],
    BG_BASE_SECONDARY: [p.bgSecondary],
    BG_BASE_TERTIARY: [p.bgTertiary],
    BG_BACKDROP: [p.bgTertiary],
    BG_MOD_FAINT: [p.bgHover],
    BG_MOD_SUBTLE: [p.bgSelected],
    BG_MOD_STRONG: [p.borderStrong],
    BG_BRAND: [p.accent],
    CARD_PRIMARY_BG: [p.cardPrimary],
    CARD_SECONDARY_BG: [p.cardSecondary],
    BORDER_FAINT: [p.borderSubtle],
    BORDER_SUBTLE: [p.borderSubtle],
    BORDER_STRONG: [p.borderStrong],
    INPUT_BACKGROUND: [p.bgInput],
    REDESIGN_BUTTON_PRIMARY_BACKGROUND: [p.accent],
    REDESIGN_BUTTON_SECONDARY_BACKGROUND: [p.cardSecondary],
    REDESIGN_CHAT_INPUT_BACKGROUND: [p.bgInput],
    REDESIGN_CHANNEL_CATEGORY_NAME_TEXT: [p.accentSoft],
    REDESIGN_ACTIVITY_CARD_BACKGROUND: [p.cardPrimary],
    THREAD_CHANNEL_SPINE: [p.borderStrong],
    ANDROID_RIPPLE: [`${p.accent}26`],
  };

  const rawColors: Record<string, string> = {
    PRIMARY_100: p.textPrimary,
    PRIMARY_200: p.textPrimary,
    PRIMARY_300: p.textSecondary,
    PRIMARY_360: p.textMuted,
    PRIMARY_400: p.textMuted,
    PRIMARY_500: p.borderStrong,
    PRIMARY_530: p.bgHover,
    PRIMARY_560: p.bgSelected,
    PRIMARY_600: p.bgPrimary,
    PRIMARY_630: p.bgSecondary,
    PRIMARY_660: p.bgSecondary,
    PRIMARY_700: p.bgTertiary,
    PRIMARY_730: p.bgFloating,
    PRIMARY_800: p.bgTertiary,
    PRIMARY_830: p.bgTertiary,
    PRIMARY_860: p.bgTertiary,
    PRIMARY_900: p.bgTertiary,
    BRAND_260: p.accentSoft,
    BRAND_360: p.accentSoft,
    BRAND_400: p.accent,
    BRAND_500: p.accent,
    BRAND_530: p.accent,
    BRAND_560: p.accentDark,
    BRAND_600: p.accentDark,
    PLUM_15: p.borderStrong,
    PLUM_16: p.bgSelected,
    PLUM_17: p.cardSecondary,
    PLUM_18: p.cardPrimary,
    PLUM_19: p.bgInput,
    PLUM_20: p.bgPrimary,
    PLUM_21: p.bgSecondary,
    PLUM_22: p.bgSecondary,
    PLUM_23: p.bgTertiary,
    PLUM_24: p.bgTertiary,
    PLUM_25: p.bgTertiary,
    PLUM_26: p.bgTertiary,
  };

  return {
    id: p.id,
    name: p.name,
    subtitle: p.subtitle,
    emoji: p.emoji,
    preview: {
      bg: p.bgPrimary,
      card: p.cardPrimary,
      accent: p.accent,
      text: p.textPrimary,
    },
    semanticColors,
    rawColors,
  };
}

export const WINTER_THEMES: WinterThemeDefinition[] = [
  buildWinterTheme({
    id: "arctic-frost",
    name: "Arktyczny Mróz",
    subtitle: "Lodowy granat i krystaliczny błękit",
    emoji: "❄️",
    bgPrimary: "#0B1622",
    bgSecondary: "#0F1E2E",
    bgTertiary: "#07101A",
    bgFloating: "#122437",
    bgInput: "#13263A",
    bgSelected: "#193550",
    bgHover: "#13293F",
    cardPrimary: "#112233",
    cardSecondary: "#152B40",
    accent: "#5CE1E6",
    accentSoft: "#9BF0F4",
    accentDark: "#247A8A",
    textPrimary: "#EAF6FF",
    textSecondary: "#B4D4EC",
    textMuted: "#7498B8",
    borderSubtle: "#1B344D",
    borderStrong: "#2B5073",
    link: "#72ECFF",
  }),
  buildWinterTheme({
    id: "winter-night",
    name: "Zimowa Noc",
    subtitle: "Głęboki zimowy indygo ze srebrnym szronem",
    emoji: "🌨️",
    bgPrimary: "#0A0E1A",
    bgSecondary: "#101628",
    bgTertiary: "#060912",
    bgFloating: "#151D35",
    bgInput: "#161F38",
    bgSelected: "#1E2A4D",
    bgHover: "#17203B",
    cardPrimary: "#12192E",
    cardSecondary: "#18223D",
    accent: "#7AA2F7",
    accentSoft: "#AEC8FF",
    accentDark: "#3B5998",
    textPrimary: "#E5EEFF",
    textSecondary: "#B3C3E6",
    textMuted: "#7284AD",
    borderSubtle: "#1C2645",
    borderStrong: "#2E3F70",
    link: "#8FB6FF",
  }),
  buildWinterTheme({
    id: "aurora-borealis",
    name: "Zorza Polarna",
    subtitle: "Polarna czerń z poświatą szmaragdowej zorzy",
    emoji: "🌌",
    bgPrimary: "#081619",
    bgSecondary: "#0C2025",
    bgTertiary: "#050F12",
    bgFloating: "#102B31",
    bgInput: "#112E34",
    bgSelected: "#173E46",
    bgHover: "#123238",
    cardPrimary: "#0D2329",
    cardSecondary: "#122E36",
    accent: "#38E8B5",
    accentSoft: "#8CF6D7",
    accentDark: "#1D8065",
    textPrimary: "#E6FFF8",
    textSecondary: "#A9D9CD",
    textMuted: "#689C90",
    borderSubtle: "#163840",
    borderStrong: "#245763",
    link: "#5CF2C8",
  }),
  buildWinterTheme({
    id: "snowstorm-frost",
    name: "Śnieżna Zamieć",
    subtitle: "Chłodny zmrożony stalowy błękit i jasny śnieg",
    emoji: "☃️",
    bgPrimary: "#14202E",
    bgSecondary: "#1A293B",
    bgTertiary: "#0E1824",
    bgFloating: "#203349",
    bgInput: "#1F3247",
    bgSelected: "#294461",
    bgHover: "#223850",
    cardPrimary: "#1B2C3F",
    cardSecondary: "#22364D",
    accent: "#90D5FF",
    accentSoft: "#C4E8FF",
    accentDark: "#3F7DA6",
    textPrimary: "#F4F9FF",
    textSecondary: "#C6DCF0",
    textMuted: "#8AA9C7",
    borderSubtle: "#28415C",
    borderStrong: "#3A5E85",
    link: "#A8E0FF",
  }),
];

export function getWinterThemeById(id: string): WinterThemeDefinition {
  return WINTER_THEMES.find((t) => t.id === id) ?? WINTER_THEMES[0];
}

export function toVendettaThemeJson(theme: WinterThemeDefinition) {
  return {
    name: `BackVoid — ${theme.name}`,
    description: `${theme.subtitle} (Motyw zimowy z BackVoid plugin)`,
    authors: [{ name: "BackVoid", id: "0" }],
    spec: 2,
    semanticColors: theme.semanticColors,
    rawColors: theme.rawColors,
  };
}
