import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import admin from "firebase-admin";
import jsonwebtoken from "jsonwebtoken";
import { DatabaseSync } from "node:sqlite";
import { classifyQuery, ResearchEngine } from "./research.js";

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3000;
const app = express();

// Initialize SQLite database
const dbPath = process.env.VERCEL ? "/tmp/luke.db" : "server/luke.db";
const db = new DatabaseSync(dbPath);
console.log(`[SQLite Database]: Native instance loaded at ${dbPath}`);

// Schema initialization
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    instructions TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );
  
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_id TEXT,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    sender TEXT NOT NULL,
    content TEXT NOT NULL,
    citations TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS document_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    embedding TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memories (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_id TEXT,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS library (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_id TEXT,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  -- Phase 4 Connectors & Audit Logs schema
  CREATE TABLE IF NOT EXISTS connector_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    access_token TEXT NOT NULL,
    scopes TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE(user_id, provider)
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_id TEXT,
    tool_id TEXT NOT NULL,
    action TEXT NOT NULL,
    permission TEXT NOT NULL,
    result TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

// Initialize Firebase Admin (safe fallback if project ID is missing)
const projectId = process.env.FIREBASE_PROJECT_ID || "luke-ai-69270";
try {
  admin.initializeApp({
    projectId: projectId
  });
  console.log(`[Firebase Admin]: Initialized securely for project: ${projectId}`);
} catch (e) {
  console.warn("[Firebase Admin]: Initialization failed, running with mock auth token validation.");
}

// Enable Middlewares
app.use(cors({
  origin: ["http://localhost:5173", "tauri://localhost"],
  methods: ["GET", "POST", "OPTIONS", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization", "x-luke-guest"]
}));
app.use(express.json());

// ====================================================
// AUTHENTICATION MIDDLEWARE
// ====================================================
async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    const isGuestRequest = req.headers["x-luke-guest"] === "true";
    if (isGuestRequest) {
      const clientIp = req.ip || "127.0.0.1";
      req.user = {
        uid: `guest-session-${clientIp.replace(/:/g, "-")}`,
        displayName: "Guest User",
        isGuest: true
      };
      return next();
    }
    return res.status(401).json({ error: "Missing authorization token." });
  }

  try {
    if (admin.apps.length > 0) {
      const decodedToken = await admin.auth().verifyIdToken(token);
      req.user = decodedToken;
      next();
    } else {
      const decodedMock = jsonwebtoken.decode(token);
      req.user = decodedMock || { uid: "mock-local-user", displayName: "Local Developer" };
      next();
    }
  } catch (err) {
    console.error("[Auth Error]: JWT verification failed:", err.message);
    res.status(403).json({ error: "Invalid or expired authorization token." });
  }
}

// ====================================================
// EMBEDDING ENGINE & HYBRID RETRIEVAL MECHANISMS
// ====================================================
function getTermWeights(text) {
  const tokens = text.toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .split(/\s+/)
    .filter(t => t.length > 2);
  const weights = {};
  tokens.forEach(t => {
    weights[t] = (weights[t] || 0) + 1;
  });
  const sum = Object.values(weights).reduce((a, b) => a + b * b, 0);
  const magnitude = Math.sqrt(sum);
  if (magnitude > 0) {
    Object.keys(weights).forEach(k => {
      weights[k] = weights[k] / magnitude;
    });
  }
  return weights;
}

function calculateCosineSimilarity(vec1, vec2) {
  let dot = 0;
  Object.keys(vec1).forEach(term => {
    if (vec2[term]) {
      dot += vec1[term] * vec2[term];
    }
  });
  return dot;
}

function getCosineSimilarityDense(v1, v2) {
  let dot = 0;
  let mag1 = 0;
  let mag2 = 0;
  for (let i = 0; i < v1.length; i++) {
    dot += v1[i] * v2[i];
    mag1 += v1[i] * v1[i];
    mag2 += v2[i] * v2[i];
  }
  if (mag1 === 0 || mag2 === 0) return 0;
  return dot / (Math.sqrt(mag1) * Math.sqrt(mag2));
}

async function getEmbeddingVector(text) {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey !== "your_gemini_api_key") {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${geminiKey}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { parts: [{ text }] }
        })
      });
      if (response.ok) {
        const data = await response.json();
        const vector = data.embedding?.values;
        if (vector) return { type: "dense", vector };
      }
    } catch (e) {
      console.warn("[Embeddings Warning]: Gemini embedding call failed, falling back to TF-IDF weights.", e.message);
    }
  }
  return { type: "sparse", vector: getTermWeights(text) };
}

