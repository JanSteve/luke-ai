import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User
} from "./services/firebase";
import { platform, isTauri } from "./platform";

// ====================================================
// APPLICATION SYSTEM STATE
// ====================================================
interface AppState {
  user: User | null;
  isGuest: boolean;
  currentRoute: string;
  isSidebarCollapsed: boolean;
  telemetryLatency: number;
}

const state: AppState = {
  user: null,
  isGuest: false,
  currentRoute: "marketing",
  isSidebarCollapsed: false,
  telemetryLatency: 0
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
  
  // Update header workspace indicator badge
  if (DOM.clientPlatformBadge) {
    DOM.clientPlatformBadge.textContent = isTauri ? `LUKE ${currentOS}` : "LUKE Web Session";
  }
  
  // Customize Download Route recommendations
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

  // Bind main download button handler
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
    
    // Evaluate if running inside native Tauri shell
    if (isTauri) {
      // Tauri app skips public landing website by default, going straight to auth
      onAuthStateChanged(auth, (user) => {
        if (user) {
          handleUserAuthenticated(user);
        } else {
          DOM.authOverlay.classList.remove("hidden");
        }
      });
    } else {
      // Web target runs full SaaS onboarding (Marketing Landing -> Auth -> Workspace)
      onAuthStateChanged(auth, (user) => {
        if (user) {
          handleUserAuthenticated(user);
        } else {
          // Stay on marketing routes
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
  
  // Update Profile UI
  if (DOM.userAvatar && user.photoURL) {
    DOM.userAvatar.src = user.photoURL;
  }
  if (DOM.userName) {
    DOM.userName.textContent = user.displayName || "LUKE User";
  }
  if (DOM.userStatusLabel) {
    DOM.userStatusLabel.textContent = "Verified Account";
  }
  
  // Personalize Home View Welcome Header
  updateHomeGreeting(user.displayName || "User");
  
  // Hide marketing website and login screen
  DOM.marketingContainer.classList.add("hidden");
  DOM.marketingNav.classList.add("hidden");
  DOM.authOverlay.classList.add("hidden");
  
  // Show workspace container
  DOM.appContainer.classList.remove("hidden");
  
  // Route to workspace home
  navigateToRoute(getRouteFromHash() === "marketing" || getRouteFromHash() === "download" ? "home" : (getRouteFromHash() || "home"));
}

function handleGuestMode() {
  state.user = null;
  state.isGuest = true;
  
  // Set guest profile
  if (DOM.userAvatar) {
    DOM.userAvatar.src = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="%2364748b"><rect width="32" height="32"/><text y="22" x="8" fill="white" font-family="sans-serif" font-weight="bold" font-size="18">G</text></svg>`;
  }
  if (DOM.userName) {
    DOM.userName.textContent = "Guest User";
  }
  if (DOM.userStatusLabel) {
    DOM.userStatusLabel.textContent = "Guest Session";
  }
  
  // Update Welcome Greeting
  updateHomeGreeting("");
  
  // Hide marketing website and login screen
  DOM.marketingContainer.classList.add("hidden");
  DOM.marketingNav.classList.add("hidden");
  DOM.authOverlay.classList.add("hidden");
  
  // Show workspace container
  DOM.appContainer.classList.remove("hidden");
  
  // Route to workspace home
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
  
  // Public pages handling
  if (route === "marketing" || route === "download" || !route) {
    const activeRoute = route || "marketing";
    DOM.appContainer.classList.add("hidden");
    DOM.marketingContainer.classList.remove("hidden");
    DOM.marketingNav.classList.remove("hidden");
    
    // Switch public view panel visibilities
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
    
    // Switch active navbar link states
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
  
  // Workspace inner views handling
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
  
  // Menu navigation items
  DOM.navItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const route = item.getAttribute("data-route");
      if (route) {
        navigateToRoute(route);
      }
    });
  });
  
  // Public navbar link clicks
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

  // Sidebar controls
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
// CHAT INTERACTION & SIMULATOR
// ====================================================
function appendMessage(sender: "user" | "assistant", text: string) {
  const bubble = document.createElement("div");
  bubble.className = `message-bubble ${sender}`;
  
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = sender === "user" ? "U" : "L";
  
  const content = document.createElement("div");
  content.className = "message-content";
  content.textContent = text;
  
  bubble.appendChild(avatar);
  bubble.appendChild(content);
  
  DOM.chatHistory.appendChild(bubble);
  DOM.chatHistory.scrollTop = DOM.chatHistory.scrollHeight;
}

function simulateAgentExecution(userQuery: string) {
  const startTime = performance.now();
  appendMessage("user", userQuery);
  navigateToRoute("chat");
  
  const activityTracker = document.querySelector(".activity-card") as HTMLElement;
  if (activityTracker) {
    activityTracker.style.display = "block";
  }
  
  setTimeout(() => {
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime + 120);
    updateTelemetry(duration);
    
    appendMessage(
      "assistant",
      `Intent registered: "${userQuery}".\n\nI have received your command. Because the backend integration systems (Model Router, Skills, and Connectors) are scheduled to come online in a future LUKE update, I will keep this intent locally in-memory for now. Let me know if you would like to run another simulation.`
    );
    
    if (activityTracker) {
      activityTracker.style.display = "none";
    }
  }, 1800);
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
  
  // Sign-in display buttons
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
      
      // Return to public landing
      DOM.appContainer.classList.add("hidden");
      DOM.marketingContainer.classList.remove("hidden");
      DOM.marketingNav.classList.remove("hidden");
      navigateToRoute("marketing");
    });
  });
  
  // Auth back button
  if (DOM.btnAuthBack) {
    DOM.btnAuthBack.addEventListener("click", () => {
      DOM.authOverlay.classList.add("hidden");
    });
  }

  // Google sign in click
  DOM.btnGoogleLogin.addEventListener("click", () => {
    signInWithPopup(auth, googleProvider)
      .then((result) => {
        handleUserAuthenticated(result.user);
      })
      .catch((error) => {
        console.error("Firebase Sign-in Popup Error:", error);
      });
  });
  
  // Guest login click
  DOM.btnGuestLogin.addEventListener("click", () => {
    handleGuestMode();
  });
  
  runStartupSequence();
}

// Helper to trigger sign-in dialog
function DOMNavNavShowSignin(element: HTMLButtonElement) {
  element.addEventListener("click", () => {
    DOM.authOverlay.classList.remove("hidden");
  });
}

window.addEventListener("DOMContentLoaded", init);
