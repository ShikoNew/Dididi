import { findByName, findByStoreName } from "@vendetta/metro";
import { FluxDispatcher } from "@vendetta/metro/common";
import { before } from "@vendetta/patcher";
import { getStorage } from "../storage";
import {
  createTranslateService,
  shouldSkipTranslation,
  TranslateService,
} from "./translateService";

export interface MessageLike {
  id: string;
  channel_id: string;
  guild_id?: string;
  content?: string;
}

export interface MessageTranslatorDeps {
  dispatcher: {
    subscribe: (type: string, cb: (event: any) => void) => void;
    unsubscribe: (type: string, cb: (event: any) => void) => void;
    dispatch: (event: any) => void;
  };
  messageStore?: {
    getMessage?: (channelId: string, messageId: string) => any;
    getMessages?: (channelId: string) => any;
  };
  selectedChannelStore?: {
    getChannelId?: () => string | null | undefined;
  };
  rowManager?: {
    prototype?: {
      generate?: (...args: any[]) => any;
    };
  };
  patchBefore?: typeof before;
  translateService: TranslateService;
  getOptions: () => {
    translatorEnabled: boolean;
    showLangTag: boolean;
    translateHistory: boolean;
  };
}

export interface MessageTranslatorController {
  enable(): void;
  disable(): void;
  isEnabled(): boolean;
  refreshFormatting(): void;
  clearCacheAndRescan(): void;
  getStats(): { cached: number; translatedCount: number; activeReplaced: number };
}

interface StoredOriginal {
  channelId: string;
  guildId?: string;
  content: string;
}

interface AppliedEntry {
  translated: string;
  sourceLang: string;
}

function formatTranslatedText(translated: string, sourceLang: string, showLangTag: boolean): string {
  if (!showLangTag) return translated;
  const tag = sourceLang && sourceLang !== "auto" && sourceLang !== "unknown"
    ? sourceLang.toUpperCase()
    : "AUTO";
  return `${translated} *(${tag} → PL)*`;
}

function extractMessagesArray(collection: any): MessageLike[] {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (Array.isArray(collection._array)) return collection._array;
  if (typeof collection.toArray === "function") {
    try {
      const arr = collection.toArray();
      if (Array.isArray(arr)) return arr;
    } catch {
      // Ignore
    }
  }
  return [];
}

