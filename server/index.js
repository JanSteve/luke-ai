import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import admin from "firebase-admin";
import jsonwebtoken from "jsonwebtoken";

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3000;
const app = express();

// Initialize Firebase Admin (safe fallback if project ID is missing)
const projectId = process.env.FIREBASE_PROJECT_ID || "luke-ai-69270";
try {
  admin.initializeApp({
    projectId: projectId
  });
  console.log(`[Firebase Admin]: Initialized securely for project: ${projectId}`);
} catch (e) {
  console.warn("[Firebase Admin]: Initialization failed, running with mock auth token validation.", e);
}

// Enable Middlewares
app.use(cors({
  origin: ["http://localhost:5173", "tauri://localhost"],
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json());

// ====================================================
// AUTHENTICATION MIDDLEWARE
// ====================================================
async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    // Check if client requests Guest session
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
    // If Admin SDK is initialized, verify ID Token
    if (admin.apps.length > 0) {
      const decodedToken = await admin.auth().verifyIdToken(token);
      req.user = decodedToken;
      next();
    } else {
      // Mock validation for local development if Firebase SDK is unavailable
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
// UTILITY: WIKIPEDIA RESEARCH SEARCH
// ====================================================
async function searchWikipedia(query) {
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`;
    const res = await fetch(searchUrl);
    const data = await res.json();
    
    if (!data.query || !data.query.search) return [];
    
    const results = data.query.search.slice(0, 3).map((item, idx) => ({
      index: idx + 1,
      title: item.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title)}`,
      snippet: item.snippet.replace(/<span class="searchmatch">/g, "").replace(/<\/span>/g, "")
    }));
    return results;
  } catch (e) {
    console.error("[Research Error]: Wikipedia fetch failed:", e);
    return [];
  }
}

// ====================================================
// CHAT COMPLETIONS ENDPOINT (STREAMING SSE)
// ====================================================
app.post("/api/chat", authenticateToken, async (req, res) => {
  const { prompt, history = [] } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: "Missing prompt payload." });
  }

  console.log(`[Request Log]: User ${req.user.uid} issued query: "${prompt.substring(0, 50)}..."`);

  // 1. INTENT CLASSIFICATION
  const normalizedPrompt = prompt.toLowerCase().trim();
  let intent = "static";
  
  if (
    normalizedPrompt.includes("create an image") ||
    normalizedPrompt.includes("generate an image") ||
    normalizedPrompt.includes("generate a picture") ||
    normalizedPrompt.includes("draw a")
  ) {
    intent = "media";
  } else if (
    normalizedPrompt.includes("latest") ||
    normalizedPrompt.includes("news") ||
    normalizedPrompt.includes("current") ||
    normalizedPrompt.includes("today") ||
    normalizedPrompt.includes("recent") ||
    normalizedPrompt.includes("weather") ||
    normalizedPrompt.includes("price")
  ) {
    intent = "live";
  }

  // Set SSE Headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // Send initial routing handshake
  res.write(`data: ${JSON.stringify({ type: "route", intent })}\n\n`);

  // 2. ROUTING RESOLUTION
  if (intent === "media") {
    // Execute Image Router flow
    res.write(`data: ${JSON.stringify({ type: "status", status: "Selecting image model..." })}\n\n`);
    await handleImageGeneration(prompt, res);
    return res.end();
  }

  let finalSystemPrompt = "You are LUKE, a helpful and precise personal AI operating layer.";
  let citations = [];

  if (intent === "live") {
    res.write(`data: ${JSON.stringify({ type: "status", status: "Searching current sources..." })}\n\n`);
    
    // Query search engine (Wikipedia)
    citations = await searchWikipedia(prompt);
    
    if (citations.length > 0) {
      res.write(`data: ${JSON.stringify({ type: "status", status: "Analyzing sources..." })}\n\n`);
      const contextBlocks = citations.map(c => `[Source ${c.index}] Title: ${c.title}\nURL: ${c.url}\nContent Snippet: ${c.snippet}`).join("\n\n");
      
      finalSystemPrompt += `\n\nYou are grounded in the following live search results. Synthesize them to answer the user query.
Use inline citations like [1] or [2] matching the source index numbers when referencing facts. Do not make up facts.

Search Context:
${contextBlocks}`;
    } else {
      finalSystemPrompt += `\n\nNo live search results could be retrieved. Answer the user query using your best knowledge.`;
    }
  }

  res.write(`data: ${JSON.stringify({ type: "status", status: "Generating result..." })}\n\n`);

  // 3. DISPATCH STREAM TO MODEL GATEWAY
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  
  if (!openRouterKey || openRouterKey === "your_openrouter_api_key") {
    // Key is missing: run simulated development stream
    console.log("[Gateway Warning]: OPENROUTER_API_KEY missing. Running mock streaming compilation.");
    await runMockStream(res, citations);
    return res.end();
  }

  // Run live OpenRouter completion stream
  const messages = [
    { role: "system", content: finalSystemPrompt },
    ...history.map(h => ({ role: h.sender === "user" ? "user" : "assistant", content: h.content })),
    { role: "user", content: prompt }
  ];

  await streamOpenRouter(messages, res, citations);
  res.end();
});

