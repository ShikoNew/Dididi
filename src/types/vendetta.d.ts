declare module "react" {
  export function createElement(type: any, props?: any, ...children: any[]): any;
  export const Fragment: any;
  export function useState<T>(initial: T | (() => T)): [T, (v: T | ((prev: T) => T)) => void];
  export function useEffect(effect: () => void | (() => void), deps?: any[]): void;
  export function useCallback<T extends (...args: any[]) => any>(fn: T, deps: any[]): T;
  export function useMemo<T>(factory: () => T, deps: any[]): T;
  export function useRef<T>(initial: T): { current: T };
  export type ComponentType<P = any> = (props: P) => any;
  export type ReactNode = any;
  const React: any;
  export default React;
}

declare module "@vendetta" {
  export const plugin: {
    id: string;
    manifest: Record<string, any>;
    storage: Record<string, any>;
  };
  export const metro: typeof import("@vendetta/metro");
  export const patcher: typeof import("@vendetta/patcher");
  export const storage: typeof import("@vendetta/storage");
  export const ui: typeof import("@vendetta/ui");
  export const themes: any;
  export const logger: {
    log: (...args: any[]) => void;
    warn: (...args: any[]) => void;
    error: (...args: any[]) => void;
    info: (...args: any[]) => void;
  };
}

declare module "@vendetta/plugin" {
  export const id: string;
  export const manifest: Record<string, any>;
  export const storage: Record<string, any>;
}

declare module "@vendetta/storage" {
  export function useProxy<T extends Record<string, any>>(target: T): T;
}

declare module "@vendetta/metro" {
  export function find(filter: (m: any) => boolean): any;
  export function findAll(filter: (m: any) => boolean): any[];
  export function findByProps(...props: string[]): any;
  export function findByPropsAll(...props: string[]): any[];
  export function findByName(name: string, defaultExp?: boolean): any;
  export function findByStoreName(name: string): any;
  export const common: {
    React: typeof import("react");
    ReactNative: any;
    FluxDispatcher: {
      dispatch: (event: any) => void;
      subscribe: (type: string, callback: (event: any) => void) => void;
      unsubscribe: (type: string, callback: (event: any) => void) => void;
    };
    clipboard?: {
      setString: (text: string) => void;
    };
    [key: string]: any;
  };
}

declare module "@vendetta/metro/common" {
  export const React: typeof import("react");
  export const ReactNative: any;
  export const FluxDispatcher: {
    dispatch: (event: any) => void;
    subscribe: (type: string, callback: (event: any) => void) => void;
    unsubscribe: (type: string, callback: (event: any) => void) => void;
  };
  export const clipboard: {
    setString: (text: string) => void;
  };
}

declare module "@vendetta/patcher" {
  export function before(
    method: string,
    target: any,
    callback: (args: any[], self: any) => any
  ): () => boolean;
  export function after(
    method: string,
    target: any,
    callback: (args: any[], res: any, self: any) => any
  ): () => boolean;
  export function instead(
    method: string,
    target: any,
    callback: (args: any[], orig: (...args: any[]) => any, self: any) => any
  ): () => boolean;
}

declare module "@vendetta/ui" {
  export const components: typeof import("@vendetta/ui/components");
  export const assets: typeof import("@vendetta/ui/assets");
  export const toasts: typeof import("@vendetta/ui/toasts");
  export const semanticColors: Record<string, any>;
  export const rawColors: Record<string, string>;
}

declare module "@vendetta/ui/components" {
  export const Forms: Record<string, any>;
  export const General: Record<string, any>;
  export const ErrorBoundary: any;
  export const Search: any;
}

declare module "@vendetta/ui/assets" {
  export function getAssetIDByName(name: string): number | undefined;
  export function getAssetByName(name: string): any;
}

declare module "@vendetta/ui/toasts" {
  export function showToast(content: string, source?: number): void;
}
