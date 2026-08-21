import { auth } from "./firebase";

export interface Citation {
  index: number;
  title: string;
  url: string;
  snippet: string;
}

export interface GeneratedAsset {
  id: string;
  type: "image" | "video" | "file";
  url: string;
  provider: string;
  model: string;
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  instructions: string;
  created_at: number;
}

export interface DocumentInfo {
  id: string;
  name: string;
  type: string;
  created_at: number;
}

export interface MemoryInfo {
  id: string;
  content: string;
  project_id: string | null;
  created_at: number;
}

export interface LibraryItem {
  id: string;
  project_id: string | null;
  type: string;
  name: string;
  url: string;
  created_at: number;
}

export interface ResolvedContextData {
  projectName: string;
  memories: string[];
  chunks: Array<{ docName: string; content: string; score: number }>;
  tokens: number;
}

export interface StreamCallbacks {
  onContextResolved?: (context: ResolvedContextData) => void;
  onRoute?: (intent: string) => void;
  onStatus?: (status: string) => void;
  onToken?: (token: string) => void;
  onCitations?: (citations: Citation[]) => void;
  onAsset?: (asset: GeneratedAsset) => void;
  onApprovalRequired?: (payload: { toolCallId: string; toolName: string; arguments: any }) => void;
  onError?: (error: string) => void;
  onComplete?: () => void;
}

const SERVER_URL = "http://localhost:3000/api";

async function getHeaders(isGuest = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };
  if (isGuest) {
    headers["x-luke-guest"] = "true";
  } else {
    const idToken = await auth.currentUser?.getIdToken();
    if (idToken) {
      headers["Authorization"] = `Bearer ${idToken}`;
    }
  }
  return headers;
}

