import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User
} from "./services/firebase";
import { platform, isTauri } from "./platform";
import { APIService, Citation, GeneratedAsset } from "./services/api";

// ====================================================
// APPLICATION SYSTEM STATE
// ====================================================
interface AppState {
  user: User | null;
  isGuest: boolean;
  currentRoute: string;
  isSidebarCollapsed: boolean;
  telemetryLatency: number;
  chatHistory: Array<{ sender: string; content: string }>;
}

const state: AppState = {
  user: null,
  isGuest: false,
  currentRoute: "marketing",
  isSidebarCollapsed: false,
  telemetryLatency: 0,
  chatHistory: []
};

// ====================================================
// DOM ELEMENTS REFERENCE
// ====================================================
const DOM = {
  startupOverlay: document.getElementById("startup-overlay") as HTMLDivElement,
  authOverlay: document.getElementById("auth-overlay") as HTMLDivElement,
  btnGoogleLogin: document.getElementById("btn-google-login") as HTMLButtonElement,
  btnGuestLogin: document.getElementById("btn-guest-login") as HTMLButtonElement,
  btnAuthBack: document.getElementById("btn-auth-back") as HTMLButtonElement,
  btnSignout: document.getElementById("btn-signout") as HTMLButtonElement,
  btnNavSignin: document.getElementById("btn-nav-signin") as HTMLButtonElement,
  btnHeroStart: document.getElementById("btn-hero-start") as HTMLButtonElement,
  
  // Platform aware elements
  clientPlatformBadge: document.getElementById("client-platform-badge") as HTMLSpanElement,
  detectedPlatformInfo: document.getElementById("detected-platform-info") as HTMLDivElement,
  btnDownloadLabel: document.getElementById("btn-download-label") as HTMLSpanElement,
  btnPrimaryDownload: document.getElementById("btn-primary-download") as HTMLButtonElement,
  
  // Containers
  appContainer: document.getElementById("app") as HTMLDivElement,
  marketingContainer: document.getElementById("marketing-container") as HTMLDivElement,
  marketingNav: document.getElementById("marketing-nav") as HTMLElement,
  
  // Navigation
  navItems: document.querySelectorAll(".nav-item"),
  sidebarToggleBtn: document.getElementById("sidebar-toggle-btn") as HTMLButtonElement,
  sidebarExpandBtn: document.getElementById("sidebar-expand-btn") as HTMLButtonElement,
  sidebar: document.querySelector(".sidebar") as HTMLElement,
  
  // User Profile
  userAvatar: document.getElementById("user-avatar") as HTMLImageElement,
  userName: document.getElementById("user-name") as HTMLDivElement,
  userStatusLabel: document.getElementById("user-status-label") as HTMLSpanElement,
  
  // Telemetry
  metricLatency: document.getElementById("metric-latency") as HTMLSpanElement,
  
  // Views
  views: document.querySelectorAll(".view-container"),
  
  // Home elements
  homeGreetingTitle: document.getElementById("home-greeting-title") as HTMLHeadingElement,
  homeTextarea: document.getElementById("home-textarea") as HTMLTextAreaElement,
  homeSendBtn: document.getElementById("home-send-btn") as HTMLButtonElement,
  
  // Chat elements
  chatTextarea: document.getElementById("chat-textarea") as HTMLTextAreaElement,
  chatSendBtn: document.getElementById("chat-send-btn") as HTMLButtonElement,
  chatHistory: document.getElementById("chat-history") as HTMLDivElement,
  
  // Quick Actions
  actionChips: document.querySelectorAll(".action-chip")
};

// ====================================================
// TIMING & TELEMETRY HELPER
// ====================================================
function updateTelemetry(ms: number) {
  state.telemetryLatency = ms;
  if (DOM.metricLatency) {
    DOM.metricLatency.textContent = `${ms} ms`;
  }
}

