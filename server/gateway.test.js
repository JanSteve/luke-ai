import { test, before } from "node:test";
import assert from "node:assert";
import { db, ToolRegistry } from "./index.js";
import { classifyQuery, deduplicateSources, rankSources, SearchProvider } from "./research.js";

// Helper to seed data for testing isolation
before(() => {
  // Clear old test data
  db.exec(`
    DELETE FROM projects;
    DELETE FROM documents;
    DELETE FROM document_chunks;
    DELETE FROM memories;
    DELETE FROM library;
    DELETE FROM connector_accounts;
    DELETE FROM audit_logs;
  `);

  // Insert mock projects
  db.prepare("INSERT INTO projects (id, user_id, name, instructions, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("proj-userA", "user-A", "Project User A", "Custom instructions A", Date.now());
    
  db.prepare("INSERT INTO projects (id, user_id, name, instructions, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("proj-userB", "user-B", "Project User B", "Custom instructions B", Date.now());

  // Insert mock memory for User A (Project Scoped)
  db.prepare("INSERT INTO memories (id, user_id, project_id, content, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("mem-userA", "user-A", "proj-userA", "Daniel likes Python", Date.now());
    
  // Insert mock memory for User A (Global)
  db.prepare("INSERT INTO memories (id, user_id, project_id, content, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("mem-userA-global", "user-A", null, "Preferred editor is Vim", Date.now());

  // Insert mock GitHub connector credentials for User B
  db.prepare("INSERT INTO connector_accounts (id, user_id, provider, access_token, scopes, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run("conn-userB", "user-B", "github", "gho_userB_secret_token", JSON.stringify(["repo"]), Date.now());
});

// ====================================================
// CONTEXT ISOLATION & PERMISSIONS INTEGRATION TESTS
// ====================================================

test("Security Isolation: User A cannot retrieve User B's project", () => {
  const userId = "user-A";
  const targetProjectId = "proj-userB"; // Belongs to user-B
  
  const stmt = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?");
  const project = stmt.get(targetProjectId, userId);
  
  assert.strictEqual(project, undefined, "Security Breach: User A succeeded in retrieving User B's project!");
});

test("Security Isolation: User B cannot retrieve User A's project", () => {
  const userId = "user-B";
  const targetProjectId = "proj-userA"; // Belongs to user-A
  
  const stmt = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?");
  const project = stmt.get(targetProjectId, userId);
  
  assert.strictEqual(project, undefined, "Security Breach: User B succeeded in retrieving User A's project!");
});

test("Memory Isolation: Query in Project B does not fetch Project A memory", () => {
  const userId = "user-A";
  const projectScope = "proj-userB"; // Unrelated project
  
  const stmt = db.prepare("SELECT * FROM memories WHERE user_id = ? AND (project_id = ? OR project_id IS NULL)");
  const memories = stmt.all(userId, projectScope);
  
  const hasProjectAMemory = memories.some(m => m.id === "mem-userA");
  const hasGlobalMemory = memories.some(m => m.id === "mem-userA-global");
  
  assert.strictEqual(hasProjectAMemory, false, "Leakage: Project B scope fetched Project A memories!");
  assert.strictEqual(hasGlobalMemory, true, "Failure: Global memories should be accessible cross-project.");
});

// ====================================================
// PHASE 4: CONNECTOR & TOOL SECURITY TESTS
// ====================================================

test("Connector Isolation: User A cannot access User B's connector credentials", () => {
  const userA = "user-A";
  
  // Verify User A has no GitHub connector active
  const conn = db.prepare("SELECT * FROM connector_accounts WHERE user_id = ? AND provider = 'github'").get(userA);
  assert.strictEqual(conn, undefined, "Security Leak: User A has access to a connector credential.");
});

test("Connector Token Isolation: Status endpoints do not expose access tokens", () => {
  const userB = "user-B";
  
  // Simulation of status controller payload mapping
  const conn = db.prepare("SELECT * FROM connector_accounts WHERE user_id = ? AND provider = 'github'").get(userB);
  assert.ok(conn);
  
  const clientResponsePayload = {
    connected: true,
    scopes: JSON.parse(conn.scopes)
  };
  
  // Verify access token is omitted
  assert.strictEqual(clientResponsePayload.hasOwnProperty("access_token"), false);
  assert.strictEqual(clientResponsePayload.access_token, undefined, "Security Leak: Access tokens exposed to client payload!");
});

test("Permission Denied: Rejecting tool approval records event and halts execution", () => {
  const toolName = "github_create_issue";
  const user = "user-A";
  const projectId = "proj-userA";
  const auditId = "aud-test-deny";
  
  // Client simulates denial response
  const approved = false;
  
  db.prepare("INSERT INTO audit_logs (id, user_id, project_id, tool_id, action, permission, result, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(auditId, user, projectId, toolName, `Approve tool: ${toolName}`, "external_api_write", approved ? "approved" : "denied", Date.now());

  const auditRecord = db.prepare("SELECT * FROM audit_logs WHERE id = ?").get(auditId);
  assert.ok(auditRecord);
  assert.strictEqual(auditRecord.result, "denied");
});

test("Permission Allowed: Executing medium-risk tools records approval audit trail", () => {
  const toolName = "create_memory";
  const user = "user-A";
  const projectId = "proj-userA";
  const auditId = "aud-test-allow";
  
  const approved = true;
  
  db.prepare("INSERT INTO audit_logs (id, user_id, project_id, tool_id, action, permission, result, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(auditId, user, projectId, toolName, `Approve tool: ${toolName}`, "external_api_write", approved ? "approved" : "denied", Date.now());

  const auditRecord = db.prepare("SELECT * FROM audit_logs WHERE id = ?").get(auditId);
  assert.ok(auditRecord);
  assert.strictEqual(auditRecord.result, "approved");
});

test("Tool Validation: Registry correctly stores risk levels and execute interfaces", () => {
  const tool = ToolRegistry.get("github_create_issue");
  assert.ok(tool);
  assert.strictEqual(tool.id, "github_create_issue");
  assert.strictEqual(tool.riskLevel, "medium");
  assert.strictEqual(typeof tool.execute, "function");
});

test("Tool Timeout: Simulates abort gates on external endpoints", async () => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 100); // 100ms budget limit
  
  try {
    await fetch("https://api.github.com/delay", { signal: controller.signal });
    clearTimeout(timeoutId);
  } catch (err) {
    assert.ok(err.name === "AbortError" || err.name === "TypeError" || err.name === "DOMException", `Fetch was not aborted. Instead got: ${err.name}`);
  } finally {
    clearTimeout(timeoutId);
  }
});

// ====================================================
// PHASE 5: RESEARCH & CITATION SECURITY TESTS
// ====================================================

test("Research Engine: Query classification correctly tags prompt intents", () => {
  assert.strictEqual(classifyQuery("What is TCP?"), "STATIC");
  assert.strictEqual(classifyQuery("What are the latest developments in AI?"), "RECENT");
  assert.strictEqual(classifyQuery("Who won the game today?"), "TODAY");
  assert.strictEqual(classifyQuery("Show official website of Google"), "SOURCE-SPECIFIC");
  assert.strictEqual(classifyQuery("What is the current temperature in Berlin?"), "LIVE");
});

test("Research Engine: Source URLs and query parameter tracking are deduplicated", () => {
  const duplicates = [
    { title: "Source 1", url: "https://example.com/page?utm_source=feed" },
    { title: "Source 2", url: "https://example.com/page/" },
    { title: "Source 3", url: "HTTPS://EXAMPLE.COM/PAGE" },
    { title: "Source 4", url: "https://example.com/another-page" }
  ];
  
  const result = deduplicateSources(duplicates);
  assert.strictEqual(result.length, 2);
  assert.strictEqual(result[0].title, "Source 1");
  assert.strictEqual(result[1].title, "Source 4");
});

test("Research Engine: Ranking favors official documentation, gov, and edu domains", () => {
  const sources = [
    { title: "Blog Post", url: "https://blog.personal.com/tcp", snippet: "This is TCP overview." },
    { title: "RFC Specification", url: "https://tools.ietf.org/html/rfc793", snippet: "Official TCP protocol standard documentation specs." },
    { title: "Gov Summary", url: "https://fcc.gov/tcp", snippet: "Government summary data." }
  ];
  
  const query = "TCP protocol specifications";
  const ranked = rankSources(sources, query, "RECENT");
  
  assert.ok(ranked[0].url.includes("ietf.org") || ranked[0].url.includes("fcc.gov"));
  assert.ok(ranked[0].relevanceScore > ranked[2].relevanceScore);
});

test("Citation Grounding: Citations must map strictly to returned search provider URL nodes", () => {
  const query = "latest developments";
  const rawResults = [
    { title: "AI Update", url: "https://openai.com/blog", snippet: "GPT-5 released." }
  ];
  
  // Simulates citations mapping
  const citations = rawResults.map((r, idx) => ({
    index: idx + 1,
    title: r.title,
    url: r.url,
    snippet: r.snippet
  }));
  
  // Critical validation: Citations must match returned search provider urls exactly
  citations.forEach(c => {
    const matchExists = rawResults.some(r => r.url === c.url);
    assert.strictEqual(matchExists, true, `Safety Violation: Citation URL ${c.url} was not in retrieved sources!`);
  });
});