export const APIService = {
  // ====================================================
  // PROJECT ENDPOINTS
  // ====================================================
  async getProjects(isGuest = false): Promise<Project[]> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/projects`, { headers });
    if (!res.ok) throw new Error("Failed to load projects.");
    return res.json();
  },

  async createProject(name: string, instructions = "", isGuest = false): Promise<Project> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/projects`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name, instructions })
    });
    if (!res.ok) throw new Error("Failed to create project.");
    return res.json();
  },

  async deleteProject(id: string, isGuest = false): Promise<void> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/projects/${id}`, {
      method: "DELETE",
      headers
    });
    if (!res.ok) throw new Error("Failed to delete project.");
  },

  async updateInstructions(id: string, instructions: string, isGuest = false): Promise<void> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/projects/${id}/instructions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ instructions })
    });
    if (!res.ok) throw new Error("Failed to update instructions.");
  },

  // ====================================================
  // DOCUMENT ENDPOINTS
  // ====================================================
  async getDocuments(projectId: string, isGuest = false): Promise<DocumentInfo[]> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/documents?projectId=${projectId}`, { headers });
    if (!res.ok) throw new Error("Failed to retrieve documents.");
    return res.json();
  },

  async uploadDocument(name: string, type: string, content: string, projectId: string, isGuest = false): Promise<DocumentInfo> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/documents`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name, type, content, projectId })
    });
    if (!res.ok) throw new Error("Failed to upload document.");
    return res.json();
  },

  async deleteDocument(id: string, isGuest = false): Promise<void> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/documents/${id}`, {
      method: "DELETE",
      headers
    });
    if (!res.ok) throw new Error("Failed to delete document.");
  },

  // ====================================================
  // MEMORY ENDPOINTS
  // ====================================================
  async getMemories(projectId?: string, isGuest = false): Promise<MemoryInfo[]> {
    const headers = await getHeaders(isGuest);
    const url = projectId ? `${SERVER_URL}/memories?projectId=${projectId}` : `${SERVER_URL}/memories`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error("Failed to load memories.");
    return res.json();
  },

  async createMemory(content: string, projectId?: string, isGuest = false): Promise<MemoryInfo> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/memories`, {
      method: "POST",
      headers,
      body: JSON.stringify({ content, projectId })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to save memory.");
    }
    return res.json();
  },

  async deleteMemory(id: string, isGuest = false): Promise<void> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/memories/${id}`, {
      method: "DELETE",
      headers
    });
    if (!res.ok) throw new Error("Failed to delete memory.");
  },

  // ====================================================
  // LIBRARY ENDPOINTS
  // ====================================================
  async getLibrary(projectId?: string, isGuest = false): Promise<LibraryItem[]> {
    const headers = await getHeaders(isGuest);
    const url = projectId ? `${SERVER_URL}/library?projectId=${projectId}` : `${SERVER_URL}/library`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error("Failed to load library.");
    return res.json();
  },

  async deleteLibraryItem(id: string, isGuest = false): Promise<void> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/library/${id}`, {
      method: "DELETE",
      headers
    });
    if (!res.ok) throw new Error("Failed to delete library item.");
  },

  // ====================================================
  // CONNECTOR ENDPOINTS
  // ====================================================
  async getGithubStatus(isGuest = false): Promise<{ connected: boolean; scopes?: string[] }> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/connectors/github/status`, { headers });
    if (!res.ok) throw new Error("Failed to get GitHub status.");
    return res.json();
  },

  async connectGithub(token: string, isGuest = false): Promise<{ success: boolean; username: string }> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/connectors/github/connect`, {
      method: "POST",
      headers,
      body: JSON.stringify({ token })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to connect GitHub.");
    }
    return res.json();
  },

  async disconnectGithub(isGuest = false): Promise<void> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/connectors/github/disconnect`, {
      method: "POST",
      headers
    });
    if (!res.ok) throw new Error("Failed to disconnect GitHub.");
  },

  // ====================================================
  // MULTI-TURN APPROVAL ENDPOINT
  // ====================================================
  async approveToolCall(
    toolCallId: string,
    approved: boolean,
    toolName: string,
    args: any,
    projectId: string | null,
    isGuest = false
  ): Promise<{ success: boolean; content: string; toolResult?: any }> {
    const headers = await getHeaders(isGuest);
    const res = await fetch(`${SERVER_URL}/chat/approve`, {
      method: "POST",
      headers,
      body: JSON.stringify({ toolCallId, approved, toolName, arguments: args, projectId })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Action authorization failed on the gateway.");
    }
    return res.json();
  },

  // ====================================================
  // CHAT STREAM ENDPOINT
  // ====================================================
  async streamChat(
    prompt: string, 
    history: Array<{ sender: string; content: string }>, 
    isGuest: boolean,
    projectId: string | null,
    callbacks: StreamCallbacks
  ): Promise<void> {
    try {
      const headers = await getHeaders(isGuest);
      const res = await fetch(`${SERVER_URL}/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({ prompt, history, projectId })
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Server returned status: ${res.status} - ${errText}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("Response body reader not available.");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const cleanLine = line.trim();
          if (cleanLine.startsWith("data: ")) {
            const dataText = cleanLine.substring(6);
            try {
              const parsed = JSON.parse(dataText);
              
              switch (parsed.type) {
                case "context_resolved":
                  if (callbacks.onContextResolved) callbacks.onContextResolved(parsed.context);
                  break;
                case "route":
                  if (callbacks.onRoute) callbacks.onRoute(parsed.intent);
                  break;
                case "status":
                  if (callbacks.onStatus) callbacks.onStatus(parsed.status);
                  break;
                case "token":
                  if (callbacks.onToken) callbacks.onToken(parsed.token);
                  break;
                case "citations":
                  if (callbacks.onCitations) callbacks.onCitations(parsed.citations);
                  break;
                case "asset":
                  if (callbacks.onAsset) callbacks.onAsset(parsed.asset);
                  break;
                case "approval_required":
                  if (callbacks.onApprovalRequired) {
                    callbacks.onApprovalRequired({
                      toolCallId: parsed.toolCallId,
                      toolName: parsed.toolName,
                      arguments: parsed.arguments
                    });
                  }
                  break;
                case "error":
                  if (callbacks.onError) callbacks.onError(parsed.error);
                  break;
              }
            } catch (e) {
              // Ignore invalid JSON chunks
            }
          }
        }
      }
      if (callbacks.onComplete) callbacks.onComplete();
    } catch (err: any) {
      console.error("[API Service Error]: Connection failed:", err);
      if (callbacks.onError) {
        callbacks.onError(err.message || "LUKE couldn't complete the connection to the AI gateway.");
      }
    }
  }
};