// ====================================================
// PLATFORM DETECTION & SETUP
// ====================================================
function setupPlatformIdentity() {
  const currentOS = platform.window.getPlatformName();
  
  if (DOM.clientPlatformBadge) {
    DOM.clientPlatformBadge.textContent = isTauri ? `LUKE ${currentOS}` : "LUKE Web Session";
  }
  
  if (DOM.detectedPlatformInfo && DOM.btnDownloadLabel) {
    if (currentOS === "macOS") {
      DOM.detectedPlatformInfo.textContent = "Detected System: macOS (Apple Silicon / Intel)";
      DOM.btnDownloadLabel.textContent = "Download for macOS";
    } else if (currentOS === "Windows") {
      DOM.detectedPlatformInfo.textContent = "Detected System: Windows (x64)";
      DOM.btnDownloadLabel.textContent = "Download for Windows";
    } else if (currentOS === "Android" || currentOS === "iOS") {
      DOM.detectedPlatformInfo.textContent = `Detected Mobile: ${currentOS}`;
      DOM.btnDownloadLabel.textContent = `Download on App Store`;
    } else {
      DOM.detectedPlatformInfo.textContent = "System: Cross-Platform Web Client";
      DOM.btnDownloadLabel.textContent = "Download Desktop App";
    }
  }

  if (DOM.btnPrimaryDownload) {
    DOM.btnPrimaryDownload.addEventListener("click", () => {
      platform.notifications.send("LUKE Download", `Initiated installer build download for ${currentOS}.`);
      alert(`LUKE Client Download initiated for ${currentOS} (Scaffolding package v0.1.0).`);
    });
  }
}

// ====================================================
// STARTUP SEQUENCE CONTROLLER
// ====================================================
function runStartupSequence() {
  setTimeout(() => {
    DOM.startupOverlay.classList.add("hidden");
    
    if (isTauri) {
      onAuthStateChanged(auth, (user) => {
        if (user) {
          handleUserAuthenticated(user);
        } else {
          DOM.authOverlay.classList.remove("hidden");
        }
      });
    } else {
      onAuthStateChanged(auth, (user) => {
        if (user) {
          handleUserAuthenticated(user);
        } else {
          const hash = getRouteFromHash() || "marketing";
          navigateToRoute(hash);
        }
      });
    }
  }, 1500);
}

// ====================================================
// AUTHENTICATION FLOW MANAGERS
// ====================================================
function handleUserAuthenticated(user: User) {
  state.user = user;
  state.isGuest = false;
  
  if (DOM.userAvatar && user.photoURL) {
    DOM.userAvatar.src = user.photoURL;
  }
  if (DOM.userName) {
    DOM.userName.textContent = user.displayName || "LUKE User";
  }
  if (DOM.userStatusLabel) {
    DOM.userStatusLabel.textContent = "Verified Account";
  }
  
  updateHomeGreeting(user.displayName || "User");
  
  DOM.marketingContainer.classList.add("hidden");
  DOM.marketingNav.classList.add("hidden");
  DOM.authOverlay.classList.add("hidden");
  DOM.appContainer.classList.remove("hidden");
  
  navigateToRoute(getRouteFromHash() === "marketing" || getRouteFromHash() === "download" ? "home" : (getRouteFromHash() || "home"));
}

