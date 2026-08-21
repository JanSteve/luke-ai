import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User
} from "./services/firebase";
import { platform, isTauri } from "./platform";
import { 
  APIService, 
  Citation, 
  GeneratedAsset, 
  Project, 
  MemoryInfo, 
  LibraryItem, 
  ResolvedContextData 
} from "./services/api";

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
  
  // Phase 3 context additions
  projects: Project[];
  activeProjectId: string | null;
  memories: MemoryInfo[];
  libraryItems: LibraryItem[];
}

const state: AppState = {
  user: null,
  isGuest: false,
  currentRoute: "/",
  isSidebarCollapsed: false,
  telemetryLatency: 0,
  chatHistory: [],
  projects: [],
  activeProjectId: null,
  memories: [],
  libraryItems: []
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
  actionChips: document.querySelectorAll(".action-chip"),

  // PHASE 3 DOM INJECTIONS
  chatProjectBadge: document.getElementById("chat-project-badge") as HTMLSpanElement,
  btnToggleInspector: document.getElementById("btn-toggle-inspector") as HTMLButtonElement,
  contextInspectorDrawer: document.getElementById("context-inspector-drawer") as HTMLDivElement,
  
  inspectorProjectName: document.getElementById("inspector-project-name") as HTMLDivElement,
  inspectorMemories: document.getElementById("inspector-memories") as HTMLDivElement,
  inspectorChunks: document.getElementById("inspector-chunks") as HTMLDivElement,
  inspectorTokens: document.getElementById("inspector-tokens") as HTMLDivElement,

  projectNameInput: document.getElementById("project-name-input") as HTMLInputElement,
  btnCreateProject: document.getElementById("btn-create-project") as HTMLButtonElement,
  projectsListContainer: document.getElementById("projects-list-container") as HTMLDivElement,
  activeProjectDetails: document.getElementById("active-project-details") as HTMLDivElement,

  libraryGridContainer: document.getElementById("library-grid-container") as HTMLDivElement,

  memoryContentInput: document.getElementById("memory-content-input") as HTMLInputElement,
  btnCreateMemory: document.getElementById("btn-create-memory") as HTMLButtonElement,
  memoriesListContainer: document.getElementById("memories-list-container") as HTMLDivElement,

  // PHASE 4 DOM INJECTIONS
  approvalModalOverlay: document.getElementById("approval-modal-overlay") as HTMLDivElement,
  approvalToolName: document.getElementById("approval-tool-name") as HTMLDivElement,
  approvalToolArgs: document.getElementById("approval-tool-args") as HTMLDivElement,
  btnApprovalDeny: document.getElementById("btn-approval-deny") as HTMLButtonElement,
  btnApprovalAllow: document.getElementById("btn-approval-allow") as HTMLButtonElement,

  githubStatusBadge: document.getElementById("github-status-badge") as HTMLSpanElement,
  githubConnectForm: document.getElementById("github-connect-form") as HTMLDivElement,
  githubConnectedDetails: document.getElementById("github-connected-details") as HTMLDivElement,
  githubTokenInput: document.getElementById("github-token-input") as HTMLInputElement,
  btnConnectGithub: document.getElementById("btn-connect-github") as HTMLButtonElement,
  btnDisconnectGithub: document.getElementById("btn-disconnect-github") as HTMLButtonElement,
  githubConnectStatus: document.getElementById("github-connect-status") as HTMLDivElement,

  // PHASE 5 DOM INJECTIONS
  inspectorSources: document.getElementById("inspector-sources") as HTMLDivElement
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
          const hash = getRouteFromHash() || "/";
          navigateToRoute(hash);
        }
      });
    }
  }, 1000); // 1-second clean boot animation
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
  
  // Load Phase 3 & 4 Workspace Data
  initWorkspaceData();

  const current = getRouteFromHash();
  navigateToRoute(current.startsWith("/app") ? current : "/app/home");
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
  
  // Load Phase 3 & 4 Workspace Data
  initWorkspaceData();

  navigateToRoute("/app/home");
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
// NAVIGATION & ROUTING ENGINE (PUBLIC VS AUTHENTICATED)
// ====================================================
function navigateToRoute(route: string) {
  let normalizedRoute = route;
  if (!normalizedRoute.startsWith("/")) {
    normalizedRoute = "/" + normalizedRoute;
  }
  state.currentRoute = normalizedRoute;
  
  const isWorkspace = normalizedRoute.startsWith("/app");
  
  if (!isWorkspace) {
    // PUBLIC LANDING PAGES
    DOM.appContainer.classList.add("hidden");
    DOM.marketingContainer.classList.remove("hidden");
    DOM.marketingNav.classList.remove("hidden");
    
    // Toggle landing page sub-sections
    const heroSec = document.getElementById("marketing-hero");
    const problemSec = document.getElementById("marketing-problem");
    const pricingSec = document.getElementById("marketing-pricing");
    const downloadSec = document.getElementById("marketing-download");
    
    if (heroSec) heroSec.classList.add("hidden");
    if (problemSec) problemSec.classList.add("hidden");
    if (pricingSec) pricingSec.classList.add("hidden");
    if (downloadSec) downloadSec.classList.add("hidden");

    if (normalizedRoute === "/" || normalizedRoute === "/product") {
      if (heroSec) heroSec.classList.remove("hidden");
      if (problemSec) problemSec.classList.remove("hidden");
      if (pricingSec) pricingSec.classList.remove("hidden");
    } else if (normalizedRoute === "/capabilities") {
      if (problemSec) problemSec.classList.remove("hidden");
    } else if (normalizedRoute === "/security") {
      if (problemSec) problemSec.classList.remove("hidden");
    } else if (normalizedRoute === "/download") {
      if (downloadSec) downloadSec.classList.remove("hidden");
    }
    
    const navLinks = document.querySelectorAll(".nav-link-item");
    navLinks.forEach((link) => {
      const href = link.getAttribute("href") || "";
      const normalizedHref = href.startsWith("#") ? href.substring(1) : href;
      if (normalizedHref === normalizedRoute || (normalizedRoute === "/" && normalizedHref === "/product")) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });

    if (window.location.hash !== `#${normalizedRoute}`) {
      window.location.hash = normalizedRoute;
    }
    return;
  }
  
  // AUTHENTICATED WORKSPACE PAGES
  if (!state.user && !state.isGuest) {
    navigateToRoute("/");
    return;
  }
  
  DOM.appContainer.classList.remove("hidden");
  DOM.marketingContainer.classList.add("hidden");
  DOM.marketingNav.classList.add("hidden");
  
  // Extract sub-route (e.g. /app/chat -> chat)
  let subRoute = normalizedRoute.substring(5); // removes "/app/"
  if (!subRoute || subRoute === "") subRoute = "home";
  
  DOM.navItems.forEach((item) => {
    const linkRoute = item.getAttribute("data-route");
    if (linkRoute === subRoute) {
      item.classList.add("active");
    } else {
      item.classList.remove("active");
    }
  });
  
  DOM.views.forEach((view) => {
    const viewId = view.getAttribute("id");
    if (viewId === `view-${subRoute}`) {
      view.classList.add("active");
    } else {
      view.classList.remove("active");
    }
  });
  
  if (window.location.hash !== `#${normalizedRoute}`) {
    window.location.hash = normalizedRoute;
  }
}

