import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = resolve(__dirname, "..");

async function loadTsModule(relPath) {
  const fullPath = resolve(rootDir, relPath);
  const src = await readFile(fullPath, "utf8");
  const { code } = await transform(src, {
    loader: relPath.endsWith("x") ? "tsx" : "ts",
    format: "esm",
    target: "es2020",
  });
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  return import(dataUrl);
}

test("protectDiscordTokens and restoreDiscordTokens keep Discord syntax intact", async () => {
  const { protectDiscordTokens, restoreDiscordTokens, shouldSkipTranslation } =
    await loadTsModule("src/translator/translateService.ts");

  const input =
    "Hello <@123456789> check <#987654> <:wave:111> https://example.com/a?b=1 and `const x = 1`!";
  const { masked, tokens } = protectDiscordTokens(input);

  assert.equal(tokens.length, 5);
  assert.ok(!masked.includes("<@123456789>"));
  assert.ok(!masked.includes("https://example.com/a?b=1"));
  assert.ok(!masked.includes("`const x = 1`"));

  // Simulate Google Translate slightly altering whitespace/case around placeholders
  const translatedMasked = masked
    .replace("Hello", "Cześć")
    .replace("BVTOK0END", "bvtok 0 end");

  const restored = restoreDiscordTokens(translatedMasked, tokens);
  assert.equal(
    restored,
    "Cześć <@123456789> check <#987654> <:wave:111> https://example.com/a?b=1 and `const x = 1`!"
  );

  // Pure URLs, mentions, emojis, numbers should be skipped
  assert.equal(shouldSkipTranslation("https://discord.com/channels/1/2"), true);
  assert.equal(shouldSkipTranslation("<@123456> <:pepe:789>"), true);
  assert.equal(shouldSkipTranslation("12345 !!! ???"), true);
  assert.equal(shouldSkipTranslation("Good morning everyone!"), false);
  assert.equal(shouldSkipTranslation("Привет мир"), false);
});

test("createTranslateService skips Polish, translates foreign text, deduplicates & falls back", async () => {
  const { createTranslateService } = await loadTsModule("src/translator/translateService.ts");

  let callCount = 0;
  const mockFetch = async (url) => {
    callCount++;
    const parsed = new URL(url);
    const q = parsed.searchParams.get("q") ?? "";

    if (q.includes("Dzień dobry")) {
      return {
        ok: true,
        async json() {
          return [[["Dzień dobry", q]], null, "pl"];
        },
      };
    }

    if (q.includes("fallback-trigger")) {
      if (url.includes("googleapis")) {
        return { ok: false, status: 429 };
      }
      return {
        ok: true,
        async json() {
          return {
            responseData: {
              translatedText: "Wiadomość zapasowa",
              detectedLanguage: "en",
            },
          };
        },
      };
    }

    return {
      ok: true,
      async json() {
        return [[["Cześć świecie", q]], null, "en"];
      },
    };
  };

  const svc = createTranslateService({ fetchImpl: mockFetch, maxCacheSize: 50 });

  // 1. Polish text -> unchanged
  const pl = await svc.translateToPolish("Dzień dobry wszystkim");
  assert.equal(pl.changed, false);
  assert.equal(pl.sourceLang, "pl");
  assert.equal(pl.translated, "Dzień dobry wszystkim");

  // 2. Concurrent duplicate English requests -> deduplicated to 1 fetch
  const beforeCalls = callCount;
  const [en1, en2] = await Promise.all([
    svc.translateToPolish("Hello world"),
    svc.translateToPolish("Hello world"),
  ]);
  assert.equal(callCount - beforeCalls, 1);
  assert.equal(en1.changed, true);
  assert.equal(en1.sourceLang, "en");
  assert.equal(en1.translated, "Cześć świecie");
  assert.deepEqual(en1, en2);

  // 3. Cached hit -> 0 extra fetches
  const cachedCalls = callCount;
  const en3 = await svc.translateToPolish("Hello world");
  assert.equal(callCount, cachedCalls);
  assert.equal(en3.translated, "Cześć świecie");

  // 4. Fallback to MyMemory when Google returns HTTP 429
  const fb = await svc.translateToPolish("fallback-trigger message");
  assert.equal(fb.changed, true);
  assert.equal(fb.translated, "Wiadomość zapasowa");
});

