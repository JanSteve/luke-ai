import { WebPlatform } from "./web";
import { TauriPlatform } from "./tauri";

export interface PlatformCapabilities {
  notifications: {
    send(title: string, body: string): Promise<void>;
  };
  clipboard: {
    writeText(text: string): Promise<void>;
    readText(): Promise<string>;
  };
  storage: {
    setItem(key: string, value: string): Promise<void>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<void>;
  };
  window: {
    minimize(): Promise<void>;
    maximize(): Promise<void>;
    close(): Promise<void>;
    isNative(): boolean;
    getPlatformName(): string;
  };
}

// Detection for Tauri runtime
export const isTauri = typeof window !== "undefined" && ("__TAURI__" in window || "__TAURI_INTERNALS__" in window);

export const platform: PlatformCapabilities = isTauri ? TauriPlatform : WebPlatform;