function getRouteFromHash(): string {
  let hash = window.location.hash || "#/";
  if (hash.startsWith("#")) hash = hash.substring(1);
  if (!hash.startsWith("/")) hash = "/" + hash;
  return hash;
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
        navigateToRoute(`/app/${route}`);
      }
    });
  });
  
  const publicNavLinks = document.querySelectorAll(".nav-link-item");
  publicNavLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (href) {
        e.preventDefault();
        navigateToRoute(href.startsWith("#") ? href.substring(1) : href);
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
// PHASE 3 & 4 INTEGRATED WORKSPACE CONTROLLERS
// ====================================================
async function initWorkspaceData() {
  try {
    await loadProjects();
    await loadMemories();
    await loadLibrary();
    await loadGithubStatus();
    loadSavedConversations();
  } catch (err) {
    console.error("[Workspace Init Error]:", err);
  }
}

// 1. Projects controller
async function loadProjects() {
  try {
    const list = await APIService.getProjects(state.isGuest);
    state.projects = list;
    
    // Auto select first project if none is active
    if (list.length > 0 && !state.activeProjectId) {
      selectProject(list[0].id);
    } else {
      renderProjectsList();
    }
  } catch (err) {
    console.error("Failed to load projects:", err);
  }
}

function selectProject(projectId: string) {
  state.activeProjectId = projectId;
  
  // Update UI indicators
  const activeProj = state.projects.find(p => p.id === projectId);
  if (activeProj) {
    if (DOM.chatProjectBadge) {
      DOM.chatProjectBadge.textContent = activeProj.name;
    }
    if (DOM.inspectorProjectName) {
      DOM.inspectorProjectName.textContent = activeProj.name;
    }
  }
  
  renderProjectsList();
  refreshActiveProjectDetails();
  loadLibrary(); // Reload scoped library items
}

function renderProjectsList() {
  if (!DOM.projectsListContainer) return;
  DOM.projectsListContainer.innerHTML = "";

  if (state.projects.length === 0) {
    DOM.projectsListContainer.innerHTML = `<p class="card-placeholder-text">No active workspaces. Use the builder above to create one.</p>`;
    return;
  }

  state.projects.forEach(p => {
    const card = document.createElement("div");
    card.className = `mock-card ${state.activeProjectId === p.id ? "active" : ""}`;
    card.style.cursor = "pointer";
    card.style.border = state.activeProjectId === p.id ? "1px solid var(--color-primary)" : "1px solid var(--border-light)";
    card.style.background = state.activeProjectId === p.id ? "var(--color-primary-glow)" : "var(--bg-surface)";
    
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <div class="mock-card-meta" style="background: var(--bg-surface-elevated); border: 1px solid var(--border-light);">Workspace</div>
          <h3 style="margin-top: 4px; color: var(--text-primary); font-size: 0.95rem;">${p.name}</h3>
        </div>
        <button class="control-btn btn-delete-project" data-id="${p.id}" style="padding: 4px 8px; background: transparent; border: none; color: var(--color-error);">
          <span class="material-symbols-outlined" style="font-size: 16px;">delete</span>
        </button>
      </div>
    `;
    
    card.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      if (target.closest(".btn-delete-project")) return;
      selectProject(p.id);
    });

    DOM.projectsListContainer.appendChild(card);
  });

  // Bind project delete buttons
  const delBtns = DOM.projectsListContainer.querySelectorAll(".btn-delete-project");
  delBtns.forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-id");
      if (id && confirm("Are you sure you want to delete this workspace? This will cascade delete all linked documents and context history.")) {
        try {
          await APIService.deleteProject(id, state.isGuest);
          if (state.activeProjectId === id) state.activeProjectId = null;
          await loadProjects();
        } catch (err) {
          alert("Failed to delete project.");
        }
      }
    });
  });
}

async function refreshActiveProjectDetails() {
  if (!DOM.activeProjectDetails) return;
  DOM.activeProjectDetails.innerHTML = "";

  if (!state.activeProjectId) {
    DOM.activeProjectDetails.innerHTML = `<p class="card-placeholder-text">Select a project workspace from the left pane.</p>`;
    return;
  }

  const project = state.projects.find(p => p.id === state.activeProjectId);
  if (!project) return;

  try {
    const docs = await APIService.getDocuments(state.activeProjectId, state.isGuest);
    
    // Draw Inspector pane details
    DOM.activeProjectDetails.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 14px;">
        <div>
          <strong style="color: var(--text-primary); display: block; margin-bottom: 6px; font-size: 0.85rem;">Workspace Instructions</strong>
          <textarea id="project-instructions-input" style="width: 100%; height: 80px; padding: 10px; border-radius: 8px; border: 1px solid var(--border-medium); background: var(--bg-input); color: var(--text-primary); resize: none; font-size: 0.82rem;" placeholder="Provide system prompting rules for this project (e.g. Speak concisely)...">${project.instructions || ""}</textarea>
          <button id="btn-save-instructions" class="control-btn" style="margin-top: 8px; font-size: 0.78rem;">Save Rules</button>
        </div>

        <div style="border-top: 1px solid var(--border-light); padding-top: 14px;">
          <strong style="color: var(--text-primary); display: block; margin-bottom: 6px; font-size: 0.85rem;">Ingest Workspace Reference Files</strong>
          <div style="display: flex; gap: 10px; align-items: center;">
            <input type="file" id="document-file-input" accept=".txt,.md,.csv,.json,.pdf" style="display: none;">
            <button id="btn-trigger-upload" class="control-btn" style="padding: 8px 14px; display: inline-flex; align-items: center; gap: 6px;">
              <span class="material-symbols-outlined" style="font-size: 16px;">upload_file</span>
              <span>Upload Document</span>
            </button>
            <span id="file-upload-status" style="font-size: 0.8rem; color: var(--text-muted);">TXT, MD, CSV, JSON, PDF</span>
          </div>
        </div>

        <div style="border-top: 1px solid var(--border-light); padding-top: 14px;">
          <strong style="color: var(--text-primary); display: block; margin-bottom: 8px; font-size: 0.85rem;">Documents Ingested</strong>
          <div id="project-docs-list" style="display: flex; flex-direction: column; gap: 8px; max-height: 200px; overflow-y: auto;">
            <!-- Document List -->
          </div>
        </div>
      </div>
    `;

    // Render document list
    const docsList = document.getElementById("project-docs-list") as HTMLDivElement;
    if (docsList) {
      if (docs.length === 0) {
        docsList.innerHTML = `<div style="color: var(--text-muted); font-style: italic; font-size: 0.8rem;">No files uploaded.</div>`;
      } else {
        docs.forEach(doc => {
          const docRow = document.createElement("div");
          docRow.style.display = "flex";
          docRow.style.justifyContent = "space-between";
          docRow.style.alignItems = "center";
          docRow.style.padding = "6px 10px";
          docRow.style.background = "var(--bg-surface-elevated)";
          docRow.style.border = "1px solid var(--border-light)";
          docRow.style.borderRadius = "6px";
          
          docRow.innerHTML = `
            <span style="font-size: 0.8rem; color: var(--text-secondary); display: inline-flex; align-items: center; gap: 6px;">
              <span class="material-symbols-outlined" style="font-size: 16px; color: var(--color-primary-dim);">description</span>
              <span>${doc.name}</span>
            </span>
            <button class="btn-delete-doc" data-id="${doc.id}" style="background: transparent; border: none; color: var(--color-error); cursor: pointer; display: inline-flex; align-items: center; padding: 4px;">
              <span class="material-symbols-outlined" style="font-size: 16px;">delete</span>
            </button>
          `;
          docsList.appendChild(docRow);
        });

        // Bind delete documents
        const deleteDocBtns = docsList.querySelectorAll(".btn-delete-doc");
        deleteDocBtns.forEach(btn => {
          btn.addEventListener("click", async () => {
            const id = btn.getAttribute("data-id");
            if (id && confirm("Delete this document? Chunks will be removed from index.")) {
              try {
                await APIService.deleteDocument(id, state.isGuest);
                refreshActiveProjectDetails();
              } catch (err) {
                alert("Failed to delete document.");
              }
            }
          });
        });
      }
    }

    // Bind save instructions
    const saveInstructionsBtn = document.getElementById("btn-save-instructions") as HTMLButtonElement;
    const instructionsInput = document.getElementById("project-instructions-input") as HTMLTextAreaElement;
    saveInstructionsBtn.addEventListener("click", async () => {
      const text = instructionsInput.value.trim();
      try {
        await APIService.updateInstructions(state.activeProjectId!, text, state.isGuest);
        const target = state.projects.find(p => p.id === state.activeProjectId);
        if (target) target.instructions = text;
        alert("Instructions saved successfully!");
      } catch (err) {
        alert("Failed to save project instructions.");
      }
    });

    // Bind upload triggers
    const triggerUploadBtn = document.getElementById("btn-trigger-upload") as HTMLButtonElement;
    const fileInput = document.getElementById("document-file-input") as HTMLInputElement;
    triggerUploadBtn.addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (file) {
        await handleDocumentUpload(file);
      }
    });

  } catch (err) {
    console.error("Failed to load project details:", err);
  }
}

