import dotenv from "dotenv";
dotenv.config();

// ====================================================
// QUERY CLASSIFIER
// ====================================================
export function classifyQuery(prompt) {
  const norm = prompt.toLowerCase().trim();
  
  // 1. Source specific matches
  if (
    norm.includes("official website") || 
    norm.includes("documentation for") || 
    norm.includes("docs of") || 
    norm.includes("website of")
  ) {
    return "SOURCE-SPECIFIC";
  }

  // 2. Date specific matches (e.g. "what happened on August 20, 2026")
  const dateRegex = /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(st|nd|rd|th)?,\s+\d{4}\b/i;
  const ISOdateRegex = /\b\d{4}-\d{2}-\d{2}\b/;
  if (dateRegex.test(norm) || ISOdateRegex.test(norm)) {
    return "DATE-SPECIFIC";
  }

  // 3. Today matches
  if (norm.includes("today") || norm.includes("yesterday") || norm.includes("this morning") || norm.includes("tonight")) {
    return "TODAY";
  }

  // 4. Live / Time-sensitive matches
  if (
    norm.includes("price of") || 
    norm.includes("weather in") || 
    norm.includes("stock of") || 
    norm.includes("temperature in") ||
    norm.includes("currently")
  ) {
    return "LIVE";
  }

  // 5. Recent developments matches
  if (
    norm.includes("latest") || 
    norm.includes("recent") || 
    norm.includes("developments in") || 
    norm.includes("what's new") || 
    norm.includes("news")
  ) {
    return "RECENT";
  }

  return "STATIC";
}

// ====================================================
// URL & EXCERPT DEDUPLICATOR
// ====================================================
export function deduplicateSources(sources) {
  const seen = new Set();
  const deduped = [];
  
  for (const s of sources) {
    if (!s.url) continue;
    // Normalize URL: remove protocol, tracking params, trailing slashes, fragments
    let normUrl = s.url.toLowerCase()
      .replace(/^https?:\/\//, "")
      .split("?")[0]
      .split("#")[0]
      .replace(/\/$/, "");
      
    if (!seen.has(normUrl)) {
      seen.add(normUrl);
      deduped.push(s);
    }
  }
  return deduped;
}

// ====================================================
// FRESHNESS & TIMESTAMPS ANALYZER
// ====================================================
export function analyzeFreshness(snippet, queryType) {
  // Try to locate year dates in snippets
  const dateMatch = snippet.match(/\b(19|20)\d{2}[-/]\d{2}[-/]\d{2}\b/) || 
                    snippet.match(/\b[A-Za-z]{3}\s+\d{1,2},\s+(19|20)\d{2}\b/);
  
  const publishedAt = dateMatch ? dateMatch[0] : null;
  
  let classification = "UNKNOWN";
  if (publishedAt) {
    const year = parseInt(publishedAt.match(/\b\d{4}\b/)[0]);
    if (year === new Date().getFullYear()) {
      classification = "CURRENT";
    } else if (year >= new Date().getFullYear() - 1) {
      classification = "RECENT";
    } else {
      classification = "OLDER";
    }
  } else if (queryType === "LIVE" || queryType === "TODAY") {
    classification = "CURRENT";
  }
  
  return { publishedAt, classification };
}

// ====================================================
// SEARCH PROVIDER & ADAPTERS
// ====================================================
export class SearchProvider {
  async search(query, queryType) {
    const tavilyKey = process.env.TAVILY_API_KEY;
    const serperKey = process.env.SERPER_API_KEY;
    
    // 1. Tavily Search Adapter
    if (tavilyKey && tavilyKey !== "your_tavily_api_key") {
      try {
        const response = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: tavilyKey,
            query: query,
            search_depth: "basic",
            include_answer: false
          })
        });
        if (response.ok) {
          const data = await response.json();
          if (data.results) {
            return data.results.map(r => ({
              title: r.title,
              url: r.url,
              snippet: r.content,
              source: "tavily"
            }));
          }
        }
      } catch (err) {
        console.warn("[Search Adapter Warning]: Tavily failed:", err.message);
      }
    }

    // 2. Serper Google Search Adapter
    if (serperKey && serperKey !== "your_serper_api_key") {
      try {
        const response = await fetch("https://google.serper.dev/search", {
          method: "POST",
          headers: {
            "X-API-KEY": serperKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ q: query })
        });
        if (response.ok) {
          const data = await response.json();
          if (data.organic) {
            return data.organic.map(r => ({
              title: r.title,
              url: r.link,
              snippet: r.snippet || "",
              source: "serper"
            }));
          }
        }
      } catch (err) {
        console.warn("[Search Adapter Warning]: Serper failed:", err.message);
      }
    }

    // 3. Fallback: Wikipedia Search Engine
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`;
      const res = await fetch(searchUrl);
      if (res.ok) {
        const data = await res.json();
        if (data.query && data.query.search) {
          return data.query.search.map(item => ({
            title: item.title,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title)}`,
            snippet: item.snippet.replace(/<span class="searchmatch">/g, "").replace(/<\/span>/g, ""),
            source: "wikipedia"
          }));
        }
      }
    } catch (err) {
      console.error("[Search Adapter Fallback Error]: Wikipedia failed:", err.message);
    }
    
    return [];
  }
}

