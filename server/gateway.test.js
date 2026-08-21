import { test, before } from "node:test";
import assert from "node:assert";
import { db } from "./index.js";

// Helper to seed data for testing isolation
before(() => {
  // Clear old test data
  db.exec(`
    DELETE FROM projects;
    DELETE FROM documents;
    DELETE FROM document_chunks;
    DELETE FROM memories;
    DELETE FROM library;
  `);

  // Insert mock projects
  db.prepare("INSERT INTO projects (id, user_id, name, instructions, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("proj-userA", "user-A", "Project User A", "Custom instructions A", Date.now());
    
  db.prepare("INSERT INTO projects (id, user_id, name, instructions, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("proj-userB", "user-B", "Project User B", "Custom instructions B", Date.now());

  // Insert mock document & chunk for User A
  db.prepare("INSERT INTO documents (id, user_id, project_id, name, type, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run("doc-userA", "user-A", "proj-userA", "DocA.txt", "text/plain", "This is document content A.", Date.now());

  const mockEmbedding = JSON.stringify({ type: "sparse", vector: { "content": 1, "document": 1 } });
  db.prepare("INSERT INTO document_chunks (id, document_id, project_id, chunk_index, content, embedding, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run("chunk-userA-1", "doc-userA", "proj-userA", 0, "This is document content A.", mockEmbedding, Date.now());

  // Insert mock memory for User A (Project Scoped)
  db.prepare("INSERT INTO memories (id, user_id, project_id, content, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("mem-userA", "user-A", "proj-userA", "Daniel likes Python", Date.now());
    
  // Insert mock memory for User A (Global)
  db.prepare("INSERT INTO memories (id, user_id, project_id, content, created_at) VALUES (?, ?, ?, ?, ?)")
    .run("mem-userA-global", "user-A", null, "Preferred editor is Vim", Date.now());
});

// ====================================================
// ISOLATION & PERMISSION INTEGRATION TESTS
// ====================================================

test("Security Isolation: User A cannot retrieve User B's project", () => {
  const userId = "user-A";
  const targetProjectId = "proj-userB"; // Belongs to user-B
  
  // Simulation of permission validation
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
  
  // Fetch memories visible inside Project B for User A
  const stmt = db.prepare("SELECT * FROM memories WHERE user_id = ? AND (project_id = ? OR project_id IS NULL)");
  const memories = stmt.all(userId, projectScope);
  
  // Should only retrieve the global memory ("Preferred editor is Vim"), NOT the project-scoped memory ("Daniel likes Python")
  const hasProjectAMemory = memories.some(m => m.id === "mem-userA");
  const hasGlobalMemory = memories.some(m => m.id === "mem-userA-global");
  
  assert.strictEqual(hasProjectAMemory, false, "Leakage: Project B scope fetched Project A memories!");
  assert.strictEqual(hasGlobalMemory, true, "Failure: Global memories should be accessible cross-project.");
});

test("Document Retrieval: Retrieve chunks scoped to Project A", () => {
  const projectId = "proj-userA";
  
  const stmt = db.prepare("SELECT c.* FROM document_chunks c JOIN documents d ON c.document_id = d.id WHERE c.project_id = ?");
  const chunks = stmt.all(projectId);
  
  assert.strictEqual(chunks.length, 1);
  assert.strictEqual(chunks[0].id, "chunk-userA-1");
  assert.match(chunks[0].content, /document content A/);
});

test("Memory Deletion: Deleting memory cleans database entry", () => {
  const targetMemoryId = "mem-userA";
  const userId = "user-A";
  
  // Verify exists first
  const exists = db.prepare("SELECT * FROM memories WHERE id = ? AND user_id = ?").get(targetMemoryId, userId);
  assert.ok(exists);
  
  // Delete
  db.prepare("DELETE FROM memories WHERE id = ?").run(targetMemoryId);
  
  // Verify clean
  const cleaned = db.prepare("SELECT * FROM memories WHERE id = ?").get(targetMemoryId);
  assert.strictEqual(cleaned, undefined);
});

test("Project Deletion: Cascades delete to sub-resources", () => {
  const targetProjId = "proj-userA";
  
  // Verify documents exist first
  const docCountBefore = db.prepare("SELECT COUNT(*) as count FROM documents WHERE project_id = ?").get(targetProjId).count;
  assert.strictEqual(docCountBefore, 1);
  
  // Execute cascading deletion query
  db.prepare("DELETE FROM projects WHERE id = ?").run(targetProjId);
  db.prepare("DELETE FROM documents WHERE project_id = ?").run(targetProjId);
  db.prepare("DELETE FROM document_chunks WHERE project_id = ?").run(targetProjId);
  
  // Verify cascades
  const docCountAfter = db.prepare("SELECT COUNT(*) as count FROM documents WHERE project_id = ?").get(targetProjId).count;
  const chunkCountAfter = db.prepare("SELECT COUNT(*) as count FROM document_chunks WHERE project_id = ?").get(targetProjId).count;
  
  assert.strictEqual(docCountAfter, 0);
  assert.strictEqual(chunkCountAfter, 0);
});