async function handleDocumentUpload(file: File) {
  if (!state.activeProjectId) return;
  const name = file.name;
  const type = file.type || "text/plain";
  const statusLabel = document.getElementById("file-upload-status");

  if (statusLabel) {
    statusLabel.textContent = "Parsing file...";
    statusLabel.style.color = "var(--color-warning)";
  }

  try {
    let content = "";
    if (type === "application/pdf" || name.toLowerCase().endsWith(".pdf")) {
      content = await parsePDFDocument(file);
    } else {
      content = await file.text();
    }

    if (statusLabel) statusLabel.textContent = "Ingesting chunks...";
    await APIService.uploadDocument(name, type, content, state.activeProjectId, state.isGuest);
    
    if (statusLabel) {
      statusLabel.textContent = "Ingested successfully!";
      statusLabel.style.color = "var(--color-success)";
    }
    
    refreshActiveProjectDetails();
  } catch (err: any) {
    console.error("[Ingestion Error]:", err);
    if (statusLabel) {
      statusLabel.textContent = `Error: ${err.message || "Ingestion failed."}`;
      statusLabel.style.color = "var(--color-error)";
    }
  }
}

async function parsePDFDocument(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await (window as any).pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const strings = textContent.items.map((item: any) => item.str);
    text += strings.join(" ") + "\n";
  }
  return text;
}

// 2. Memory controller
async function loadMemories() {
  try {
    const list = await APIService.getMemories(state.activeProjectId || undefined, state.isGuest);
    state.memories = list;
    renderMemoriesList();
  } catch (err) {
    console.error("Failed to load memories:", err);
  }
}

function renderMemoriesList() {
  if (!DOM.memoriesListContainer) return;
  DOM.memoriesListContainer.innerHTML = "";

  if (state.memories.length === 0) {
    DOM.memoriesListContainer.innerHTML = `<p class="card-placeholder-text">No active memories. Tell LUKE to remember something in Chat or type it above.</p>`;
    return;
  }

  state.memories.forEach(mem => {
    const item = document.createElement("div");
    item.style.display = "flex";
    item.style.justifyContent = "space-between";
    item.style.alignItems = "center";
    item.style.padding = "10px 14px";
    item.style.background = "var(--bg-surface-elevated)";
    item.style.border = "1px solid var(--border-light)";
    item.style.borderRadius = "8px";
    
    item.innerHTML = `
      <span style="font-size: 0.85rem; color: var(--text-secondary); display: inline-flex; align-items: center; gap: 8px;">
        <span class="material-symbols-outlined" style="font-size: 18px; color: var(--color-primary-dim);">psychology</span>
        <span>${mem.content}</span>
      </span>
      <button class="btn-delete-memory" data-id="${mem.id}" style="background: transparent; border: none; color: var(--color-error); cursor: pointer; display: inline-flex; align-items: center; padding: 4px;">
        <span class="material-symbols-outlined" style="font-size: 18px;">delete</span>
      </button>
    `;
    DOM.memoriesListContainer.appendChild(item);
  });

  const delBtns = DOM.memoriesListContainer.querySelectorAll(".btn-delete-memory");
  delBtns.forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      if (id) {
        try {
          await APIService.deleteMemory(id, state.isGuest);
          await loadMemories();
        } catch (err) {
          alert("Failed to delete memory.");
        }
      }
    });
  });
}

