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

export interface StreamCallbacks {
  onRoute?: (intent: string) => void;
  onStatus?: (status: string) => void;
  onToken?: (token: string) => void;
  onCitations?: (citations: Citation[]) => void;
  onAsset?: (asset: GeneratedAsset) => void;
  onError?: (error: string) => void;
  onComplete?: () => void;
}

export const APIService = {
  /**
   * Dispatches user query prompt to the secure AI Gateway server, parsing SSE stream in real-time.
   */
  async streamChat(
    prompt: string, 
    history: Array<{ sender: string; content: string }>, 
    isGuest: boolean,
    callbacks: StreamCallbacks
  ): Promise<void> {
    try {
      const serverUrl = "http://localhost:3000/api/chat";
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

      const response = await fetch(serverUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ prompt, history })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Server returned status: ${response.status} - ${errText}`);
      }

      const reader = response.body?.getReader();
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
                case "error":
                  if (callbacks.onError) callbacks.onError(parsed.error);
                  break;
              }
            } catch (e) {
              // Empty or incomplete JSON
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