function chunkText(rawText) {
  const paragraphs = rawText.split(/\n\s*\n|\n(?=[A-Z])/);
  const chunks = [];
  let currentChunk = "";
  for (let p of paragraphs) {
    p = p.trim();
    if (!p) continue;
    if ((currentChunk + " " + p).length < 1200) {
      currentChunk += (currentChunk ? " " : "") + p;
    } else {
      if (currentChunk) chunks.push(currentChunk);
      currentChunk = p;
    }
  }
  if (currentChunk) chunks.push(currentChunk);
  return chunks;
}

// ====================================================
// CONTEXT RESOLVER ENGINE
// ====================================================
async function resolveContext(prompt, userId, projectId) {
  let contextParts = [];
  let tokenCountEstimation = 0;
  let retrievedChunks = [];
  let retrievedMemories = [];
  let projectName = "Global Context";

  if (projectId) {
    const project = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(projectId, userId);
    if (project) {
      projectName = project.name;
      if (project.instructions) {
        contextParts.push(`[Project Instructions]: ${project.instructions}`);
        tokenCountEstimation += Math.round(project.instructions.length / 4);
      }
    }
  }

  // Retrieve memories
  const memories = db.prepare("SELECT * FROM memories WHERE user_id = ? AND (project_id = ? OR project_id IS NULL)").all(userId, projectId || null);
  const queryWords = prompt.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  
  memories.forEach(mem => {
    const match = queryWords.some(w => mem.content.toLowerCase().includes(w));
    if (match) {
      retrievedMemories.push(mem);
      contextParts.push(`[Saved Memory]: ${mem.content}`);
      tokenCountEstimation += Math.round(mem.content.length / 4);
    }
  });

  // Retrieve document chunks
  if (projectId) {
    const chunks = db.prepare("SELECT c.*, d.name as doc_name FROM document_chunks c JOIN documents d ON c.document_id = d.id WHERE c.project_id = ?").all(projectId);
    if (chunks.length > 0) {
      const queryEmb = await getEmbeddingVector(prompt);
      const scoredChunks = [];

      chunks.forEach(c => {
        let score = 0;
        try {
          const chunkEmb = JSON.parse(c.embedding);
          if (queryEmb.type === "dense" && chunkEmb.type === "dense") {
            score = getCosineSimilarityDense(queryEmb.vector, chunkEmb.vector);
          } else {
            score = calculateCosineSimilarity(
              queryEmb.type === "sparse" ? queryEmb.vector : getTermWeights(prompt),
              chunkEmb.type === "sparse" ? chunkEmb.vector : getTermWeights(c.content)
            );
          }
        } catch (e) {
          const overlap = queryWords.filter(w => c.content.toLowerCase().includes(w)).length;
          score = overlap / (queryWords.length + 1);
        }
        scoredChunks.push({ chunk: c, score });
      });

      scoredChunks.sort((a, b) => b.score - a.score);
      const topChunks = scoredChunks.filter(sc => sc.score > 0.05).slice(0, 3);

      topChunks.forEach(tc => {
        retrievedChunks.push({
          docName: tc.chunk.doc_name,
          content: tc.chunk.content,
          score: tc.score
        });
        contextParts.push(`[Document Reference: ${tc.chunk.doc_name}]: ${tc.chunk.content}`);
        tokenCountEstimation += Math.round(tc.chunk.content.length / 4);
      });
    }
  }

  return {
    contextText: contextParts.join("\n\n"),
    tokenCountEstimation,
    retrievedChunks,
    retrievedMemories,
    projectName
  };
}

// ====================================================
// WIKIPEDIA RESEARCH RETRIEVER (PHASE 2 PROTOTYPE)
// ====================================================
async function searchWikipedia(query) {
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`;
    const res = await fetch(searchUrl);
    const data = await res.json();
    if (!data.query || !data.query.search) return [];
    return data.query.search.slice(0, 3).map((item, idx) => ({
      index: idx + 1,
      title: item.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title)}`,
      snippet: item.snippet.replace(/<span class="searchmatch">/g, "").replace(/<\/span>/g, "")
    }));
  } catch (e) {
    console.error("[Research Error]: Wikipedia search failed:", e);
    return [];
  }
}

// ====================================================
// PHASE 4: TOOL REGISTRY & RUNTIME ENGINE
// ====================================================

const ToolRegistry = {
  tools: new Map(),

  register(tool) {
    this.tools.set(tool.id, tool);
  },

  get(id) {
    return this.tools.get(id);
  },

  list() {
    return Array.from(this.tools.values());
  }
};

// 1. search_project_documents
ToolRegistry.register({
  id: "search_project_documents",
  name: "Search Project Documents",
  description: "Scans uploaded document chunks inside the active project workspace.",
  category: "documents",
  riskLevel: "low",
  inputSchema: {
    type: "object",
    properties: { query: { type: "string" } },
    required: ["query"]
  },
  async execute(args, context) {
    if (!context.projectId) throw new Error("No active project selected.");
    const res = await resolveContext(args.query, context.userId, context.projectId);
    return res.retrievedChunks;
  }
});