// 3. Library controller
async function loadLibrary() {
  try {
    const list = await APIService.getLibrary(state.activeProjectId || undefined, state.isGuest);
    state.libraryItems = list;
    renderLibraryGrid();
  } catch (err) {
    console.error("Failed to load library:", err);
  }
}

function renderLibraryGrid() {
  if (!DOM.libraryGridContainer) return;
  DOM.libraryGridContainer.innerHTML = "";

  if (state.libraryItems.length === 0) {
    DOM.libraryGridContainer.innerHTML = `<p class="card-placeholder-text">No library items found in this project workspace.</p>`;
    return;
  }

  state.libraryItems.forEach(item => {
    const card = document.createElement("div");
    card.className = "mock-card";
    card.style.display = "flex";
    card.style.flexDirection = "column";
    card.style.justifyContent = "space-between";
    card.style.padding = "10px";
    
    if (item.type === "image") {
      card.innerHTML = `
        <div style="border-radius: 8px; overflow: hidden; border: 1px solid var(--border-medium); margin-bottom: 8px;">
          <img src="${item.url}" style="width: 100%; display: block;">
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
          <span style="font-size: 0.8rem; color: var(--text-secondary); text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 120px;">${item.name}</span>
          <div style="display: flex; gap: 4px;">
            <button class="control-btn btn-dl-lib" data-url="${item.url}" data-name="${item.name}" style="padding: 4px; border: none; background: transparent;">
              <span class="material-symbols-outlined" style="font-size: 16px;">download</span>
            </button>
            <button class="control-btn btn-del-lib" data-id="${item.id}" style="padding: 4px; border: none; background: transparent; color: var(--color-error);">
              <span class="material-symbols-outlined" style="font-size: 16px;">delete</span>
            </button>
          </div>
        </div>
      `;
    } else {
      card.innerHTML = `
        <div style="padding: 20px; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.15); border-radius: 8px; margin-bottom: 8px;">
          <span class="material-symbols-outlined" style="font-size: 32px; color: var(--color-primary-dim);">description</span>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
          <span style="font-size: 0.8rem; color: var(--text-secondary); text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 120px;">${item.name}</span>
          <button class="control-btn btn-del-lib" data-id="${item.id}" style="padding: 4px; border: none; background: transparent; color: var(--color-error);">
            <span class="material-symbols-outlined" style="font-size: 16px;">delete</span>
          </button>
        </div>
      `;
    }

    DOM.libraryGridContainer.appendChild(card);
  });

  // Bind library item downloads
  const dlBtns = DOM.libraryGridContainer.querySelectorAll(".btn-dl-lib");
  dlBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const url = btn.getAttribute("data-url");
      const name = btn.getAttribute("data-name");
      if (url) {
        const link = document.createElement("a");
        link.href = url;
        link.download = `${name || "luke-image"}.jpg`;
        link.click();
      }
    });
  });

  // Bind library item deletions
  const delBtns = DOM.libraryGridContainer.querySelectorAll(".btn-del-lib");
  delBtns.forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      if (id && confirm("Delete this library asset?")) {
        try {
          await APIService.deleteLibraryItem(id, state.isGuest);
          await loadLibrary();
        } catch (err) {
          alert("Failed to delete library item.");
        }
      }
    });
  });
}

// 4. GitHub Connector status controller
async function loadGithubStatus() {
  if (state.isGuest) return;
  try {
    const status = await APIService.getGithubStatus(state.isGuest);
    if (status.connected) {
      DOM.githubStatusBadge.textContent = "Connected";
      DOM.githubStatusBadge.style.background = "var(--color-success-glow)";
      DOM.githubStatusBadge.style.color = "var(--color-success)";
      DOM.githubStatusBadge.style.border = "1px solid var(--color-success)";
      
      DOM.githubConnectForm.classList.add("hidden");
      DOM.githubConnectedDetails.classList.remove("hidden");
    } else {
      DOM.githubStatusBadge.textContent = "Disconnected";
      DOM.githubStatusBadge.style.background = "var(--bg-surface-elevated)";
      DOM.githubStatusBadge.style.color = "var(--text-muted)";
      DOM.githubStatusBadge.style.border = "1px solid var(--border-medium)";
      
      DOM.githubConnectForm.classList.remove("hidden");
      DOM.githubConnectedDetails.classList.add("hidden");
    }
  } catch (err) {
    console.error("Failed to load GitHub status:", err);
  }
}

// ====================================================
// CITATION DETAILS MODAL POPUP PREVIEW ACTIONS
// ====================================================
function showCitationPopup(cit: any, anchor: HTMLElement) {
  const popup = document.getElementById("citation-popup") as HTMLDivElement;
  const title = document.getElementById("citation-popup-title") as HTMLDivElement;
  const domain = document.getElementById("citation-popup-domain") as HTMLDivElement;
  const excerpt = document.getElementById("citation-popup-excerpt") as HTMLDivElement;
  const dateText = document.getElementById("citation-popup-date") as HTMLSpanElement;
  const link = document.getElementById("citation-popup-link") as HTMLAnchorElement;
  
  if (!popup || !title || !domain || !excerpt || !link) return;

  title.textContent = cit.title;
  try {
    domain.textContent = new URL(cit.url).hostname;
  } catch (e) {
    domain.textContent = cit.url;
  }
  excerpt.textContent = cit.snippet || "No snippet detail crawled.";
  link.href = cit.url;
  
  if (dateText) {
    dateText.textContent = cit.publishedAt ? `Published: ${cit.publishedAt}` : "Published: Unknown";
  }
  
  // Position popup near anchor
  const rect = anchor.getBoundingClientRect();
  popup.style.left = `${Math.min(window.innerWidth - 340, rect.left)}px`;
  popup.style.top = `${rect.bottom + window.scrollY + 8}px`;
  popup.style.display = "block";
}