function handleGuestMode() {
  state.user = null;
  state.isGuest = true;
  
  if (DOM.userAvatar) {
    DOM.userAvatar.src = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="%2364748b"><rect width="32" height="32"/><text y="22" x="8" fill="white" font-family="sans-serif" font-weight="bold" font-size="18">G</text></svg>`;
  }
  if (DOM.userName) {
    DOM.userName.textContent = "Guest User";
  }
  if (DOM.userStatusLabel) {
    DOM.userStatusLabel.textContent = "Guest Session";
  }
  
  updateHomeGreeting("");
  
  DOM.marketingContainer.classList.add("hidden");
  DOM.marketingNav.classList.add("hidden");
  DOM.authOverlay.classList.add("hidden");
  DOM.appContainer.classList.remove("hidden");
  
  navigateToRoute("home");
}

function updateHomeGreeting(name: string) {
  if (DOM.homeGreetingTitle) {
    const hours = new Date().getHours();
    let timeOfDay = "Good morning";
    if (hours >= 12 && hours < 17) {
      timeOfDay = "Good afternoon";
    } else if (hours >= 17) {
      timeOfDay = "Good evening";
    }
    DOM.homeGreetingTitle.textContent = name ? `${timeOfDay}, ${name.split(" ")[0]}` : timeOfDay;
  }
}

// ====================================================
// NAVIGATION & ROUTING ENGINE
// ====================================================
function navigateToRoute(route: string) {
  state.currentRoute = route;
  
  if (route === "marketing" || route === "download" || !route) {
    const activeRoute = route || "marketing";
    DOM.appContainer.classList.add("hidden");
    DOM.marketingContainer.classList.remove("hidden");
    DOM.marketingNav.classList.remove("hidden");
    
    const heroSec = document.getElementById("marketing-hero");
    const problemSec = document.getElementById("marketing-problem");
    const pricingSec = document.getElementById("marketing-pricing");
    const downloadSec = document.getElementById("marketing-download");
    
    if (activeRoute === "marketing") {
      if (heroSec) heroSec.classList.remove("hidden");
      if (problemSec) problemSec.classList.remove("hidden");
      if (pricingSec) pricingSec.classList.remove("hidden");
      if (downloadSec) downloadSec.classList.add("hidden");
    } else if (activeRoute === "download") {
      if (heroSec) heroSec.classList.add("hidden");
      if (problemSec) problemSec.classList.add("hidden");
      if (pricingSec) pricingSec.classList.add("hidden");
      if (downloadSec) downloadSec.classList.remove("hidden");
    }
    
    const navLinks = document.querySelectorAll(".nav-link-item");
    navLinks.forEach((link) => {
      const href = link.getAttribute("href");
      if (href === `#${activeRoute}`) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });

    if (window.location.hash !== `#${activeRoute}`) {
      window.location.hash = activeRoute;
    }
    return;
  }
  
  DOM.navItems.forEach((item) => {
    const linkRoute = item.getAttribute("data-route");
    if (linkRoute === route) {
      item.classList.add("active");
    } else {
      item.classList.remove("active");
    }
  });
  
  DOM.views.forEach((view) => {
    const viewId = view.getAttribute("id");
    if (viewId === `view-${route}`) {
      view.classList.add("active");
    } else {
      view.classList.remove("active");
    }
  });
  
  if (window.location.hash !== `#${route}`) {
    window.location.hash = route;
  }
}

function getRouteFromHash(): string {
  return window.location.hash.substring(1);
}

function setupRoutingListeners() {
  window.addEventListener("hashchange", () => {
    const route = getRouteFromHash();
    if (route) {
      navigateToRoute(route);
    }
  });
  
  DOM.navItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const route = item.getAttribute("data-route");
      if (route) {
        navigateToRoute(route);
      }
    });
  });
  
  const publicNavLinks = document.querySelectorAll(".nav-link-item");
  publicNavLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (href) {
        e.preventDefault();
        navigateToRoute(href.substring(1));
      }
    });
  });

  DOM.sidebarToggleBtn.addEventListener("click", () => {
    DOM.sidebar.classList.add("collapsed");
    DOM.sidebarExpandBtn.classList.remove("hidden");
    state.isSidebarCollapsed = true;
  });
  
  DOM.sidebarExpandBtn.addEventListener("click", () => {
    DOM.sidebar.classList.remove("collapsed");
    DOM.sidebarExpandBtn.classList.add("hidden");
    state.isSidebarCollapsed = false;
  });
}