// ====================================================
// IMAGE ROUTER FLOW
// ====================================================
async function handleImageGeneration(prompt, res) {
  // Extract prompts and clean keywords
  const cleanPrompt = prompt
    .replace(/create an image of/gi, "")
    .replace(/generate an image of/gi, "")
    .replace(/draw/gi, "")
    .trim();

  const geminiKey = process.env.GEMINI_API_KEY;

  if (geminiKey && geminiKey !== "your_gemini_api_key") {
    // Try Gemini 2.5 Image generation endpoint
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
      
      if (!response.ok) throw new Error(`Gemini status code: ${response.status}`);
      
      const data = await response.json();
      const base64Data = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      const mimeType = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.mimeType || "image/png";
      
      if (base64Data) {
        const assetUrl = `data:${mimeType};base64,${base64Data}`;
        res.write(`data: ${JSON.stringify({ 
          type: "asset", 
          asset: {
            id: `asset-${Date.now()}`,
            type: "image",
            url: assetUrl,
            provider: "gemini",
            model: "gemini-2.5-flash-image",
            createdAt: Date.now()
          }
        })}\n\n`);
        return;
      }
      throw new Error("No image base64 returned in Gemini payload.");
    } catch (e) {
      console.warn("[Image Router]: Gemini Image failed, activating self-healing Pollinations fallback...", e.message);
      res.write(`data: ${JSON.stringify({ type: "status", status: "Switched to secondary model..." })}\n\n`);
    }
  }

  // Fallback to Pollinations AI
  try {
    res.write(`data: ${JSON.stringify({ type: "status", status: "Generating image..." })}\n\n`);
    const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=512&height=512&nologo=true`;
    
    const response = await fetch(pollinationsUrl);
    if (!response.ok) throw new Error("Pollinations API unreachable.");
    
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64Data = buffer.toString("base64");
    
    const assetUrl = `data:image/jpeg;base64,${base64Data}`;
    res.write(`data: ${JSON.stringify({ 
      type: "asset", 
      asset: {
        id: `asset-${Date.now()}`,
        type: "image",
        url: assetUrl,
        provider: "pollinations",
        model: "pollinations-flux",
        createdAt: Date.now()
      }
    })}\n\n`);
  } catch (err) {
    console.error("[Image Router Error]: Both image models failed.", err);
    res.write(`data: ${JSON.stringify({ type: "error", error: "LUKE couldn't complete the image request right now." })}\n\n`);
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
            // Empty line or parse error
          }
        }
      }
    }

    // Send final citations metadata
    if (citations.length > 0) {
      res.write(`data: ${JSON.stringify({ type: "citations", citations })}\n\n`);
    }

  } catch (err) {
    console.warn(`[Router Warning]: OpenRouter model ${model} failed, launching fallback...`, err.message);
    
    // Self-healing fallback to meta-llama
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
app.listen(PORT, () => {
  console.log(`[LUKE AI Gateway]: Running on port ${PORT}`);
});