// ====================================================
// LIGHTWEIGHT SOURCE FETCHING (NO PUPPETEER)
// ====================================================
export async function fetchSourceContent(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 seconds timeout boundary

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "LUKE-AI-Research-Agent/1.0",
        "Accept": "text/html,application/xhtml+xml"
      }
    });
    clearTimeout(timeoutId);
    
    if (!res.ok) return "";
    const html = await res.text();
    
    // Strip script, style, and HTML elements simply (avoiding jsdom)
    const cleanedText = html
      .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, "")
      .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
      
    return cleanedText.substring(0, 3000); // Keep excerpt bounded
  } catch (err) {
    return ""; // Silent fail for scraping blocks
  } finally {
    clearTimeout(timeoutId);
  }
}

// ====================================================
// SOURCE HEURISTIC RANKER
// ====================================================
export function rankSources(sources, query, queryType) {
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const ranked = [];

  for (const s of sources) {
    let score = 0;
    
    // 1. Relevance: term overlap score
    const titleMatch = queryTerms.filter(t => s.title.toLowerCase().includes(t)).length;
    const snippetMatch = queryTerms.filter(t => s.snippet.toLowerCase().includes(t)).length;
    score += (titleMatch * 3) + snippetMatch;

    // 2. Domain Authority Heuristic
    const urlLower = s.url.toLowerCase();
    let domainType = "unknown";
    if (urlLower.includes(".gov") || urlLower.includes(".nic")) {
      score += 10; // High government preference
      domainType = "government";
    } else if (urlLower.includes(".edu") || urlLower.includes(".ac.")) {
      score += 8; // High academic preference
      domainType = "academic";
    } else if (urlLower.includes("github.com") || urlLower.includes("docs.") || urlLower.includes("developer.")) {
      score += 7; // Tech documentation preference
      domainType = "documentation";
    } else if (
      urlLower.includes("reuters.com") || 
      urlLower.includes("bloomberg.com") || 
      urlLower.includes("bbc.co.uk") ||
      urlLower.includes("nytimes.com")
    ) {
      score += 5; // Verified news source
      domainType = "news";
    }

    // 3. Freshness weight
    const freshness = analyzeFreshness(s.snippet, queryType);
    if (freshness.classification === "CURRENT") {
      score += 6;
    } else if (freshness.classification === "RECENT") {
      score += 3;
    }

    ranked.push({
      ...s,
      relevanceScore: score,
      domainType,
      publishedAt: freshness.publishedAt,
      freshnessTag: freshness.classification
    });
  }

  return ranked.sort((a, b) => b.relevanceScore - a.relevanceScore);
}

// ====================================================
// CORE RESEARCH ENGINE COORDINATOR
// ====================================================
export class ResearchEngine {
  constructor() {
    this.provider = new SearchProvider();
  }

  async performResearch(query, queryType, domains = []) {
    let finalQuery = query;
    if (domains.length > 0) {
      finalQuery += " site:" + domains.join(" OR site:");
    }

    // 1. Fetch raw search results
    const rawResults = await this.provider.search(finalQuery, queryType);
    if (rawResults.length === 0) return [];

    // 2. Deduplicate
    const uniqueResults = deduplicateSources(rawResults);

    // 3. Rank results
    const rankedResults = rankSources(uniqueResults, query, queryType);

    // 4. Fetch content for top 2 relevant results to get deeper excerpts
    const topSources = rankedResults.slice(0, 4);
    for (let i = 0; i < Math.min(topSources.length, 2); i++) {
      const pageText = await fetchSourceContent(topSources[i].url);
      if (pageText) {
        // Excerpt relevant paragraphs matching query terms
        const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
        const sentences = pageText.split(/[.!?]+/);
        const matched = sentences.filter(s => queryTerms.some(term => s.toLowerCase().includes(term))).slice(0, 3);
        if (matched.length > 0) {
          topSources[i].snippet = matched.join(". ") + ".";
        }
      }
    }

    return topSources;
  }
}
