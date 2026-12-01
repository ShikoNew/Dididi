export interface TranslationResult {
  original: string;
  translated: string;
  sourceLang: string;
  changed: boolean;
}

export interface TranslateServiceOptions {
  fetchImpl?: typeof fetch;
  maxCacheSize?: number;
  maxConcurrent?: number;
  targetLang?: string;
}

export interface ProtectedText {
  masked: string;
  tokens: string[];
}

// Match Discord syntax that must remain untouched during translation:
// 1. Fenced code blocks ```...```
// 2. Inline code `...`
// 3. URLs https://... or http://...
// 4. Custom emojis <:name:123> or <a:name:123>
// 5. Mentions / channels / roles / timestamps <@123>, <@!123>, <#123>, <@&123>, <t:123:R>
const DISCORD_PROTECTED_REGEX =
  /```[\s\S]*?```|`[^`\n]+`|https?:\/\/[^\s<>()]+|<a?:[a-zA-Z0-9_]+:\d+>|<[@#][!&]?\d+>|<t:\d+(?::[tTdDfFR])?>/g;

// Hermes-safe letter matcher covering Latin, Latin Extended, Greek, Cyrillic,
// Hebrew, Arabic, Devanagari, Thai, Hangul, Hiragana, Katakana, and CJK Ideographs.
const LETTER_REGEX =
  /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u052F\u0590-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/g;

export function protectDiscordTokens(input: string): ProtectedText {
  const tokens: string[] = [];
  const masked = input.replace(DISCORD_PROTECTED_REGEX, (match) => {
    const idx = tokens.length;
    tokens.push(match);
    return `BVTOK${idx}END`;
  });
  return { masked, tokens };
}

export function restoreDiscordTokens(text: string, tokens: string[]): string {
  if (tokens.length === 0) return text;
  return text.replace(/BVTOK\s*(\d+)\s*END/gi, (full, idxStr) => {
    const idx = Number(idxStr);
    return Number.isInteger(idx) && idx >= 0 && idx < tokens.length ? tokens[idx] : full;
  });
}

export function shouldSkipTranslation(rawText: string): boolean {
  if (!rawText || typeof rawText !== "string") return true;
  const trimmed = rawText.trim();
  if (trimmed.length < 2) return true;

  // Strip protected Discord tokens before checking whether translatable prose remains
  const stripped = trimmed.replace(DISCORD_PROTECTED_REGEX, " ").trim();
  if (stripped.length < 2) return true;

  const letters = stripped.match(LETTER_REGEX);
  if (!letters || letters.length < 2) return true;

  return false;
}

function isPolishLangCode(lang: string | null | undefined): boolean {
  if (!lang) return false;
  const normalized = lang.toLowerCase().trim();
  return normalized === "pl" || normalized.startsWith("pl-") || normalized.startsWith("pl_");
}

function normalizeForCompare(str: string): string {
  return str.replace(/\s+/g, " ").trim().toLowerCase();
}

export function createTranslateService(options: TranslateServiceOptions = {}) {
  const fetchFn = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const maxCacheSize = options.maxCacheSize ?? 2000;
  const maxConcurrent = options.maxConcurrent ?? 4;
  const targetLang = options.targetLang ?? "pl";

  const cache = new Map<string, TranslationResult>();
  const inFlight = new Map<string, Promise<TranslationResult>>();
  const queue: Array<() => void> = [];
  let activeRequests = 0;
  let translatedCount = 0;

  function acquireSlot(): Promise<void> {
    if (activeRequests < maxConcurrent) {
      activeRequests++;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      queue.push(() => {
        activeRequests++;
        resolve();
      });
    });
  }

  function releaseSlot() {
    activeRequests = Math.max(0, activeRequests - 1);
    const next = queue.shift();
    if (next) next();
  }

  function getCached(text: string): TranslationResult | undefined {
    const hit = cache.get(text);
    if (!hit) return undefined;
    // Refresh LRU position
    cache.delete(text);
    cache.set(text, hit);
    return hit;
  }

  function setCached(text: string, value: TranslationResult) {
    if (cache.has(text)) {
      cache.delete(text);
    } else if (cache.size >= maxCacheSize) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(text, value);
  }

  async function translateViaGoogle(maskedText: string): Promise<{ text: string; lang: string }> {
    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=` +
      encodeURIComponent(maskedText);

    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      throw new Error(`Google Translate HTTP ${res.status}`);
    }

    const data: any = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error("Unexpected Google Translate payload");
    }

    const translated = data[0]
      .map((segment: any) => (Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : ""))
      .join("");

    const detectedLang =
      (typeof data[2] === "string" && data[2]) ||
      (Array.isArray(data[8]?.[0]) && typeof data[8][0][0] === "string" ? data[8][0][0] : "unknown");

    return {
      text: translated,
      lang: detectedLang.toLowerCase(),
    };
  }

  async function translateViaMyMemory(maskedText: string): Promise<{ text: string; lang: string }> {
    const url =
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(maskedText)}&langpair=Autodetect|${encodeURIComponent(targetLang)}`;

    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      throw new Error(`MyMemory HTTP ${res.status}`);
    }

    const data: any = await res.json();
    const translated = data?.responseData?.translatedText;
    if (typeof translated !== "string" || !translated) {
      throw new Error("Unexpected MyMemory payload");
    }

    const detectedLang =
      (typeof data?.responseData?.detectedLanguage === "string" &&
        data.responseData.detectedLanguage) ||
      "auto";

    return {
      text: translated,
      lang: detectedLang.toLowerCase(),
    };
  }

  async function translateToPolish(rawText: string): Promise<TranslationResult> {
    if (shouldSkipTranslation(rawText)) {
      return {
        original: rawText,
        translated: rawText,
        sourceLang: "pl",
        changed: false,
      };
    }

    const cached = getCached(rawText);
    if (cached) return cached;

    const existingPromise = inFlight.get(rawText);
    if (existingPromise) return existingPromise;

    const task = (async (): Promise<TranslationResult> => {
      await acquireSlot();
      try {
        const { masked, tokens } = protectDiscordTokens(rawText);

        let providerRes: { text: string; lang: string };
        try {
          providerRes = await translateViaGoogle(masked);
        } catch {
          providerRes = await translateViaMyMemory(masked);
        }

        if (isPolishLangCode(providerRes.lang)) {
          const result: TranslationResult = {
            original: rawText,
            translated: rawText,
            sourceLang: "pl",
            changed: false,
          };
          setCached(rawText, result);
          return result;
        }

        const restored = restoreDiscordTokens(providerRes.text, tokens);
        const changed =
          restored.trim().length > 0 &&
          normalizeForCompare(restored) !== normalizeForCompare(rawText);

        const result: TranslationResult = {
          original: rawText,
          translated: changed ? restored : rawText,
          sourceLang: providerRes.lang || "auto",
          changed,
        };

        if (changed) {
          translatedCount++;
        }

        setCached(rawText, result);
        return result;
      } catch {
        // Network/API failure: fail gracefully without altering or caching permanently
        return {
          original: rawText,
          translated: rawText,
          sourceLang: "unknown",
          changed: false,
        };
      } finally {
        releaseSlot();
        inFlight.delete(rawText);
      }
    })();

    inFlight.set(rawText, task);
    return task;
  }

  return {
    translateToPolish,
    peekCache(rawText: string): TranslationResult | undefined {
      return getCached(rawText);
    },
    clearCache() {
      cache.clear();
      translatedCount = 0;
    },
    getStats() {
      return {
        cached: cache.size,
        translatedCount,
      };
    },
  };
}

export type TranslateService = ReturnType<typeof createTranslateService>;
