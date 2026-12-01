import React, { ComponentType } from "react";
import { getAssetIDByName } from "@vendetta/ui/assets";

export interface SettingsApiLike {
  registerSection?: (section: {
    name: string;
    items: Array<{
      key: string;
      title: () => string;
      icon?: any;
      render: any;
      usePredicate?: () => boolean;
    }>;
  }) => (() => void) | void;
  registeredSections?: Record<string, Array<{ render?: any }>>;
}

function expectsLazyModule(settingsApi: SettingsApiLike): boolean {
  try {
    const sections = settingsApi.registeredSections;
    if (!sections || typeof sections !== "object") return false;
    for (const items of Object.values(sections)) {
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (typeof item?.render === "function") {
          const src = Function.prototype.toString.call(item.render);
          if (src.includes("import(") || src.includes(".then(") || src.includes("Promise")) {
            return true;
          }
          return false;
        }
      }
    }
  } catch {
    // Default to standard component wrapper
  }
  return false;
}

export function registerBackVoidSettingsTab(
  SettingsComponent: ComponentType,
  customSettingsApi?: SettingsApiLike
): () => void {
  const g = globalThis as any;
  const settingsApi: SettingsApiLike | undefined =
    customSettingsApi ??
    g.bunny?.ui?.settings ??
    g.revenge?.ui?.settings ??
    g.kettu?.ui?.settings ??
    g.vendetta?.ui?.settings;

  if (!settingsApi || typeof settingsApi.registerSection !== "function") {
    return () => {};
  }

  let icon: any;
  try {
    icon =
      getAssetIDByName("SettingsIcon") ??
      getAssetIDByName("ic_cog_24px") ??
      getAssetIDByName("ic_theme_24px");
  } catch {
    icon = undefined;
  }

  const renderProp = expectsLazyModule(settingsApi)
    ? () => Promise.resolve({ default: SettingsComponent })
    : () => React.createElement(SettingsComponent);

  try {
    const unregister = settingsApi.registerSection({
      name: "BackVoid",
      items: [
        {
          key: "BACKVOID_PLUGIN",
          title: () => "BackVoid plugin",
          icon,
          render: renderProp,
          usePredicate: () => true,
        },
      ],
    });

    if (typeof unregister === "function") {
      return () => {
        try {
          unregister();
        } catch {
          // Ignore cleanup errors
        }
      };
    }

    return () => {
      try {
        if (settingsApi.registeredSections && "BackVoid" in settingsApi.registeredSections) {
          delete settingsApi.registeredSections["BackVoid"];
        }
      } catch {
        // Ignore
      }
    };
  } catch {
    return () => {};
  }
}
