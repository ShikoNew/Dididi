import { findByProps } from "@vendetta/metro";
import { FluxDispatcher, ReactNative } from "@vendetta/metro/common";
import { after } from "@vendetta/patcher";
import { semanticColors as vendettaSemanticColors, rawColors as vendettaRawColors } from "@vendetta/ui";
import {
  getWinterThemeById,
  toVendettaThemeJson,
  WinterThemeDefinition,
} from "./winterThemes";

export interface ThemeControllerDeps {
  colorResolver?: any;
  semanticColorsObj?: Record<string, any>;
  rawColorsObj?: Record<string, string>;
  patchAfter: typeof after;
  dispatch?: (event: any) => void;
  nativeThemesApi?: any;
  nativeThemeModule?: any;
}

export interface ThemeController {
  apply(themeId: string): WinterThemeDefinition;
  disable(): void;
  getActiveTheme(): WinterThemeDefinition | null;
  isActive(): boolean;
}

const BACKVOID_THEME_KEY = "backvoid://winter-theme";

function buildTokenLookup(semanticObj: Record<string, any> | undefined): WeakMap<object, string> {
  const map = new WeakMap<object, string>();
  if (!semanticObj || typeof semanticObj !== "object") return map;

  for (const key of Object.keys(semanticObj)) {
    const val = semanticObj[key];
    if (val && typeof val === "object") {
      map.set(val, key);
    }
  }
  return map;
}

function resolveTokenName(colorArg: any, tokenLookup: WeakMap<object, string>): string | null {
  if (!colorArg) return null;
  if (typeof colorArg === "string") return colorArg;
  if (typeof colorArg === "object") {
    if (typeof colorArg.name === "string") return colorArg.name;
    if (typeof colorArg.token === "string") return colorArg.token;
    const mapped = tokenLookup.get(colorArg);
    if (mapped) return mapped;
  }
  return null;
}

