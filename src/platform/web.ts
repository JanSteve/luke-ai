import { PlatformCapabilities } from "./index";

export const WebPlatform: PlatformCapabilities = {
  notifications: {
    async send(title: string, body: string) {
      if (typeof window === "undefined" || !("Notification" in window)) {
        console.log(`[Web Notification Mock]: ${title} - ${body}`);
        return;
      }
      
      if (Notification.permission === "granted") {
        new Notification(title, { body });
      } else if (Notification.permission !== "denied") {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          new Notification(title, { body });
        }
      }
    }
  },
  clipboard: {
    async writeText(text: string) {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      } else {
        console.warn("Clipboard API not available on web client.");
      }
    },
    async readText() {
      if (navigator.clipboard) {
        return await navigator.clipboard.readText();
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
      console.warn("Window minimization is not supported in standard browsers.");
    },
    async maximize() {
      console.warn("Window maximization is not supported in standard browsers.");
    },
    async close() {
      window.close();
    },
    isNative() {
      return false;
    },
    getPlatformName() {
      const userAgent = navigator.userAgent.toLowerCase();
      if (userAgent.indexOf("mac") !== -1) return "macOS";
      if (userAgent.indexOf("win") !== -1) return "Windows";
      if (userAgent.indexOf("android") !== -1) return "Android";
      if (userAgent.indexOf("iphone") !== -1 || userAgent.indexOf("ipad") !== -1) return "iOS";
      return "Web";
    }
  }
};