// ====================================================
// CHAT RENDERING & STREAMS
// ====================================================
function createEmptyMessageBubble(sender: "user" | "assistant"): HTMLDivElement {
  const bubble = document.createElement("div");
  bubble.className = `message-bubble ${sender}`;
  
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = sender === "user" ? "U" : "L";
  
  const content = document.createElement("div");
  content.className = "message-content";
  
  bubble.appendChild(avatar);
  bubble.appendChild(content);
  
  DOM.chatHistory.appendChild(bubble);
  DOM.chatHistory.scrollTop = DOM.chatHistory.scrollHeight;
  return content;
}

function appendUserMessage(text: string) {
  const content = createEmptyMessageBubble("user");
  content.textContent = text;
  state.chatHistory.push({ sender: "user", content: text });
}

function simulateAgentExecution(userQuery: string) {
  const startTime = performance.now();
  
  // 1. Append user prompt
  appendUserMessage(userQuery);
  navigateToRoute("chat");
  
  // 2. Setup Activity progress card
  const activityTracker = document.querySelector(".activity-card") as HTMLElement;
  const activityList = document.querySelector(".activity-list") as HTMLDivElement;
  
  if (activityTracker && activityList) {
    activityTracker.style.display = "block";
    activityList.innerHTML = `
      <div class="activity-item running">
        <span class="material-symbols-outlined status-icon">sync</span>
        <span id="activity-status-label">Routing intent...</span>
      </div>
    `;
  }
  
  // 3. Create placeholder bubble for assistant response
  const assistantBubbleContent = createEmptyMessageBubble("assistant");
  
  // 4. Dispatch live stream request to backend server
  APIService.streamChat(
    userQuery,
    state.chatHistory.slice(0, -1), // Exclude the user prompt we just appended
    state.isGuest,
    {
      onRoute(intent: string) {
        console.log(`[API Stream]: Mapped route: ${intent}`);
      },
      onStatus(statusText: string) {
        const label = document.getElementById("activity-status-label");
        if (label) {
          label.textContent = statusText;
        }
      },
      onToken(token: string) {
        assistantBubbleContent.textContent += token;
        DOM.chatHistory.scrollTop = DOM.chatHistory.scrollHeight;
      },
      onCitations(citationsList: Citation[]) {
        // Render citations list at bottom of content
        const citContainer = document.createElement("div");
        citContainer.style.marginTop = "12px";
        citContainer.style.borderTop = "1px solid var(--border-light)";
        citContainer.style.paddingTop = "8px";
        
        const title = document.createElement("h5");
        title.textContent = "Sources cited:";
        title.style.fontSize = "0.8rem";
        title.style.color = "var(--text-title)";
        title.style.marginBottom = "4px";
        citContainer.appendChild(title);
        
        citationsList.forEach(cit => {
          const item = document.createElement("a");
          item.href = cit.url;
          item.target = "_blank";
          item.textContent = `[${cit.index}] ${cit.title}`;
          item.style.display = "block";
          item.style.fontSize = "0.78rem";
          item.style.color = "var(--color-primary-dim)";
          citContainer.appendChild(item);
        });
        
        assistantBubbleContent.appendChild(citContainer);
        DOM.chatHistory.scrollTop = DOM.chatHistory.scrollHeight;
      },
      onAsset(asset: GeneratedAsset) {
        // Render generated image asset
        const assetFrame = document.createElement("div");
        assetFrame.style.marginTop = "12px";
        assetFrame.style.borderRadius = "12px";
        assetFrame.style.border = "1px solid var(--border-medium)";
        assetFrame.style.overflow = "hidden";
        assetFrame.style.backgroundColor = "rgba(0, 0, 0, 0.2)";
        assetFrame.style.maxWidth = "320px";
        
        const img = document.createElement("img");
        img.src = asset.url;
        img.style.width = "100%";
        img.style.display = "block";
        assetFrame.appendChild(img);
        
        // Control actions
        const controlBar = document.createElement("div");
        controlBar.style.padding = "8px";
        controlBar.style.display = "flex";
        controlBar.style.justifyContent = "space-between";
        controlBar.style.borderTop = "1px solid var(--border-light)";
        
        const dlBtn = document.createElement("button");
        dlBtn.className = "control-btn";
        dlBtn.innerHTML = `<span class="material-symbols-outlined">download</span><span>Save</span>`;
        dlBtn.addEventListener("click", () => {
          const dlLink = document.createElement("a");
          dlLink.href = asset.url;
          dlLink.download = `luke-asset-${asset.id}.jpg`;
          dlLink.click();
        });
        controlBar.appendChild(dlBtn);
        
        assetFrame.appendChild(controlBar);
        assistantBubbleContent.appendChild(assetFrame);
        DOM.chatHistory.scrollTop = DOM.chatHistory.scrollHeight;
      },
      onError(errText: string) {
        assistantBubbleContent.textContent = errText;
        assistantBubbleContent.style.color = "var(--color-error)";
        if (activityTracker) {
          activityTracker.style.display = "none";
        }
      },
      onComplete() {
        // Update history cache
        state.chatHistory.push({ sender: "assistant", content: assistantBubbleContent.textContent || "" });
        
        // Log telemetry timings
        const endTime = performance.now();
        const duration = Math.round(endTime - startTime);
        updateTelemetry(duration);
        
        if (activityTracker) {
          activityTracker.style.display = "none";
        }
      }
    } as any
  );
}