// ====================================================
// COMMAND PALETTE ACTIONS CONTROLLER
// ====================================================
const commands = [
  { text: "New Conversation", icon: "chat_bubble", action: () => { handleNewConversationTrigger(); } },
  { text: "Go to Projects Workspaces", icon: "folder", action: () => { navigateToRoute("/app/projects"); } },
  { text: "Open Context Library", icon: "local_library", action: () => { navigateToRoute("/app/library"); } },
  { text: "Manage Skills Extensions", icon: "psychology", action: () => { navigateToRoute("/app/skills"); } },
  { text: "Manage Integration Connectors", icon: "hub", action: () => { navigateToRoute("/app/connectors"); } },
  { text: "Open Semantic Memory Vault", icon: "memory", action: () => { navigateToRoute("/app/memory"); } },
  { text: "Open System Settings", icon: "settings", action: () => { navigateToRoute("/app/settings"); } },
  { text: "Toggle Light/Dark Mode", icon: "contrast", action: () => { toggleThemeMode(); } },
  { text: "Go to Public Website Hero", icon: "public", action: () => { navigateToRoute("/"); } }
];

function toggleCommandPalette(visible: boolean) {
  const palette = document.getElementById("command-palette");
  if (!palette) return;
  if (visible) {
    palette.classList.remove("hidden");
    const input = document.getElementById("cmd-palette-input") as HTMLInputElement;
    if (input) {
      input.value = "";
      input.focus();
    }
    renderCommandPaletteItems("");
  } else {
    palette.classList.add("hidden");
  }
}

function renderCommandPaletteItems(filterText: string) {
  const list = document.getElementById("cmd-palette-list");
  if (!list) return;
  list.innerHTML = "";
  
  const query = filterText.toLowerCase().trim();
  const filtered = commands.filter(cmd => cmd.text.toLowerCase().includes(query));
  
  if (filtered.length === 0) {
    list.innerHTML = `<div style="color: var(--text-muted); font-style: italic; padding: 10px 14px; font-size: 0.85rem;">No matching commands found.</div>`;
    return;
  }
  
  filtered.forEach((cmd, idx) => {
    const item = document.createElement("div");
    item.className = "cmd-palette-item";
    if (idx === 0) item.classList.add("active");
    
    item.innerHTML = `
      <span class="material-symbols-outlined icon">${cmd.icon}</span>
      <span>${cmd.text}</span>
    `;
    
    item.addEventListener("click", () => {
      cmd.action();
      toggleCommandPalette(false);
    });
    
    list.appendChild(item);
  });
}

function toggleThemeMode() {
  const activeTheme = document.documentElement.getAttribute("data-theme") || "dark";
  const nextTheme = activeTheme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", nextTheme);
  
  const btn = document.getElementById("btn-toggle-theme") as HTMLButtonElement;
  if (btn) {
    btn.textContent = nextTheme === "dark" ? "Toggle Light Mode" : "Toggle Dark Mode";
  }
}

// ====================================================
// CONVERSATION HISTORIES & PERSISTED THREADS
// ====================================================
interface Conversation {
  id: string;
  title: string;
  history: Array<{ sender: string; content: string }>;
}

let conversationsList: Conversation[] = [];
let activeConversationId: string | null = null;

function loadSavedConversations() {
  const data = localStorage.getItem("luke_conversations");
  if (data) {
    try {
      conversationsList = JSON.parse(data);
    } catch (e) {
      conversationsList = [];
    }
  }
  renderConversationsSidebar();
}

function saveConversationsToStorage() {
  localStorage.setItem("luke_conversations", JSON.stringify(conversationsList));
  renderConversationsSidebar();
}

function renderConversationsSidebar() {
  const sidebarList = document.getElementById("sidebar-conversations-list");
  if (!sidebarList) return;
  sidebarList.innerHTML = "";
  
  if (conversationsList.length === 0) {
    sidebarList.innerHTML = `<div style="color: var(--text-muted); font-style: italic; font-size: 0.78rem; padding: 8px 12px;">No active chats</div>`;
    return;
  }
  
  conversationsList.forEach(conv => {
    const item = document.createElement("div");
    item.className = `sidebar-thread-item ${activeConversationId === conv.id ? "active" : ""}`;
    
    item.innerHTML = `
      <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 140px;">
        ${conv.title}
      </span>
      <button class="btn-delete-thread" data-id="${conv.id}">
        <span class="material-symbols-outlined" style="font-size: 14px;">delete</span>
      </button>
    `;
    
    item.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      if (target.closest(".btn-delete-thread")) return;
      selectConversationThread(conv.id);
    });
    
    sidebarList.appendChild(item);
  });
  
  // Bind delete buttons
  sidebarList.querySelectorAll(".btn-delete-thread").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-id");
      if (id) {
        conversationsList = conversationsList.filter(c => c.id !== id);
        if (activeConversationId === id) {
          activeConversationId = null;
          clearChatWindow();
        }
        saveConversationsToStorage();
      }
    });
  });
}

function selectConversationThread(id: string) {
  const conv = conversationsList.find(c => c.id === id);
  if (!conv) return;
  
  activeConversationId = id;
  clearChatWindow();
  
  state.chatHistory = [...conv.history];
  
  const historyContainer = DOM.chatHistory;
  historyContainer.innerHTML = "";
  
  conv.history.forEach(msg => {
    const bubble = document.createElement("div");
    bubble.className = `message-bubble ${msg.sender}`;
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = msg.sender === "user" ? "U" : "L";
    
    const content = document.createElement("div");
    content.className = "message-content";
    content.innerHTML = msg.content;
    
    bubble.appendChild(avatar);
    bubble.appendChild(content);
    historyContainer.appendChild(bubble);
  });
  
  historyContainer.scrollTop = historyContainer.scrollHeight;
  renderConversationsSidebar();
  navigateToRoute("/app/chat");
}

function clearChatWindow() {
  state.chatHistory = [];
  DOM.chatHistory.innerHTML = `
    <div class="message-bubble assistant">
      <div class="message-avatar">L</div>
      <div class="message-content">
        I am your active intelligence layer. I can parse indexed project documents, research recent topics, and coordinate external tools securely. How shall we begin?
      </div>
    </div>
  `;
}

function handleNewConversationTrigger() {
  activeConversationId = null;
  clearChatWindow();
  renderConversationsSidebar();
  navigateToRoute("/app/chat");
}