export function createMessageTranslator(deps: MessageTranslatorDeps): MessageTranslatorController {
  let enabled = false;
  let unpatchRowManager: (() => void) | null = null;

  const originalById = new Map<string, StoredOriginal>();
  const appliedById = new Map<string, AppliedEntry>();
  const internalDispatchIds = new Set<string>();
  const processingIds = new Set<string>();

  function dispatchLocalContentUpdate(
    channelId: string,
    messageId: string,
    guildId: string | undefined,
    content: string
  ) {
    // Only dispatch if message is still known to MessageStore (when store is available)
    if (deps.messageStore?.getMessage) {
      const existing = deps.messageStore.getMessage(channelId, messageId);
      if (!existing) return;
      if (existing.content === content) return;
    }

    internalDispatchIds.add(messageId);
    try {
      const payload: Record<string, any> = {
        id: messageId,
        channel_id: channelId,
        content,
      };
      if (guildId) payload.guild_id = guildId;

      deps.dispatcher.dispatch({
        type: "MESSAGE_UPDATE",
        message: payload,
      });
    } catch {
      // Never crash chat rendering if Discord rejects an edge-case update
    } finally {
      internalDispatchIds.delete(messageId);
    }
  }

  async function processMessage(msg: MessageLike | null | undefined) {
    if (!enabled || !msg || !msg.id || !msg.channel_id) return;
    const rawContent = msg.content;
    if (typeof rawContent !== "string" || shouldSkipTranslation(rawContent)) return;

    // Avoid duplicate work if already translated for the same original text
    const existingOriginal = originalById.get(msg.id);
    if (existingOriginal && appliedById.has(msg.id)) {
      const applied = appliedById.get(msg.id)!;
      const desired = formatTranslatedText(
        applied.translated,
        applied.sourceLang,
        deps.getOptions().showLangTag
      );
      if (rawContent === desired) return;
    }

    if (processingIds.has(msg.id)) return;
    processingIds.add(msg.id);

    const sourceContent = existingOriginal?.content ?? rawContent;
    if (!existingOriginal) {
      originalById.set(msg.id, {
        channelId: msg.channel_id,
        guildId: msg.guild_id,
        content: rawContent,
      });
    }

    try {
      const result = await deps.translateService.translateToPolish(sourceContent);
      // Verify translator is still enabled after async request completes
      if (!enabled || !deps.getOptions().translatorEnabled) return;

      // Verify original wasn't overwritten by a newer edit while in flight
      const latestOrig = originalById.get(msg.id);
      if (!latestOrig || latestOrig.content !== sourceContent) return;

      if (!result.changed) {
        originalById.delete(msg.id);
        appliedById.delete(msg.id);
        return;
      }

      appliedById.set(msg.id, {
        translated: result.translated,
        sourceLang: result.sourceLang,
      });

      const formatted = formatTranslatedText(
        result.translated,
        result.sourceLang,
        deps.getOptions().showLangTag
      );

      dispatchLocalContentUpdate(msg.channel_id, msg.id, msg.guild_id, formatted);
    } finally {
      processingIds.delete(msg.id);
    }
  }

  function scanChannel(channelId: string | null | undefined) {
    if (!enabled || !channelId) return;
    if (!deps.getOptions().translateHistory) return;
    if (!deps.messageStore?.getMessages) return;

    try {
      const collection = deps.messageStore.getMessages(channelId);
      const messages = extractMessagesArray(collection);
      // Translate newest messages first so visible bottom of chat updates fastest
      for (let i = messages.length - 1; i >= 0; i--) {
        void processMessage(messages[i]);
      }
    } catch {
      // Ignore transient store errors
    }
  }

  function onMessageCreate(event: any) {
    if (!enabled) return;
    const msg = event?.message;
    if (!msg) return;
    void processMessage(msg);
  }

  function onMessageUpdate(event: any) {
    if (!enabled) return;
    const msg = event?.message;
    if (!msg || !msg.id) return;
    // Ignore our own local MESSAGE_UPDATE dispatches
    if (internalDispatchIds.has(msg.id)) return;
    // Ignore non-content partial updates (e.g., embeds unfurling)
    if (typeof msg.content !== "string") return;

    // Ignore if content matches our own currently applied translation
    const existingApplied = appliedById.get(msg.id);
    if (existingApplied) {
      const currentFormatted = formatTranslatedText(
        existingApplied.translated,
        existingApplied.sourceLang,
        deps.getOptions().showLangTag
      );
      if (msg.content === currentFormatted) return;
    }

    // A user genuinely edited the message: update stored original & re-translate
    originalById.set(msg.id, {
      channelId: msg.channel_id,
      guildId: msg.guild_id,
      content: msg.content,
    });
    appliedById.delete(msg.id);
    void processMessage(msg);
  }

  function onLoadMessagesSuccess(event: any) {
    if (!enabled || !deps.getOptions().translateHistory) return;
    const messages: MessageLike[] = Array.isArray(event?.messages) ? event.messages : [];
    for (let i = 0; i < messages.length; i++) {
      void processMessage(messages[i]);
    }
  }

  function onChannelSelect(event: any) {
    if (!enabled || !deps.getOptions().translateHistory) return;
    const channelId = event?.channelId;
    if (channelId) {
      scanChannel(channelId);
    }
  }

  function installRowManagerPatch() {
    if (unpatchRowManager || !deps.patchBefore || !deps.rowManager?.prototype?.generate) return;

    try {
      const unpatch = deps.patchBefore("generate", deps.rowManager.prototype, ([row]) => {
        if (!enabled || !row || row.rowType !== 1 || !row.message) return;
        const msg = row.message as MessageLike;
        if (!msg.id || !msg.channel_id || typeof msg.content !== "string") return;

        const applied = appliedById.get(msg.id);
        if (applied) {
          const formatted = formatTranslatedText(
            applied.translated,
            applied.sourceLang,
            deps.getOptions().showLangTag
          );
          if (msg.content !== formatted) {
            row.message = { ...msg, content: formatted };
          }
          return;
        }

        // Check instant cache hit before rendering
        const cached = deps.translateService.peekCache(msg.content);
        if (cached && cached.changed) {
          if (!originalById.has(msg.id)) {
            originalById.set(msg.id, {
              channelId: msg.channel_id,
              guildId: msg.guild_id,
              content: msg.content,
            });
          }
          appliedById.set(msg.id, {
            translated: cached.translated,
            sourceLang: cached.sourceLang,
          });
          const formatted = formatTranslatedText(
            cached.translated,
            cached.sourceLang,
            deps.getOptions().showLangTag
          );
          row.message = { ...msg, content: formatted };
        } else if (!cached && deps.getOptions().translateHistory && !shouldSkipTranslation(msg.content)) {
          void processMessage(msg);
        }
      });

      unpatchRowManager = () => {
        try {
          unpatch();
        } catch {
          // Ignore
        }
      };
    } catch {
      // RowManager signature differs on this build; Flux path still handles everything
    }
  }

  function restoreAllOriginals() {
    for (const [messageId, orig] of originalById.entries()) {
      if (appliedById.has(messageId)) {
        dispatchLocalContentUpdate(orig.channelId, messageId, orig.guildId, orig.content);
      }
    }
    originalById.clear();
    appliedById.clear();
    processingIds.clear();
  }

  return {
    enable() {
      if (enabled) return;
      enabled = true;

      deps.dispatcher.subscribe("MESSAGE_CREATE", onMessageCreate);
      deps.dispatcher.subscribe("MESSAGE_UPDATE", onMessageUpdate);
      deps.dispatcher.subscribe("LOAD_MESSAGES_SUCCESS", onLoadMessagesSuccess);
      deps.dispatcher.subscribe("CHANNEL_SELECT", onChannelSelect);
      installRowManagerPatch();

      const activeChannelId = deps.selectedChannelStore?.getChannelId?.();
      if (activeChannelId) {
        scanChannel(activeChannelId);
      }
    },

    disable() {
      if (!enabled) return;
      enabled = false;

      deps.dispatcher.unsubscribe("MESSAGE_CREATE", onMessageCreate);
      deps.dispatcher.unsubscribe("MESSAGE_UPDATE", onMessageUpdate);
      deps.dispatcher.unsubscribe("LOAD_MESSAGES_SUCCESS", onLoadMessagesSuccess);
      deps.dispatcher.unsubscribe("CHANNEL_SELECT", onChannelSelect);

      if (unpatchRowManager) {
        unpatchRowManager();
        unpatchRowManager = null;
      }

      restoreAllOriginals();
    },

    isEnabled() {
      return enabled;
    },

    refreshFormatting() {
      if (!enabled) return;
      const showTag = deps.getOptions().showLangTag;
      for (const [messageId, applied] of appliedById.entries()) {
        const orig = originalById.get(messageId);
        if (!orig) continue;
        const formatted = formatTranslatedText(applied.translated, applied.sourceLang, showTag);
        dispatchLocalContentUpdate(orig.channelId, messageId, orig.guildId, formatted);
      }
    },

    clearCacheAndRescan() {
      deps.translateService.clearCache();
      if (enabled) {
        restoreAllOriginals();
        const activeChannelId = deps.selectedChannelStore?.getChannelId?.();
        if (activeChannelId) {
          scanChannel(activeChannelId);
        }
      }
    },

    getStats() {
      const svcStats = deps.translateService.getStats();
      return {
        cached: svcStats.cached,
        translatedCount: svcStats.translatedCount,
        activeReplaced: appliedById.size,
      };
    },
  };
}

let singletonTranslator: MessageTranslatorController | null = null;

export function getMessageTranslator(): MessageTranslatorController {
  if (singletonTranslator) return singletonTranslator;

  const messageStore = findByStoreName("MessageStore");
  const selectedChannelStore = findByStoreName("SelectedChannelStore");
  const rowManager = findByName("RowManager");
  const translateService = createTranslateService();

  singletonTranslator = createMessageTranslator({
    dispatcher: FluxDispatcher,
    messageStore,
    selectedChannelStore,
    rowManager,
    patchBefore: before,
    translateService,
    getOptions: () => {
      const cfg = getStorage();
      return {
        translatorEnabled: Boolean(cfg.translatorEnabled),
        showLangTag: Boolean(cfg.showLangTag),
        translateHistory: Boolean(cfg.translateHistory),
      };
    },
  });

  return singletonTranslator;
}