export function createThemeController(deps: ThemeControllerDeps): ThemeController {
  let activeTheme: WinterThemeDefinition | null = null;
  let unpatchResolver: (() => void) | null = null;
  let previousClientThemeId: string | null = null;
  const rawBackup = new Map<string, string>();
  const tokenLookup = buildTokenLookup(deps.semanticColorsObj);

  function restoreRawColors() {
    if (!deps.rawColorsObj || rawBackup.size === 0) return;
    for (const [key, originalValue] of rawBackup.entries()) {
      try {
        deps.rawColorsObj[key] = originalValue;
      } catch {
        // Frozen/readonly rawColors object on some builds; ignore safely
      }
    }
    rawBackup.clear();
  }

  function applyRawColors(theme: WinterThemeDefinition) {
    if (!deps.rawColorsObj) return;
    restoreRawColors();

    for (const [key, hex] of Object.entries(theme.rawColors)) {
      if (Object.prototype.hasOwnProperty.call(deps.rawColorsObj, key)) {
        try {
          rawBackup.set(key, deps.rawColorsObj[key]);
          deps.rawColorsObj[key] = hex;
        } catch {
          // Ignore non-writable descriptors safely
        }
      }
    }
  }

  function installResolverPatch() {
    if (unpatchResolver || !deps.colorResolver) return;
    if (typeof deps.colorResolver.resolveSemanticColor !== "function") return;

    const unpatch = deps.patchAfter("resolveSemanticColor", deps.colorResolver, (args, res) => {
      if (!activeTheme) return res;
      const colorArg = args.length >= 2 ? args[1] : args[0];
      const tokenName = resolveTokenName(colorArg, tokenLookup);
      if (!tokenName) return res;

      const override = activeTheme.semanticColors[tokenName];
      if (Array.isArray(override) && override[0]) {
        return override[0];
      }
      return res;
    });

    unpatchResolver = () => {
      try {
        unpatch();
      } catch {
        // Ignore
      }
    };
  }

  function applyClientModTheme(theme: WinterThemeDefinition) {
    const themesApi = deps.nativeThemesApi;
    if (!themesApi) return;

    const themeJson = toVendettaThemeJson(theme);
    try {
      // Save currently selected theme ID once before overriding
      if (previousClientThemeId === null && themesApi.themes && typeof themesApi.themes === "object") {
        const current = Object.values(themesApi.themes).find((t: any) => t?.selected) as any;
        previousClientThemeId = current?.id ?? "";
      }

      if (typeof themesApi.applyTheme === "function") {
        themesApi.applyTheme({
          id: BACKVOID_THEME_KEY,
          selected: true,
          data: themeJson,
        });
        return;
      }

      if (themesApi.themes && typeof themesApi.selectTheme === "function") {
        themesApi.themes[BACKVOID_THEME_KEY] = {
          id: BACKVOID_THEME_KEY,
          selected: true,
          data: themeJson,
        };
        themesApi.selectTheme(BACKVOID_THEME_KEY);
      }
    } catch {
      // Fall back silently to direct Metro color resolver patching
    }
  }

  function restoreClientModTheme() {
    const themesApi = deps.nativeThemesApi;
    if (!themesApi) return;

    try {
      if (typeof themesApi.applyTheme === "function") {
        if (previousClientThemeId && themesApi.themes?.[previousClientThemeId]) {
          themesApi.applyTheme(themesApi.themes[previousClientThemeId]);
        } else {
          themesApi.applyTheme(null);
        }
      } else if (typeof themesApi.selectTheme === "function") {
        if (themesApi.themes && BACKVOID_THEME_KEY in themesApi.themes) {
          delete themesApi.themes[BACKVOID_THEME_KEY];
        }
        themesApi.selectTheme(previousClientThemeId || null);
      }
    } catch {
      // Ignore cleanup errors on incompatible mod builds
    } finally {
      previousClientThemeId = null;
    }
  }

  function triggerUiRefresh() {
    try {
      if (deps.nativeThemeModule && typeof deps.nativeThemeModule.updateTheme === "function") {
        deps.nativeThemeModule.updateTheme("darker");
      }
    } catch {
      // Optional native refresh
    }
    try {
      deps.dispatch?.({ type: "THEME_UPDATE" });
    } catch {
      // Ignore if FluxDispatcher rejects partial theme refresh
    }
  }

  return {
    apply(themeId: string): WinterThemeDefinition {
      const theme = getWinterThemeById(themeId);
      activeTheme = theme;
      installResolverPatch();
      applyRawColors(theme);
      applyClientModTheme(theme);
      triggerUiRefresh();
      return theme;
    },

    disable() {
      activeTheme = null;
      if (unpatchResolver) {
        unpatchResolver();
        unpatchResolver = null;
      }
      restoreRawColors();
      restoreClientModTheme();
      triggerUiRefresh();
    },

    getActiveTheme() {
      return activeTheme;
    },

    isActive() {
      return activeTheme !== null;
    },
  };
}

let singletonController: ThemeController | null = null;

export function getThemeController(): ThemeController {
  if (singletonController) return singletonController;

  const g = globalThis as any;
  const colorResolver =
    findByProps("resolveSemanticColor") ??
    findByProps("meta", "resolveSemanticColor") ??
    findByProps("colors", "unsafe_rawColors");

  const semanticColorsObj =
    colorResolver?.colors ??
    vendettaSemanticColors ??
    findByProps("BACKGROUND_PRIMARY", "TEXT_NORMAL");

  const rawColorsObj =
    colorResolver?.unsafe_rawColors ??
    findByProps("PRIMARY_600", "BRAND_500") ??
    vendettaRawColors;

  const nativeThemesApi =
    g.bunny?.themes ?? g.revenge?.themes ?? g.kettu?.themes ?? g.vendetta?.themes;

  const nativeThemeModule =
    ReactNative?.NativeModules?.NativeThemeModule ??
    ReactNative?.NativeModules?.DCDTheme;

  singletonController = createThemeController({
    colorResolver,
    semanticColorsObj,
    rawColorsObj,
    patchAfter: after,
    dispatch: (ev) => FluxDispatcher?.dispatch?.(ev),
    nativeThemesApi,
    nativeThemeModule,
  });

  return singletonController;
}
