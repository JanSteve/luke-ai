import { PlatformCapabilities } from "./index";

declare global {
  interface Window {
    __TAURI__?: any;
    __TAURI_INTERNALS__?: any;
  }
}

export const TauriPlatform: PlatformCapabilities = {
  notifications: {
    async send(title: string, body: string) {
      if (window.__TAURI__ && window.__TAURI__.notification) {
        try {
          await window.__TAURI__.notification.sendNotification({ title, body });
        } catch (e) {
          console.error("Tauri Native Notification Error:", e);
        }
      } else {
        console.log(`[Tauri Notification Mock]: ${title} - ${body}`);
      }
    }
  },
  clipboard: {
    async writeText(text: string) {
      if (window.__TAURI__ && window.__TAURI__.clipboard) {
        try {
          await window.__TAURI__.clipboard.writeText(text);
        } catch (e) {
          console.error("Tauri Native Clipboard Error:", e);
        }
      } else {
        await navigator.clipboard.writeText(text);
      }
    },
    async readText() {
      if (window.__TAURI__ && window.__TAURI__.clipboard) {
        try {
          return await window.__TAURI__.clipboard.readText();
        } catch (e) {
          console.error("Tauri Native Clipboard Read Error:", e);
        }
      }
      return "";
    }
  },
  storage: {
    async setItem(key: string, value: string) {
      window.localStorage.setItem(key, value);
    },
    async getItem(key: string) {
      return window.localStorage.getItem(key);
    },
    async removeItem(key: string) {
      window.localStorage.removeItem(key);
    }
  },
  window: {
    async minimize() {
      if (window.__TAURI__ && window.__TAURI__.window) {
        try {
          const { getCurrentWindow } = window.__TAURI__.window;
          await getCurrentWindow().minimize();
        } catch (e) {
          console.error("Tauri Window Minimize Error:", e);
        }
      }
    },
    async maximize() {
      if (window.__TAURI__ && window.__TAURI__.window) {
        try {
          const { getCurrentWindow } = window.__TAURI__.window;
          await getCurrentWindow().toggleMaximize();
        } catch (e) {
          console.error("Tauri Window Maximize Error:", e);
        }
      }
    },
    async close() {
      if (window.__TAURI__ && window.__TAURI__.window) {
        try {
          const { getCurrentWindow } = window.__TAURI__.window;
          await getCurrentWindow().close();
        } catch (e) {
          console.error("Tauri Window Close Error:", e);
        }
      } else {
        window.close();
      }
    },
    isNative() {
      return true;
    },
    getPlatformName() {
      const userAgent = navigator.userAgent.toLowerCase();
      if (userAgent.indexOf("mac") !== -1) return "macOS (Native)";
      if (userAgent.indexOf("win") !== -1) return "Windows (Native)";
      return "Native Client";
    }
  }
};