// 2. get_project_context
ToolRegistry.register({
  id: "get_project_context",
  name: "Get Project Context",
  description: "Retrieves active project details, custom instructions, and scoped memory maps.",
  category: "projects",
  riskLevel: "low",
  inputSchema: { type: "object", properties: {} },
  async execute(args, context) {
    if (!context.projectId) throw new Error("No active project selected.");
    const project = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(context.projectId, context.userId);
    const memories = db.prepare("SELECT * FROM memories WHERE user_id = ? AND (project_id = ? OR project_id IS NULL)").all(context.userId, context.projectId);
    return { project, memories };
  }
});

// 3. search_library
ToolRegistry.register({
  id: "search_library",
  name: "Search Library",
  description: "Queries files and generated assets saved in the project library catalog.",
  category: "media",
  riskLevel: "low",
  inputSchema: { type: "object", properties: {} },
  async execute(args, context) {
    const items = db.prepare("SELECT id, name, type, created_at FROM library WHERE user_id = ? AND (project_id = ? OR project_id IS NULL)").all(context.userId, context.projectId);
    return items;
  }
});

// 4. create_project
ToolRegistry.register({
  id: "create_project",
  name: "Create Project",
  description: "Initializes a new project workspace container on the server.",
  category: "projects",
  riskLevel: "medium",
  inputSchema: {
    type: "object",
    properties: { name: { type: "string" }, instructions: { type: "string" } },
    required: ["name"]
  },
  async execute(args, context) {
    const id = `proj-${Date.now()}`;
    db.prepare("INSERT INTO projects (id, user_id, name, instructions, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id, context.userId, args.name, args.instructions || "", Date.now());
    return { id, name: args.name };
  }
});

// 5. create_memory
ToolRegistry.register({
  id: "create_memory",
  name: "Create Memory",
  description: "Saves a new explicit user memory string scoped to this workspace.",
  category: "projects",
  riskLevel: "medium",
  inputSchema: {
    type: "object",
    properties: { content: { type: "string" } },
    required: ["content"]
  },
  async execute(args, context) {
    const id = `mem-${Date.now()}`;
    db.prepare("INSERT INTO memories (id, user_id, project_id, content, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id, context.userId, context.projectId || null, args.content, Date.now());
    return { id, content: args.content };
  }
});

// 6. github_list_repos (Connector Tool)
ToolRegistry.register({
  id: "github_list_repos",
  name: "List GitHub Repositories",
  description: "Fetches lists of repositories connected to your GitHub account (READ only).",
  category: "connectors",
  riskLevel: "low",
  inputSchema: { type: "object", properties: {} },
  async execute(args, context) {
    const conn = db.prepare("SELECT * FROM connector_accounts WHERE user_id = ? AND provider = 'github'").get(context.userId);
    if (!conn) throw new Error("GitHub connector is disconnected. Please link your account in the Connectors view first.");
    
    const response = await fetch("https://api.github.com/user/repos?per_page=10&sort=updated", {
      headers: {
        "Authorization": `Bearer ${conn.access_token}`,
        "Accept": "application/vnd.github+json",
        "User-Agent": "LUKE-AI"
      }
    });
    if (!response.ok) throw new Error(`GitHub API returned: ${response.status}`);
    const data = await response.json();
    return data.map(r => ({ name: r.full_name, url: r.html_url, description: r.description }));
  }
});

// 7. github_list_issues (Connector Tool)
ToolRegistry.register({
  id: "github_list_issues",
  name: "List GitHub Issues",
  description: "Retrieves lists of open issues from a specified GitHub repository (READ only).",
  category: "connectors",
  riskLevel: "low",
  inputSchema: {
    type: "object",
    properties: { repo: { type: "string", description: "Format: owner/repo_name" } },
    required: ["repo"]
  },
  async execute(args, context) {
    const conn = db.prepare("SELECT * FROM connector_accounts WHERE user_id = ? AND provider = 'github'").get(context.userId);
    if (!conn) throw new Error("GitHub connector is disconnected.");
    
    const response = await fetch(`https://api.github.com/repos/${args.repo}/issues?state=open`, {
      headers: {
        "Authorization": `Bearer ${conn.access_token}`,
        "Accept": "application/vnd.github+json",
        "User-Agent": "LUKE-AI"
      }
    });
    if (!response.ok) throw new Error(`GitHub API returned: ${response.status}`);
    const data = await response.json();
    return data.map(i => ({ number: i.number, title: i.title, state: i.state, url: i.html_url }));
  }
});

// 8. github_create_issue (Connector Tool - MEDIUM RISK)
ToolRegistry.register({
  id: "github_create_issue",
  name: "Create GitHub Issue",
  description: "Creates a new issue inside a GitHub repository. Requires explicit permission approval.",
  category: "connectors",
  riskLevel: "medium",
  inputSchema: {
    type: "object",
    properties: {
      repo: { type: "string", description: "Format: owner/repo_name" },
      title: { type: "string" },
      body: { type: "string" }
    },
    required: ["repo", "title"]
  },
  async execute(args, context) {
    const conn = db.prepare("SELECT * FROM connector_accounts WHERE user_id = ? AND provider = 'github'").get(context.userId);
    if (!conn) throw new Error("GitHub connector is disconnected.");
    
    const response = await fetch(`https://api.github.com/repos/${args.repo}/issues`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${conn.access_token}`,
        "Accept": "application/vnd.github+json",
        "User-Agent": "LUKE-AI",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ title: args.title, body: args.body || "" })
    });
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`GitHub API failed: ${response.status} - ${errText}`);
    }
    const data = await response.json();
    return { number: data.number, title: data.title, url: data.html_url, status: "created" };
  }
});

// 9. research_web
ToolRegistry.register({
  id: "research_web",
  name: "Web Research Engine",
  description: "Queries web search engines for fresh, live groundings on recent events.",
  category: "research",
  riskLevel: "low",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string" },
      domains: { type: "array", items: { type: "string" } }
    },
    required: ["query"]
  },
  async execute(args, context) {
    const engine = new ResearchEngine();
    const results = await engine.performResearch(args.query, "RECENT", args.domains || []);
    return results.map(r => ({ title: r.title, url: r.url, excerpt: r.snippet }));
  }
});

// ====================================================
// CONNECTOR API ENDPOINTS
// ====================================================

app.get("/api/connectors/github/status", authenticateToken, (req, res) => {
  const conn = db.prepare("SELECT * FROM connector_accounts WHERE user_id = ? AND provider = 'github'").get(req.user.uid);
  if (conn) {
    res.json({ connected: true, scopes: JSON.parse(conn.scopes) });
  } else {
    res.json({ connected: false });
  }
});

app.post("/api/connectors/github/connect", authenticateToken, async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: "Missing GitHub PAT token." });

  try {
    // Validate token against GitHub API
    const response = await fetch("https://api.github.com/user", {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "User-Agent": "LUKE-AI"
      }
    });
    if (!response.ok) throw new Error("Invalid GitHub token.");
    const user = await response.json();

    const id = `conn-${Date.now()}`;
    const scopes = JSON.stringify(["repo", "read:org"]);
    
    // Save token securely on the server
    db.prepare(`
      INSERT INTO connector_accounts (id, user_id, provider, access_token, scopes, created_at) 
      VALUES (?, ?, 'github', ?, ?, ?)
      ON CONFLICT(user_id, provider) DO UPDATE SET access_token=excluded.access_token, created_at=excluded.created_at
    `).run(id, req.user.uid, token, scopes, Date.now());

    res.json({ success: true, username: user.login });
  } catch (err) {
    res.status(401).json({ error: "Failed to connect to GitHub. Verify your Personal Access Token." });
  }
});

app.post("/api/connectors/github/disconnect", authenticateToken, (req, res) => {
  db.prepare("DELETE FROM connector_accounts WHERE user_id = ? AND provider = 'github'").run(req.user.uid);
  res.json({ success: true });
});

// ====================================================
// PROJECTS ENDPOINTS
// ====================================================
app.post("/api/projects", authenticateToken, (req, res) => {
  const { name, instructions = "" } = req.body;
  if (!name) return res.status(400).json({ error: "Missing project name." });
  const id = `proj-${Date.now()}`;
  const stmt = db.prepare("INSERT INTO projects (id, user_id, name, instructions, created_at) VALUES (?, ?, ?, ?, ?)");
  stmt.run(id, req.user.uid, name, instructions, Date.now());
  res.json({ id, name, instructions });
});

app.get("/api/projects", authenticateToken, (req, res) => {
  const stmt = db.prepare("SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC");
  res.json(stmt.all(req.user.uid));
});

app.delete("/api/projects/:id", authenticateToken, (req, res) => {
  const id = req.params.id;
  const project = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(id, req.user.uid);
  if (!project) return res.status(403).json({ error: "Access denied." });
  
  db.prepare("DELETE FROM projects WHERE id = ?").run(id);
  db.prepare("DELETE FROM documents WHERE project_id = ?").run(id);
  db.prepare("DELETE FROM document_chunks WHERE project_id = ?").run(id);
  db.prepare("DELETE FROM conversations WHERE project_id = ?").run(id);
  db.prepare("DELETE FROM memories WHERE project_id = ?").run(id);
  db.prepare("DELETE FROM library WHERE project_id = ?").run(id);
  res.json({ success: true });
});

app.post("/api/projects/:id/instructions", authenticateToken, (req, res) => {
  const id = req.params.id;
  const { instructions } = req.body;
  const project = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(id, req.user.uid);
  if (!project) return res.status(403).json({ error: "Access denied." });
  
  db.prepare("UPDATE projects SET instructions = ? WHERE id = ?").run(instructions || "", id);
  res.json({ success: true, instructions });
});

// ====================================================
// CORE DOCUMENT INTELLIGENCE ENDPOINTS
// ====================================================
app.post("/api/documents", authenticateToken, async (req, res) => {
  const { name, type, content, projectId } = req.body;
  if (!name || !content || !projectId) return res.status(400).json({ error: "Missing document attributes." });
  
  const project = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(projectId, req.user.uid);
  if (!project) return res.status(403).json({ error: "Access denied to target project." });
  
  const docId = `doc-${Date.now()}`;
  db.prepare("INSERT INTO documents (id, user_id, project_id, name, type, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(docId, req.user.uid, projectId, name, type, content, Date.now());
    
  const chunks = chunkText(content);
  const chunkInsertStmt = db.prepare("INSERT INTO document_chunks (id, document_id, project_id, chunk_index, content, embedding, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
  
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const emb = await getEmbeddingVector(chunk);
    chunkInsertStmt.run(`chunk-${docId}-${i}`, docId, projectId, i, chunk, JSON.stringify(emb), Date.now());
  }
  
  res.json({ id: docId, name, chunksCount: chunks.length });
});

app.get("/api/documents", authenticateToken, (req, res) => {
  const { projectId } = req.query;
  if (!projectId) return res.status(400).json({ error: "Missing project id parameter." });
  
  const project = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(projectId, req.user.uid);
  if (!project) return res.status(403).json({ error: "Access denied." });
  
  const docs = db.prepare("SELECT id, name, type, created_at FROM documents WHERE project_id = ? ORDER BY created_at DESC").all(projectId);
  res.json(docs);
});

app.delete("/api/documents/:id", authenticateToken, (req, res) => {
  const id = req.params.id;
  const doc = db.prepare("SELECT * FROM documents WHERE id = ? AND user_id = ?").get(id, req.user.uid);
  if (!doc) return res.status(403).json({ error: "Access denied." });
  
  db.prepare("DELETE FROM documents WHERE id = ?").run(id);
  db.prepare("DELETE FROM document_chunks WHERE document_id = ?").run(id);
  res.json({ success: true });
});

// ====================================================
// CORE MEMORY VAULT ENDPOINTS
// ====================================================
app.post("/api/memories", authenticateToken, (req, res) => {
  const { content, projectId } = req.body;
  if (!content) return res.status(400).json({ error: "Missing memory text." });
  
  const lowerContent = content.toLowerCase();
  if (
    lowerContent.includes("ghp_") || 
    lowerContent.includes("sk-") || 
    lowerContent.includes("aiza") ||
    lowerContent.includes("password") ||
    lowerContent.includes("secret")
  ) {
    return res.status(400).json({ error: "LUKE memory protection policy blocked saving credential pattern." });
  }

  const id = `mem-${Date.now()}`;
  db.prepare("INSERT INTO memories (id, user_id, project_id, content, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(id, req.user.uid, projectId || null, content, Date.now());
  res.json({ id, content, projectId });
});

app.get("/api/memories", authenticateToken, (req, res) => {
  const { projectId } = req.query;
  let memories;
  if (projectId) {
    memories = db.prepare("SELECT * FROM memories WHERE user_id = ? AND (project_id = ? OR project_id IS NULL) ORDER BY created_at DESC").all(req.user.uid, projectId);
  } else {
    memories = db.prepare("SELECT * FROM memories WHERE user_id = ? AND project_id IS NULL ORDER BY created_at DESC").all(req.user.uid);
  }
  res.json(memories);
});

app.delete("/api/memories/:id", authenticateToken, (req, res) => {
  const id = req.params.id;
  const mem = db.prepare("SELECT * FROM memories WHERE id = ? AND user_id = ?").get(id, req.user.uid);
  if (!mem) return res.status(403).json({ error: "Access denied." });
  db.prepare("DELETE FROM memories WHERE id = ?").run(id);
  res.json({ success: true });
});

// ====================================================
// CORE LIBRARY ARCHIVE ENDPOINTS
// ====================================================
app.get("/api/library", authenticateToken, (req, res) => {
  const { projectId } = req.query;
  let items;
  if (projectId) {
    items = db.prepare("SELECT * FROM library WHERE user_id = ? AND (project_id = ? OR project_id IS NULL) ORDER BY created_at DESC").all(req.user.uid, projectId);
  } else {
    items = db.prepare("SELECT * FROM library WHERE user_id = ? ORDER BY created_at DESC").all(req.user.uid);
  }
  res.json(items);
});

app.delete("/api/library/:id", authenticateToken, (req, res) => {
  const id = req.params.id;
  const item = db.prepare("SELECT * FROM library WHERE id = ? AND user_id = ?").get(id, req.user.uid);
  if (!item) return res.status(403).json({ error: "Access denied." });
  db.prepare("DELETE FROM library WHERE id = ?").run(id);
  res.json({ success: true });
});

// ====================================================
// CHAT COMPLETIONS ENDPOINT (STREAMING SSE WITH CONTEXT & TOOLS)
// ====================================================
app.post("/api/chat", authenticateToken, async (req, res) => {
  const { prompt, history = [], projectId } = req.body;

  if (!prompt) return res.status(400).json({ error: "Missing prompt payload." });

  // Enforce project access permission check
  if (projectId) {
    const project = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(projectId, req.user.uid);
    if (!project) return res.status(403).json({ error: "Access denied to project workspace." });
  }

  // Set SSE Headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // 1. CONTEXT RESOLUTION
  const contextRes = await resolveContext(prompt, req.user.uid, projectId);
  res.write(`data: ${JSON.stringify({ type: "context_resolved", context: contextRes })}\n\n`);

  // 2. INTENT & TOOL DETECTION CLASS-IFIER
  const queryType = classifyQuery(prompt);
  let intent = "static";
  
  const normalizedPrompt = prompt.toLowerCase().trim();
  if (
    normalizedPrompt.includes("create an image") ||
    normalizedPrompt.includes("generate an image") ||
    normalizedPrompt.includes("generate a picture") ||
    normalizedPrompt.includes("draw a")
  ) {
    intent = "media";
  } else if (queryType !== "STATIC") {
    intent = "live";
  }

  res.write(`data: ${JSON.stringify({ type: "route", intent })}\n\n`);

  // 3. MEDIA GENERATION
  if (intent === "media") {
    res.write(`data: ${JSON.stringify({ type: "status", status: "Selecting image model..." })}\n\n`);
    await handleImageGeneration(prompt, projectId, req.user.uid, res);
    return res.end();
  }

  // 4. CHECK AGENTIC CONNECTORS / INTERNAL TOOLS TRIGGERS
  // Check if query wants GitHub connector tools
  if (normalizedPrompt.includes("github") || normalizedPrompt.includes("repo") || normalizedPrompt.includes("issue")) {
    
    // Evaluate if user wants list repositories
    if (normalizedPrompt.includes("repos") || normalizedPrompt.includes("repositories")) {
      res.write(`data: ${JSON.stringify({ type: "status", status: "Accessing GitHub repositories..." })}\n\n`);
      
      const auditId = `aud-${Date.now()}`;
      db.prepare("INSERT INTO audit_logs (id, user_id, project_id, tool_id, action, permission, result, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(auditId, req.user.uid, projectId || null, "github_list_repos", "List repos", "external_api_read", "executed_success", Date.now());
        
      try {
        const repoTool = ToolRegistry.get("github_list_repos");
        const repos = await repoTool.execute({}, { userId: req.user.uid, projectId });
        res.write(`data: ${JSON.stringify({ type: "token", token: `Here are your recently updated GitHub repositories:\n\n` + repos.map(r => `* [**${r.name}**](${r.url}) - ${r.description || "No description"}`).join("\n") })}\n\n`);
      } catch (err) {
        res.write(`data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`);
      }
      return res.end();
    }

    // Evaluate if user wants list issues
    if (normalizedPrompt.includes("issues")) {
      const match = prompt.match(/(\w+[\w-]*\/\w+[\w-]*)/); // Extract repo format owner/repo
      const repo = match ? match[1] : null;
      
      if (repo) {
        res.write(`data: ${JSON.stringify({ type: "status", status: `Fetching issues for ${repo}...` })}\n\n`);
        const auditId = `aud-${Date.now()}`;
        db.prepare("INSERT INTO audit_logs (id, user_id, project_id, tool_id, action, permission, result, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .run(auditId, req.user.uid, projectId || null, "github_list_issues", `List issues from ${repo}`, "external_api_read", "executed_success", Date.now());

        try {
          const issuesTool = ToolRegistry.get("github_list_issues");
          const issues = await issuesTool.execute({ repo }, { userId: req.user.uid, projectId });
          const textOut = issues.length === 0 ? "No open issues found." : issues.map(i => `* **#${i.number}** [${i.title}](${i.url}) (${i.state})`).join("\n");
          res.write(`data: ${JSON.stringify({ type: "token", token: `Open issues in **${repo}**:\n\n` + textOut })}\n\n`);
        } catch (err) {
          res.write(`data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`);
        }
        return res.end();
      }
    }

    // Evaluate if user wants to create an issue (Medium risk - requires approval)
    if (normalizedPrompt.includes("create") && normalizedPrompt.includes("issue")) {
      const match = prompt.match(/(\w+[\w-]*\/\w+[\w-]*)/);
      const repo = match ? match[1] : null;
      if (repo) {
        const titleMatch = prompt.match(/title\s+["'](.+?)["']/i) || prompt.match(/named\s+["'](.+?)["']/i);
        const title = titleMatch ? titleMatch[1] : "LUKE Auto-Generated Issue";
        
        // SUSPEND and request client approval
        const toolCallId = `call-${Date.now()}`;
        res.write(`data: ${JSON.stringify({ 
          type: "approval_required", 
          toolCallId, 
          toolName: "github_create_issue", 
          arguments: { repo, title, body: "Generated by LUKE AI operating layer." } 
        })}\n\n`);
        return res.end();
      }
    }
  }

  // 5. STANDARD TEXT STREAM OR LIVE SEARCH RESEARCH
  let finalSystemPrompt = "You are LUKE, a helpful and precise personal AI operating layer.";
  if (contextRes.contextText) {
    finalSystemPrompt += `\n\nResolved Context:\n${contextRes.contextText}`;
  }

  let citations = [];

  if (intent === "live") {
    res.write(`data: ${JSON.stringify({ type: "status", status: "Searching current sources..." })}\n\n`);
    
    const domains = [];
    if (queryType === "SOURCE-SPECIFIC") {
      const domainMatch = prompt.match(/\b([\w-]+\.(?:com|org|net|gov|edu|io))\b/);
      if (domainMatch) domains.push(domainMatch[1]);
    }

    const engine = new ResearchEngine();
    const researchResults = await engine.performResearch(prompt, queryType, domains);

    res.write(`data: ${JSON.stringify({ type: "status", status: "Reviewing sources..." })}\n\n`);
    await new Promise(r => setTimeout(r, 400));
    res.write(`data: ${JSON.stringify({ type: "status", status: "Comparing evidence..." })}\n\n`);

    citations = researchResults.map((r, idx) => ({
      index: idx + 1,
      title: r.title,
      url: r.url,
      snippet: r.snippet
    }));

    if (citations.length > 0) {
      const contextBlocks = citations.map(c => `[Source ${c.index}] Title: ${c.title}\nURL: ${c.url}\nContent Snippet: ${c.snippet}`).join("\n\n");
      
      finalSystemPrompt += `\n\nYou are grounded in the following live search results. Synthesize them to answer the user query.
Use inline citations like [1] or [2] matching the source index numbers when referencing facts. Do not make up facts.

Search Context:
${contextBlocks}`;
    } else {
      res.write(`data: ${JSON.stringify({ type: "token", token: "I couldn't verify this with current sources." })}\n\n`);
      return res.end();
    }
  }

  res.write(`data: ${JSON.stringify({ type: "status", status: "Generating result..." })}\n\n`);

  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (!openRouterKey || openRouterKey === "your_openrouter_api_key") {
    await runMockStream(res, citations);
    return res.end();
  }

  const messages = [
    { role: "system", content: finalSystemPrompt },
    ...history.map(h => ({ role: h.sender === "user" ? "user" : "assistant", content: h.content })),
    { role: "user", content: prompt }
  ];

  await streamOpenRouter(messages, res, citations);
  res.end();
});

// ====================================================
// PHASE 4: MULTI-TURN APPROVAL ENDPOINT
// ====================================================
app.post("/api/chat/approve", authenticateToken, async (req, res) => {
  const { toolCallId, approved, toolName, arguments: args, projectId } = req.body;
  
  if (!toolCallId || !toolName || args === undefined) {
    return res.status(400).json({ error: "Missing required approval attributes." });
  }

  const auditId = `aud-${Date.now()}`;
  const resultState = approved ? "approved" : "denied";
  
  // Log permission response in audit trail
  db.prepare("INSERT INTO audit_logs (id, user_id, project_id, tool_id, action, permission, result, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(auditId, req.user.uid, projectId || null, toolName, `Approve tool: ${toolName}`, "external_api_write", resultState, Date.now());

  if (!approved) {
    return res.json({ 
      success: false, 
      content: `LUKE operation denied. The action to create the issue was declined by the user.` 
    });
  }

  try {
    const tool = ToolRegistry.get(toolName);
    if (!tool) throw new Error("Requested tool not found.");
    
    // Execute tool
    const result = await tool.execute(args, { userId: req.user.uid, projectId });
    
    // Return structured tool result metadata to client
    res.json({
      success: true,
      content: `LUKE executed the action successfully.\n\nCreated issue **#${result.number}** in repository [**${args.repo}**](${result.url}).`,
      toolResult: result
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to execute approved action." });
  }
});

// ====================================================
// IMAGE ROUTER FLOW
// ====================================================
async function handleImageGeneration(prompt, projectId, userId, res) {
  const cleanPrompt = prompt
    .replace(/create an image of/gi, "")
    .replace(/generate an image of/gi, "")
    .replace(/draw/gi, "")
    .trim();

  const geminiKey = process.env.GEMINI_API_KEY;
  let assetUrl = null;
  let provider = "pollinations";
  let model = "pollinations-flux";

  if (geminiKey && geminiKey !== "your_gemini_api_key") {
    try {
      res.write(`data: ${JSON.stringify({ type: "status", status: "Generating image..." })}\n\n`);
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${geminiKey}`;
      const response = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: cleanPrompt }] }]
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        const base64Data = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        const mimeType = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.mimeType || "image/png";
        
        if (base64Data) {
          assetUrl = `data:${mimeType};base64,${base64Data}`;
          provider = "gemini";
          model = "gemini-2.5-flash-image";
        }
      }
    } catch (e) {
      console.warn("[Image Router]: Gemini Image failed, activating self-healing Pollinations fallback...", e.message);
      res.write(`data: ${JSON.stringify({ type: "status", status: "Switched to secondary model..." })}\n\n`);
    }
  }

  if (!assetUrl) {
    try {
      res.write(`data: ${JSON.stringify({ type: "status", status: "Generating image..." })}\n\n`);
      const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=512&height=512&nologo=true`;
      
      const response = await fetch(pollinationsUrl);
      if (!response.ok) throw new Error("Pollinations API unreachable.");
      
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const base64Data = buffer.toString("base64");
      
      assetUrl = `data:image/jpeg;base64,${base64Data}`;
    } catch (err) {
      console.error("[Image Router Error]: Both image models failed.", err);
      res.write(`data: ${JSON.stringify({ type: "error", error: "LUKE couldn't complete the image request right now." })}\n\n`);
      return;
    }
  }

  if (assetUrl) {
    const assetId = `asset-${Date.now()}`;
    const asset = {
      id: assetId,
      type: "image",
      url: assetUrl,
      provider,
      model,
      createdAt: Date.now()
    };

    db.prepare("INSERT INTO library (id, user_id, project_id, type, name, url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(assetId, userId, projectId || null, "image", `Image: ${cleanPrompt.substring(0, 30)}`, assetUrl, Date.now());

    res.write(`data: ${JSON.stringify({ type: "asset", asset })}\n\n`);
  }
}

// ====================================================
// OPENROUTER INTEGRATION & STREAMING
// ====================================================
async function streamOpenRouter(messages, res, citations, model = "google/gemma-2-9b-it:free") {
  const url = "https://openrouter.ai/api/v1/chat/completions";
  const options = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "HTTP-Referer": "https://luke.ai",
      "X-Title": "LUKE AI"
    },
    body: JSON.stringify({
      model: model,
      messages: messages,
      stream: true
    })
  };

  try {
    const response = await fetch(url, options);
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenRouter returned: ${response.status} - ${errText}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();

      for (const line of lines) {
        const cleanLine = line.trim();
        if (cleanLine.startsWith("data: ")) {
          const dataText = cleanLine.substring(6);
          if (dataText === "[DONE]") continue;

          try {
            const parsed = JSON.parse(dataText);
            const token = parsed.choices?.[0]?.delta?.content || "";
            if (token) {
              res.write(`data: ${JSON.stringify({ type: "token", token })}\n\n`);
            }
          } catch (e) {
            // No token
          }
        }
      }
    }

    if (citations.length > 0) {
      res.write(`data: ${JSON.stringify({ type: "citations", citations })}\n\n`);
    }

  } catch (err) {
    console.warn(`[Router Warning]: OpenRouter model ${model} failed, launching fallback...`, err.message);
    if (model !== "meta-llama/llama-3-8b-instruct:free") {
      res.write(`data: ${JSON.stringify({ type: "status", status: "LUKE switched to another available model..." })}\n\n`);
      return await streamOpenRouter(messages, res, citations, "meta-llama/llama-3-8b-instruct:free");
    }
    console.error("[Router Error]: Primary and backup models failed.", err);
    res.write(`data: ${JSON.stringify({ type: "error", error: "I couldn't complete that request right now." })}\n\n`);
  }
}

// ====================================================
// DEVELOPMENT MOCK SSE STREAM
// ====================================================
async function runMockStream(res, citations) {
  const sampleResponse = `I am executing in local development mock mode. To connect me to live models, configure your \`OPENROUTER_API_KEY\` in the \`server/.env\` file.\n\nHere is how I process live queries: if you ask for news or weather, I search Wikipedia, extract evidence context, and construct inline references. For example, Wikipedia reports standard references index [1] and document mappings [2].`;
  const words = sampleResponse.split(" ");
  
  for (const word of words) {
    await new Promise(resolve => setTimeout(resolve, 80));
    res.write(`data: ${JSON.stringify({ type: "token", token: word + " " })}\n\n`);
  }

  if (citations.length > 0) {
    res.write(`data: ${JSON.stringify({ type: "citations", citations })}\n\n`);
  }
}

// ====================================================
// SERVER LISTENER
// ====================================================
if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`[LUKE AI Gateway]: Running on port ${PORT}`);
  });
}
export { db, ToolRegistry, app };