function setupInteractionListeners() {
  DOM.homeSendBtn.addEventListener("click", () => {
    const query = DOM.homeTextarea.value.trim();
    if (query) {
      DOM.homeTextarea.value = "";
      simulateAgentExecution(query);
    }
  });
  
  DOM.homeTextarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      DOM.homeSendBtn.click();
    }
  });
  
  DOM.chatSendBtn.addEventListener("click", () => {
    const query = DOM.chatTextarea.value.trim();
    if (query) {
      DOM.chatTextarea.value = "";
      simulateAgentExecution(query);
    }
  });
  
  DOM.chatTextarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      DOM.chatSendBtn.click();
    }
  });
  
  DOM.actionChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const actionType = chip.getAttribute("data-action");
      if (actionType) {
        DOM.homeTextarea.value = `${actionType.toUpperCase()}: `;
        DOM.homeTextarea.focus();
      }
    });
  });
}

// ====================================================
// SYSTEM ROOT INITIATION
// ====================================================
function init() {
  setupPlatformIdentity();
  setupRoutingListeners();
  setupInteractionListeners();
  
  if (DOM.btnNavSignin) {
    DOMNavNavShowSignin(DOM.btnNavSignin);
  }
  if (DOM.btnHeroStart) {
    DOMNavNavShowSignin(DOM.btnHeroStart);
  }
  
  DOM.btnSignout.addEventListener("click", () => {
    signOut(auth).then(() => {
      state.user = null;
      state.isGuest = false;
      
      DOM.appContainer.classList.add("hidden");
      DOM.marketingContainer.classList.remove("hidden");
      DOM.marketingNav.classList.remove("hidden");
      navigateToRoute("marketing");
    });
  });
  
  if (DOM.btnAuthBack) {
    DOM.btnAuthBack.addEventListener("click", () => {
      DOM.authOverlay.classList.add("hidden");
    });
  }

  DOM.btnGoogleLogin.addEventListener("click", () => {
    signInWithPopup(auth, googleProvider)
      .then((result) => {
        handleUserAuthenticated(result.user);
      })
      .catch((error) => {
        console.error("Firebase Sign-in Popup Error:", error);
      });
  });
  
  DOM.btnGuestLogin.addEventListener("click", () => {
    handleGuestMode();
  });
  
  runStartupSequence();
}

function DOMNavNavShowSignin(element: HTMLButtonElement) {
  element.addEventListener("click", () => {
    DOM.authOverlay.classList.remove("hidden");
  });
}

window.addEventListener("DOMContentLoaded", init);