function saveConversationThread(userQuery: string) {
  if (!activeConversationId) {
    activeConversationId = "conv-" + Date.now();
    const title = userQuery.length > 25 ? userQuery.substring(0, 25) + "..." : userQuery;
    conversationsList.unshift({
      id: activeConversationId,
      title,
      history: []
    });
  }
}

function updateActiveThreadHistory() {
  if (activeConversationId) {
    const conv = conversationsList.find(c => c.id === activeConversationId);
    if (conv) {
      conv.history = [...state.chatHistory];
      saveConversationsToStorage();
    }
  }
}

// ====================================================
// FILE ATTACHMENTS & PARSING CONTROLLERS
// ====================================================
interface AttachedFile {
  name: string;
  type: string;
  content: string;
  dataUrl?: string; // For images previews
}

let attachedFiles: AttachedFile[] = [];

function renderAttachmentPreviews() {
  const attachmentContainer = document.getElementById("attachment-previews-container") as HTMLDivElement;
  if (!attachmentContainer) return;
  attachmentContainer.innerHTML = "";
  
  attachedFiles.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "attachment-preview-chip";
    
    if (file.type.startsWith("image/") && file.dataUrl) {
      chip.innerHTML = `
        <img src="${file.dataUrl}">
        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 90px;">${file.name}</span>
        <button class="btn-remove-attachment" data-index="${index}" style="margin-left: 4px; color: var(--text-muted); font-weight: 700; font-size: 1rem; border: none; background: transparent; cursor: pointer;">&times;</button>
      `;
    } else {
      chip.innerHTML = `
        <span class="material-symbols-outlined" style="font-size: 16px; color: var(--color-primary-dim);">description</span>
        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 90px;">${file.name}</span>
        <button class="btn-remove-attachment" data-index="${index}" style="margin-left: 4px; color: var(--text-muted); font-weight: 700; font-size: 1rem; border: none; background: transparent; cursor: pointer;">&times;</button>
      `;
    }
    
    chip.querySelector(".btn-remove-attachment")?.addEventListener("click", (e) => {
      e.stopPropagation();
      attachedFiles.splice(index, 1);
      renderAttachmentPreviews();
    });
    
    attachmentContainer.appendChild(chip);
  });
}

// ====================================================
// CHAT INTERACTION UTILS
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

function renderResolvedContext(context: ResolvedContextData) {
  if (DOM.inspectorTokens) {
    DOM.inspectorTokens.innerHTML = `Prompt tokens: ~${Math.round(context.projectName.length / 4)}<br>Context tokens: ~${context.tokens}`;
  }
  
  if (DOM.inspectorMemories) {
    DOM.inspectorMemories.innerHTML = "";
    if (context.memories.length === 0) {
      DOM.inspectorMemories.innerHTML = `<div style="color: var(--text-muted); font-style: italic;">No memories loaded.</div>`;
    } else {
      context.memories.forEach(m => {
        const item = document.createElement("div");
        item.style.padding = "4px 8px";
        item.style.background = "var(--bg-surface-elevated)";
        item.style.borderRadius = "4px";
        item.style.border = "1px solid var(--border-light)";
        item.textContent = m;
        DOM.inspectorMemories.appendChild(item);
      });
    }
  }

  if (DOM.inspectorChunks) {
    DOM.inspectorChunks.innerHTML = "";
    if (context.chunks.length === 0) {
      DOM.inspectorChunks.innerHTML = `<div style="color: var(--text-muted); font-style: italic;">No chunks retrieved.</div>`;
    } else {
      context.chunks.forEach(c => {
        const item = document.createElement("div");
        item.style.padding = "6px";
        item.style.background = "var(--bg-surface-elevated)";
        item.style.borderRadius = "4px";
        item.style.border = "1px solid var(--border-light)";
        
        item.innerHTML = `
          <strong style="display: block; font-size: 0.72rem; color: var(--color-primary-dim); margin-bottom: 2px;">
            ${c.docName} (Similarity: ${Math.round(c.score * 100)}%)
          </strong>
          <span style="font-size: 0.75rem; color: var(--text-secondary); line-height: 1.3;">
            ${c.content.substring(0, 100)}...
          </span>
        `;
        DOM.inspectorChunks.appendChild(item);
      });
    }
  }
}