test("winterThemes exports 4 valid winter themes with semantic and raw colors", async () => {
  const { WINTER_THEMES, toVendettaThemeJson, getWinterThemeById } = await loadTsModule(
    "src/themes/winterThemes.ts"
  );

  assert.equal(WINTER_THEMES.length, 4);
  for (const theme of WINTER_THEMES) {
    const json = toVendettaThemeJson(theme);
    assert.equal(json.spec, 2);
    assert.ok(json.semanticColors.BACKGROUND_PRIMARY?.[0]?.startsWith("#"));
    assert.ok(json.semanticColors.BG_BASE_PRIMARY?.[0]?.startsWith("#"));
    assert.ok(json.rawColors.PRIMARY_600.startsWith("#"));
    assert.equal(getWinterThemeById(theme.id).id, theme.id);
  }
});

test("compiled dist bundle executes cleanly in Vendetta/Bunny sandbox and performs full E2E flow", async () => {
  const distDir = resolve(rootDir, "dist", "backvoid-plugin");
  const bundleCode = await readFile(resolve(distDir, "index.js"), "utf8");
  const manifest = JSON.parse(await readFile(resolve(distDir, "manifest.json"), "utf8"));

  // Verify SHA-256 hash matches index.js exactly
  const actualHash = createHash("sha256").update(Buffer.from(bundleCode, "utf8")).digest("hex");
  assert.equal(manifest.hash, actualHash);
  assert.equal(manifest.name, "BackVoid plugin");
  assert.equal(manifest.main, "index.js");

  // Prepare realistic mock Vendetta / Bunny runtime
  const listeners = new Map();
  const messages = new Map([
    [
      "chan-1",
      [
        { id: "m1", channel_id: "chan-1", content: "Good evening friends!" },
        { id: "m2", channel_id: "chan-1", content: "Cześć, wszystko super!" },
      ],
    ],
  ]);

  const dispatched = [];
  const FluxDispatcher = {
    subscribe(type, cb) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(cb);
    },
    unsubscribe(type, cb) {
      listeners.get(type)?.delete(cb);
    },
    dispatch(event) {
      dispatched.push(event);
      if (event.type === "MESSAGE_UPDATE" && event.message) {
        const list = messages.get(event.message.channel_id) ?? [];
        const target = list.find((m) => m.id === event.message.id);
        if (target && typeof event.message.content === "string") {
          target.content = event.message.content;
        }
      }
      for (const cb of listeners.get(event.type) ?? []) {
        cb(event);
      }
    },
  };

  const semanticTokenBg = { name: "BACKGROUND_PRIMARY" };
  const colorResolver = {
    colors: { BACKGROUND_PRIMARY: semanticTokenBg },
    unsafe_rawColors: { PRIMARY_600: "#313338", BRAND_500: "#5865F2" },
    resolveSemanticColor(_theme, color) {
      return color === semanticTokenBg ? "#313338" : "#FFFFFF";
    },
  };

  const MessageStore = {
    getMessage(channelId, id) {
      return (messages.get(channelId) ?? []).find((m) => m.id === id);
    },
    getMessages(channelId) {
      return { _array: messages.get(channelId) ?? [] };
    },
  };

  const SelectedChannelStore = {
    getChannelId() {
      return "chan-1";
    },
  };

  class RowManager {
    generate(row) {
      return row;
    }
  }

  function makePatcher() {
    return {
      before(method, target, cb) {
        const orig = target[method];
        target[method] = function (...args) {
          cb(args, this);
          return orig.apply(this, args);
        };
        return () => {
          target[method] = orig;
          return true;
        };
      },
      after(method, target, cb) {
        const orig = target[method];
        target[method] = function (...args) {
          const res = orig.apply(this, args);
          return cb(args, res, this);
        };
        return () => {
          target[method] = orig;
          return true;
        };
      },
      instead(method, target, cb) {
        const orig = target[method];
        target[method] = function (...args) {
          return cb(args, orig, this);
        };
        return () => {
          target[method] = orig;
          return true;
        };
      },
    };
  }

  const registeredSections = {};
  const appliedThemes = [];
  const pluginStorage = {
    themeEnabled: true,
    selectedThemeId: "arctic-frost",
    translatorEnabled: true,
    showLangTag: false,
    translateHistory: true,
  };

  const mockReact = {
    createElement(type, props, ...children) {
      return { type, props, children };
    },
    Fragment: "Fragment",
    useState(init) {
      return [typeof init === "function" ? init() : init, () => {}];
    },
  };

  const mockVendetta = {
    plugin: { id: "backvoid-plugin", manifest, storage: pluginStorage },
    storage: { useProxy: (obj) => obj },
    patcher: makePatcher(),
    metro: {
      findByProps(...props) {
        if (props.includes("resolveSemanticColor")) return colorResolver;
        return null;
      },
      findByStoreName(name) {
        if (name === "MessageStore") return MessageStore;
        if (name === "SelectedChannelStore") return SelectedChannelStore;
        return null;
      },
      findByName(name) {
        if (name === "RowManager") return RowManager;
        return null;
      },
      common: {
        React: mockReact,
        ReactNative: {
          ScrollView: "ScrollView",
          View: "View",
          Text: "Text",
          Switch: "Switch",
          TouchableOpacity: "TouchableOpacity",
          StyleSheet: { create: (s) => s },
          NativeModules: {},
        },
        FluxDispatcher,
        clipboard: { setString() {} },
      },
    },
    ui: {
      semanticColors: colorResolver.colors,
      rawColors: colorResolver.unsafe_rawColors,
      assets: { getAssetIDByName: () => 42 },
      toasts: { showToast() {} },
      components: { Forms: {} },
    },
  };

  const prevWindow = globalThis.window;
  const prevBunny = globalThis.bunny;
  const prevFetch = globalThis.fetch;

  globalThis.window = { React: mockReact };
  globalThis.bunny = {
    ui: {
      settings: {
        registeredSections,
        registerSection(section) {
          registeredSections[section.name] = section.items;
          return () => {
            delete registeredSections[section.name];
          };
        },
      },
    },
    themes: {
      themes: {},
      applyTheme(themeObj) {
        appliedThemes.push(themeObj);
      },
    },
  };
  globalThis.fetch = async (url) => {
    const q = new URL(url).searchParams.get("q") ?? "";
    if (q.includes("Cześć")) {
      return { ok: true, async json() { return [[["Cześć, wszystko super!", q]], null, "pl"]; } };
    }
    if (q.includes("Good evening")) {
      return { ok: true, async json() { return [[["Dobry wieczór przyjaciele!", q]], null, "en"]; } };
    }
    if (q.includes("Guten Morgen")) {
      return { ok: true, async json() { return [[["Dzień dobry!", q]], null, "de"]; } };
    }
    return { ok: true, async json() { return [[[q, q]], null, "pl"]; } };
  };

  try {
    // Evaluate bundle exactly as Vendetta/Bunny/Revenge does
    const evaluator = new Function("vendetta", `return ${bundleCode}`);
    const exportsObj = evaluator(mockVendetta);
    const plugin = exportsObj.default;

    assert.equal(typeof plugin.onLoad, "function");
    assert.equal(typeof plugin.onUnload, "function");
    assert.equal(typeof plugin.settings, "function");

    // Load plugin (both winter theme + translator enabled in storage)
    plugin.onLoad();

    // 1. Settings tab "BackVoid plugin" registered in Discord Settings
    assert.ok(Array.isArray(registeredSections.BackVoid));
    assert.equal(registeredSections.BackVoid[0].title(), "BackVoid plugin");
    const renderedTree = registeredSections.BackVoid[0].render();
    assert.equal(renderedTree.type, plugin.settings);

    // 2. Winter theme "Arktyczny Mróz" applied to semantic + raw colors
    assert.equal(colorResolver.resolveSemanticColor("dark", semanticTokenBg), "#0B1622");
    assert.equal(colorResolver.unsafe_rawColors.PRIMARY_600, "#0B1622");
    assert.equal(appliedThemes.length, 1);

    // 3. Existing foreign message translated & physically replaced; Polish message untouched
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(MessageStore.getMessage("chan-1", "m1").content, "Dobry wieczór przyjaciele!");
    assert.equal(MessageStore.getMessage("chan-1", "m2").content, "Cześć, wszystko super!");

    // 4. New incoming German message via MESSAGE_CREATE translated & physically replaced
    const newMsg = { id: "m3", channel_id: "chan-1", content: "Guten Morgen!" };
    messages.get("chan-1").push(newMsg);
    FluxDispatcher.dispatch({ type: "MESSAGE_CREATE", message: newMsg });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(MessageStore.getMessage("chan-1", "m3").content, "Dzień dobry!");

    // 5. Render Settings UI component without error
    const settingsTree = plugin.settings();
    assert.equal(settingsTree.type, "ScrollView");

    // 6. Unload plugin -> restores settings tab, original colors, AND original message texts!
    plugin.onUnload();
    assert.equal(registeredSections.BackVoid, undefined);
    assert.equal(colorResolver.resolveSemanticColor("dark", semanticTokenBg), "#313338");
    assert.equal(colorResolver.unsafe_rawColors.PRIMARY_600, "#313338");
    assert.equal(MessageStore.getMessage("chan-1", "m1").content, "Good evening friends!");
    assert.equal(MessageStore.getMessage("chan-1", "m3").content, "Guten Morgen!");
  } finally {
    globalThis.window = prevWindow;
    globalThis.bunny = prevBunny;
    globalThis.fetch = prevFetch;
  }
});
