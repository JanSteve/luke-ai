import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User
} from "./services/firebase";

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
  currentRoute: "home",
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
  btnSignout: document.getElementById("btn-signout") as HTMLButtonElement,
  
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
// STARTUP SEQUENCE CONTROLLER
// ====================================================
function runStartupSequence() {
  // Let the logo transition show for 1.5 seconds, then perform auth evaluation
  setTimeout(() => {
    DOM.startupOverlay.classList.add("hidden");
    
    // Evaluate current auth state
    onAuthStateChanged(auth, (user) => {
      if (user) {
        handleUserAuthenticated(user);
      } else if (!state.isGuest) {
        // Show auth layout
        DOM.authOverlay.classList.remove("hidden");
      }
    });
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
  
  // Hide login screen
  DOM.authOverlay.classList.add("hidden");
  
  // Set default route
  navigateToRoute(getRouteFromHash() || "home");
}

function handleGuestMode() {
  state.user = null;
  state.isGuest = true;
  
  // Set default guest avatar using dynamic SVG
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
  
  // Hide login screen
  DOM.authOverlay.classList.add("hidden");
  
  // Navigate
  navigateToRoute(getRouteFromHash() || "home");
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
  
  // Update active states on sidebar buttons
  DOM.navItems.forEach((item) => {
    const linkRoute = item.getAttribute("data-route");
    if (linkRoute === route) {
      item.classList.add("active");
    } else {
      item.classList.remove("active");
    }
  });
  
  // Switch view visibilities
  DOM.views.forEach((view) => {
    const viewId = view.getAttribute("id");
    if (viewId === `view-${route}`) {
      view.classList.add("active");
    } else {
      view.classList.remove("active");
    }
  });
  
  // Update URL hash
  if (window.location.hash !== `#${route}`) {
    window.location.hash = route;
  }
}

function getRouteFromHash(): string {
  return window.location.hash.substring(1);
}

function setupRoutingListeners() {
  // Listen to hash shifts
  window.addEventListener("hashchange", () => {
    const route = getRouteFromHash();
    if (route) {
      navigateToRoute(route);
    }
  });
  
  // Listen to menu button clicks
  DOM.navItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const route = item.getAttribute("data-route");
      if (route) {
        navigateToRoute(route);
      }
    });
  });
  
  // Sidebar expand / collapse handlers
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
  // Show system telemetry update
  const startTime = performance.now();
  
  // Append user prompt inside Chat view
  appendMessage("user", userQuery);
  
  // Open Chat view
  navigateToRoute("chat");
  
  // Simulate standard agent steps
  const activityTracker = document.querySelector(".activity-card") as HTMLElement;
  if (activityTracker) {
    activityTracker.style.display = "block";
  }
  
  setTimeout(() => {
    // End simulation metrics
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime + 140);
    updateTelemetry(duration);
    
    // Append simulated response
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
  // Home central send action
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
  
  // Chat viewport send action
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
  
  // Quick actions dispatchers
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
  // Bind standard layout listeners
  setupRoutingListeners();
  setupInteractionListeners();
  
  // Listen to signout clicks
  DOM.btnSignout.addEventListener("click", () => {
    signOut(auth).then(() => {
      state.user = null;
      state.isGuest = false;
      DOM.authOverlay.classList.remove("hidden");
      navigateToRoute("home");
    });
  });
  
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
  
  // Boot startup sequencers
  runStartupSequence();
}

window.addEventListener("DOMContentLoaded", init);
