import { test } from "node:test";
import assert from "node:assert";

// Mock intent classifier function to match server/index.js logic
function classifyIntent(prompt) {
  const normalizedPrompt = prompt.toLowerCase().trim();
  if (
    normalizedPrompt.includes("create an image") ||
    normalizedPrompt.includes("generate an image") ||
    normalizedPrompt.includes("generate a picture") ||
    normalizedPrompt.includes("draw a")
  ) {
    return "media";
  } else if (
    normalizedPrompt.includes("latest") ||
    normalizedPrompt.includes("news") ||
    normalizedPrompt.includes("current") ||
    normalizedPrompt.includes("today") ||
    normalizedPrompt.includes("recent") ||
    normalizedPrompt.includes("weather") ||
    normalizedPrompt.includes("price")
  ) {
    return "live";
  }
  return "static";
}

// Mock fallback logic
function resolveModelWithFallback(primaryModel, isPrimaryHealthy) {
  if (!isPrimaryHealthy) {
    return {
      activeModel: "meta-llama/llama-3-8b-instruct:free",
      status: "fallback",
      message: "LUKE switched to another available model"
    };
  }
  return {
    activeModel: primaryModel,
    status: "success"
  };
}

// Mock token validation helper
function validateAuthorization(header) {
  if (!header || !header.startsWith("Bearer ")) {
    return { valid: false, error: "Missing authorization token." };
  }
  const token = header.split(" ")[1];
  if (token === "invalid-mock-token") {
    return { valid: false, error: "Invalid or expired authorization token." };
  }
  return { valid: true, user: { uid: "test-uid" } };
}

// ====================================================
// GATEWAY TEST CASES
// ====================================================

test("Intent Classifier: Static Prompts", () => {
  const intent = classifyIntent("Explain recursion in Python");
  assert.strictEqual(intent, "static");
});

test("Intent Classifier: Live Queries", () => {
  const intent1 = classifyIntent("What are the latest AI developments?");
  const intent2 = classifyIntent("Weather today in Seattle");
  assert.strictEqual(intent1, "live");
  assert.strictEqual(intent2, "live");
});

test("Intent Classifier: Media Generations", () => {
  const intent = classifyIntent("Create an image of a dog running on water");
  assert.strictEqual(intent, "media");
});

test("Resilient Fallbacks: Healthy Primary Model", () => {
  const result = resolveModelWithFallback("google/gemma-2-9b-it:free", true);
  assert.strictEqual(result.status, "success");
  assert.strictEqual(result.activeModel, "google/gemma-2-9b-it:free");
});

test("Resilient Fallbacks: Failover Trigger", () => {
  const result = resolveModelWithFallback("google/gemma-2-9b-it:free", false);
  assert.strictEqual(result.status, "fallback");
  assert.strictEqual(result.activeModel, "meta-llama/llama-3-8b-instruct:free");
  assert.match(result.message, /switched to another available model/);
});

test("Authentication Verification: Reject Empty Headers", () => {
  const result = validateAuthorization(null);
  assert.strictEqual(result.valid, false);
  assert.match(result.error, /Missing authorization token/);
});

test("Authentication Verification: Reject Bad Tokens", () => {
  const result = validateAuthorization("Bearer invalid-mock-token");
  assert.strictEqual(result.valid, false);
  assert.match(result.error, /Invalid or expired authorization token/);
});

test("Authentication Verification: Accept Valid Tokens", () => {
  const result = validateAuthorization("Bearer valid-mock-token");
  assert.strictEqual(result.valid, true);
  assert.strictEqual(result.user.uid, "test-uid");
});