// ====================================================
// CHAT INTERACTION & STREAMS
// ====================================================
function simulateAgentExecution(userQuery: string) {
  const startTime = performance.now();
  
  // 1. Construct final query combining files groundings
  let queryText = userQuery;
  let attachedPreviewsHtml = "";
  
  if (attachedFiles.length > 0) {
    let fileBlocks = "";
    attachedFiles.forEach(file => {
      if (file.type.startsWith("image/")) {
        fileBlocks += `[Uploaded Image Reference: ${file.name}]\n`;
        attachedPreviewsHtml += `<div style="border-radius: 8px; overflow: hidden; border: 1px solid var(--border-medium); margin-top: 8px; max-width: 240px;"><img src="${file.dataUrl}" style="width: 100%; display: block;"></div>`;
      } else {
        fileBlocks += `[Uploaded Reference Document: ${file.name}]\nContent:\n${file.content}\n[End Reference Document]\n\n`;
        attachedPreviewsHtml += `<div style="padding: 6px 10px; background: var(--bg-surface-elevated); border: 1px solid var(--border-light); border-radius: 6px; font-size: 0.8rem; display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; max-width: 240px;"><span class="material-symbols-outlined" style="font-size: 16px; color: var(--color-primary-dim);">description</span><span>${file.name}</span></div>`;
      }
    });
    queryText = `${fileBlocks}User Prompt: ${userQuery}`;
  }
  
  attachedFiles = [];
  renderAttachmentPreviews();
  
  // 2. Append user prompt bubble
  const userBubbleContent = createEmptyMessageBubble("user");
  userBubbleContent.textContent = userQuery;
  if (attachedPreviewsHtml) {
    userBubbleContent.innerHTML += attachedPreviewsHtml;
  }
  
  state.chatHistory.push({ sender: "user", content: userBubbleContent.innerHTML });
  navigateToRoute("/app/chat");
  
  saveConversationThread(userQuery);
  
  // 2. Setup Activity progress card
  const activityTracker = document.querySelector(".activity-card") as HTMLElement;
  const activityStatusLabel = document.getElementById("activity-status-label");
  
  if (activityTracker && activityStatusLabel) {
    activityTracker.style.display = "block";
    activityStatusLabel.textContent = "Routing intent...";
  }
  
  // 3. Create placeholder bubble for assistant response
  const assistantBubbleContent = createEmptyMessageBubble("assistant");
  
  let currentCitations: Citation[] = [];

  // 4. Dispatch live stream request to backend server
  APIService.streamChat(
    queryText,
    state.chatHistory.slice(0, -1),
    state.isGuest,
    state.activeProjectId,
    {
      onContextResolved(context: ResolvedContextData) {
        renderResolvedContext(context);
      },
      onRoute(intent: string) {
        console.log(`[API Stream]: Mapped route: ${intent}`);
      },
      onStatus(statusText: string) {
        if (activityStatusLabel) {
          activityStatusLabel.textContent = statusText;
        }
      },
      onToken(token: string) {
        assistantBubbleContent.textContent += token;
        DOM.chatHistory.scrollTop = DOM.chatHistory.scrollHeight;
      },
      onCitations(citationsList: Citation[]) {
        currentCitations = citationsList;
        
        // Render in sources inspector
        if (DOM.inspectorSources) {
          DOM.inspectorSources.innerHTML = "";
          if (citationsList.length === 0) {
            DOM.inspectorSources.innerHTML = `<div style="color: var(--text-muted); font-style: italic;">No search queries executed.</div>`;
          } else {
            citationsList.forEach(cit => {
              const item = document.createElement("div");
              item.style.padding = "6px";
              item.style.background = "var(--bg-surface-elevated)";
              item.style.borderRadius = "4px";
              item.style.border = "1px solid var(--border-light)";
              item.innerHTML = `
                <strong style="display: block; font-size: 0.8rem; color: var(--color-primary-dim); margin-bottom: 2px;">
                  [${cit.index}] ${cit.title}
                </strong>
                <span style="font-size: 0.72rem; color: var(--text-muted); display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-bottom: 4px;">
                  ${cit.url}
                </span>
                <button class="control-btn btn-view-citation" data-index="${cit.index}" style="padding: 2px 6px; font-size: 0.72rem; border-radius: 4px;">View Excerpt</button>
              `;
              DOM.inspectorSources.appendChild(item);
            });
            
            const viewBtns = DOM.inspectorSources.querySelectorAll(".btn-view-citation");
            viewBtns.forEach(btn => {
              btn.addEventListener("click", () => {
                const idx = parseInt(btn.getAttribute("data-index") || "0");
                const cit = citationsList.find(c => c.index === idx);
                if (cit) {
                  showCitationPopup(cit, btn as HTMLElement);
                }
              });
            });
          }
        }

        // Render inline citation tags
        const citContainer = document.createElement("div");
        citContainer.style.marginTop = "12px";
        citContainer.style.borderTop = "1px solid var(--border-light)";
        citContainer.style.paddingTop = "8px";
        
        const title = document.createElement("h5");
        title.textContent = "Sources cited:";
        title.style.fontSize = "0.8rem";
        title.style.color = "var(--text-primary)";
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
        const assetFrame = document.createElement("div");
        assetFrame.style.marginTop = "12px";
        assetFrame.style.borderRadius = "12px";
        assetFrame.style.border = "1px solid var(--border-medium)";
        assetFrame.style.overflow = "hidden";
        assetFrame.style.backgroundColor = "rgba(0, 0, 0, 0.15)";
        assetFrame.style.maxWidth = "320px";
        
        const img = document.createElement("img");
        img.src = asset.url;
        img.style.width = "100%";
        img.style.display = "block";
        assetFrame.appendChild(img);
        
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
        
        loadLibrary();
      },
      onApprovalRequired(payload) {
        if (activityTracker) activityTracker.style.display = "none";
        
        if (DOM.approvalModalOverlay) {
          DOM.approvalModalOverlay.style.display = "flex";
        }
        if (DOM.approvalToolName) {
          DOM.approvalToolName.textContent = payload.toolName;
        }
        if (DOM.approvalToolArgs) {
          DOM.approvalToolArgs.textContent = `Repository: ${payload.arguments.repo}\nTitle: "${payload.arguments.title}"\nAction Type: WRITE`;
        }

        const newAllow = DOM.btnApprovalAllow.cloneNode(true) as HTMLButtonElement;
        const newDeny = DOM.btnApprovalDeny.cloneNode(true) as HTMLButtonElement;
        
        DOM.btnApprovalAllow.parentNode?.replaceChild(newAllow, DOM.btnApprovalAllow);
        DOM.btnApprovalDeny.parentNode?.replaceChild(newDeny, DOM.btnApprovalDeny);
        
        DOM.btnApprovalAllow = newAllow;
        DOM.btnApprovalDeny = newDeny;

        DOM.btnApprovalAllow.addEventListener("click", async () => {
          DOM.approvalModalOverlay.style.display = "none";
          assistantBubbleContent.textContent = "Authorizing write action...";
          
          try {
            const res = await APIService.approveToolCall(payload.toolCallId, true, payload.toolName, payload.arguments, state.activeProjectId, state.isGuest);
            assistantBubbleContent.innerHTML = res.content;
            state.chatHistory.push({ sender: "assistant", content: res.content });
            updateActiveThreadHistory();
          } catch (err: any) {
            assistantBubbleContent.textContent = `Action failed: ${err.message || "Unknown error."}`;
            assistantBubbleContent.style.color = "var(--color-error)";
          }
        });

        DOM.btnApprovalDeny.addEventListener("click", async () => {
          DOM.approvalModalOverlay.style.display = "none";
          assistantBubbleContent.textContent = "Cancelling action request...";
          
          try {
            const res = await APIService.approveToolCall(payload.toolCallId, false, payload.toolName, payload.arguments, state.activeProjectId, state.isGuest);
            assistantBubbleContent.innerHTML = res.content;
            state.chatHistory.push({ sender: "assistant", content: res.content });
            updateActiveThreadHistory();
          } catch (err: any) {
            assistantBubbleContent.textContent = `Cancellation report failed: ${err.message}`;
          }
        });
      },
      onError(errText: string) {
        assistantBubbleContent.textContent = errText;
        assistantBubbleContent.style.color = "var(--color-error)";
        if (activityTracker) {
          activityTracker.style.display = "none";
        }
      },
      onComplete() {
        if (!DOM.approvalModalOverlay || DOM.approvalModalOverlay.style.display !== "flex") {
          state.chatHistory.push({ sender: "assistant", content: assistantBubbleContent.textContent || "" });
        }
        
        // Post-processing inline citation link markers [1] in text
        if (currentCitations.length > 0) {
          const text = assistantBubbleContent.innerHTML;
          const replaced = text.replace(/\[(\d+)\]/g, (match: string, idx: string) => {
            const cIndex = parseInt(idx);
            const exists = currentCitations.some(c => c.index === cIndex);
            if (exists) {
              return `<a href="#" class="chat-citation-marker" data-index="${cIndex}" style="color: var(--color-primary-dim); font-weight: 700; text-decoration: underline; margin: 0 2px;">[${cIndex}]</a>`;
            }
            return match;
          });
          assistantBubbleContent.innerHTML = replaced;

          // Attach click triggers to markers
          const markers = assistantBubbleContent.querySelectorAll(".chat-citation-marker");
          markers.forEach((m: Element) => {
            m.addEventListener("click", (e: Event) => {
              e.preventDefault();
              const cIndex = parseInt(m.getAttribute("data-index") || "0");
              const cit = currentCitations.find(c => c.index === cIndex);
              if (cit) {
                showCitationPopup(cit, m as HTMLElement);
              }
            });
          });
        }

        updateActiveThreadHistory();

        const endTime = performance.now();
        const duration = Math.round(endTime - startTime);
        updateTelemetry(duration);
        
        if (activityTracker) {
          activityTracker.style.display = "none";
        }
      }
    }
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

  DOM.btnToggleInspector.addEventListener("click", () => {
    DOM.contextInspectorDrawer.classList.toggle("collapsed");
  });

  DOM.btnCreateProject.addEventListener("click", async () => {
    const name = DOM.projectNameInput.value.trim();
    if (name) {
      try {
        const proj = await APIService.createProject(name, "", state.isGuest);
        DOM.projectNameInput.value = "";
        await loadProjects();
        selectProject(proj.id);
      } catch (err) {
        alert("Failed to create project.");
      }
    }
  });

  DOM.btnCreateMemory.addEventListener("click", async () => {
    const content = DOM.memoryContentInput.value.trim();
    if (content) {
      try {
        await APIService.createMemory(content, state.activeProjectId || undefined, state.isGuest);
        DOM.memoryContentInput.value = "";
        await loadMemories();
      } catch (err: any) {
        alert(err.message || "Failed to save memory.");
      }
    }
  });

  DOM.btnConnectGithub.addEventListener("click", async () => {
    const token = DOM.githubTokenInput.value.trim();
    if (!token) {
      DOM.githubConnectStatus.textContent = "Please enter a valid GitHub token.";
      DOM.githubConnectStatus.style.color = "var(--color-error)";
      return;
    }
    
    DOM.githubConnectStatus.textContent = "Connecting to GitHub...";
    DOM.githubConnectStatus.style.color = "var(--color-warning)";

    try {
      const res = await APIService.connectGithub(token, state.isGuest);
      DOM.githubTokenInput.value = "";
      DOM.githubConnectStatus.textContent = `Successfully connected as @${res.username}!`;
      DOM.githubConnectStatus.style.color = "var(--color-success)";
      await loadGithubStatus();
    } catch (err: any) {
      DOM.githubConnectStatus.textContent = err.message || "Failed to authorize connector.";
      DOM.githubConnectStatus.style.color = "var(--color-error)";
    }
  });

  DOM.btnDisconnectGithub.addEventListener("click", async () => {
    try {
      await APIService.disconnectGithub(state.isGuest);
      DOM.githubConnectStatus.textContent = "Disconnected from GitHub.";
      DOM.githubConnectStatus.style.color = "var(--text-muted)";
      await loadGithubStatus();
    } catch (err: any) {
      alert("Failed to disconnect connector.");
    }
  });

  // Close citation popup when clicking close button
  document.getElementById("btn-close-citation")?.addEventListener("click", () => {
    const popup = document.getElementById("citation-popup") as HTMLDivElement;
    if (popup) popup.style.display = "none";
  });

  // Toggle Dark/Light Theme inside Settings
  document.getElementById("btn-toggle-theme")?.addEventListener("click", () => {
    toggleThemeMode();
  });

  // Connect File input trigger inside chat views
  const chatFileInput = document.getElementById("chat-file-input") as HTMLInputElement;
  const btnChatAttach = document.getElementById("btn-chat-attach") as HTMLButtonElement;
  btnChatAttach?.addEventListener("click", () => {
    chatFileInput?.click();
  });

  chatFileInput?.addEventListener("change", async () => {
    const files = chatFileInput.files;
    if (!files) return;
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 10 * 1024 * 1024) {
        alert(`File ${file.name} exceeds the 10MB limit.`);
        continue;
      }
      
      let content = "";
      let dataUrl: string | undefined;
      
      if (file.type.startsWith("image/")) {
        dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });
        content = "[Image Base64 Encoded]";
      } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        content = await parsePDFDocument(file);
      } else {
        content = await file.text();
      }
      
      attachedFiles.push({
        name: file.name,
        type: file.type,
        content,
        dataUrl
      });
    }
    
    chatFileInput.value = "";
    renderAttachmentPreviews();
  });

  // Sidebar New Chat button trigger
  document.getElementById("btn-new-chat")?.addEventListener("click", () => {
    handleNewConversationTrigger();
  });
}

// ====================================================
// WINDOW GLOBAL EVENT LISTENERS
// ====================================================
function setupGlobalKeybindings() {
  window.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      const palette = document.getElementById("command-palette");
      const isHidden = palette?.classList.contains("hidden");
      toggleCommandPalette(!!isHidden);
    }
    
    if (e.key === "Escape") {
      toggleCommandPalette(false);
      const popup = document.getElementById("citation-popup") as HTMLDivElement;
      if (popup) popup.style.display = "none";
    }
  });

  document.getElementById("cmd-palette-input")?.addEventListener("input", (e) => {
    const text = (e.target as HTMLInputElement).value;
    renderCommandPaletteItems(text);
  });
}

// ====================================================
// SYSTEM ROOT INITIATION
// ====================================================
function init() {
  setupPlatformIdentity();
  setupRoutingListeners();
  setupInteractionListeners();
  setupGlobalKeybindings();
  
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
      state.activeProjectId = null;
      
      DOM.appContainer.classList.add("hidden");
      DOM.marketingContainer.classList.remove("hidden");
      DOM.marketingNav.classList.remove("hidden");
      navigateToRoute("/");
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
