import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import YahooFinance from "yahoo-finance2";
import { GoogleGenAI, Type } from "@google/genai";

// Configure yahoo-finance2 to use a specific cache if needed
const yahooFinance = new (YahooFinance as any)({
  suppressNotices: ["yahooSurvey"],
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Simple in-memory cache
const cache = new Map<string, { timestamp: number; data: any }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function getCached<T>(key: string, fetchFn: () => Promise<T>): Promise<T> {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  const data = await fetchFn();
  cache.set(key, { timestamp: Date.now(), data });
  return data;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse JSON
  app.use(express.json());

  // API Routes

  app.post("/api/summarize-news", async (req, res) => {
    try {
      const { title, publisher } = req.body;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Give me a clear and very brief, one or two sentence summary explaining the context and potential market impact of this financial news headline: "${title}" published by ${publisher}. If it's a specific company, mention how it might affect their stock.`,
      });

      res.json({ summary: response.text });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message || "Error summarizing news" });
    }
  });

  app.post("/api/simulate-scenario", async (req, res) => {
    try {
      const { scenario, portfolio } = req.body;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Given the following user portfolio: ${JSON.stringify(portfolio)}
        
Simulate the impact of the following scenario: "${scenario}"

Return the result as JSON including:
1. "riskScore": A Risk/Resilience Score grade (S-Tier, A-Tier, B-Tier, C-Tier, D-Tier, F-Tier).
2. "projectedEquity": An object with "day30", "day60", "day90" properties, each containing the projected future equity of the account (number) assuming starting cash and current position value.
3. "holdingsImpact": An array of objects for each holding, with properties: "ticker", "direction" (either "up" or "down" or "neutral"), "impactPercent" (number: estimated % change, negative if down), and "explanation" (one-sentence why).
4. "adjustmentPlan": A strong, confident adjustment plan.
5. "suggestedTrades": An array of 2-3 specific trades to make now with properties: "action" ("Buy" or "Sell"), "shares" (number), "ticker" (string), "reason" (short string).`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskScore: { type: Type.STRING },
              projectedEquity: {
                type: Type.OBJECT,
                properties: {
                  day30: { type: Type.NUMBER },
                  day60: { type: Type.NUMBER },
                  day90: { type: Type.NUMBER },
                },
                required: ["day30", "day60", "day90"],
              },
              holdingsImpact: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    ticker: { type: Type.STRING },
                    direction: { type: Type.STRING },
                    impactPercent: { type: Type.NUMBER },
                    explanation: { type: Type.STRING },
                  },
                  required: [
                    "ticker",
                    "direction",
                    "impactPercent",
                    "explanation",
                  ],
                },
              },
              adjustmentPlan: { type: Type.STRING },
              suggestedTrades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    action: { type: Type.STRING },
                    shares: { type: Type.NUMBER },
                    ticker: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ["action", "shares", "ticker", "reason"],
                },
              },
            },
            required: [
              "riskScore",
              "projectedEquity",
              "holdingsImpact",
              "adjustmentPlan",
              "suggestedTrades",
            ],
          },
        },
      });

      const text = response.text;
      if (!text) {
        throw new Error("No response text from Gemini");
      }
      res.json(JSON.parse(text));
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message || "Error simulating scenario" });
    }
  });

  // 1. Get Stock Quote
  app.get("/api/stock/:ticker", async (req, res) => {
    const { ticker } = req.params;
    try {
      const quote = await getCached(`quote_${ticker}`, () => yahooFinance.quote(ticker));
      res.json(quote);
    } catch (error: any) {
      if (!error.message?.includes("Too Many Requests")) {
        console.error("Yahoo Finance Quote Error:", error.message);
      }
      // Fallback mock data
      res.json({
        symbol: ticker,
        regularMarketPrice: Math.random() * 200 + 50,
        regularMarketChangePercent: Math.random() * 10 - 5,
        shortName: `${ticker} Corp`,
      });
    }
  });

  app.get("/api/historical/:ticker", async (req, res) => {
    const { ticker } = req.params;
    try {
      const period1 = new Date();
      period1.setDate(period1.getDate() - 30); // Last 30 days
      const result = await getCached(`historical_${ticker}`, () => yahooFinance.historical(ticker, {
        period1: period1.toISOString().split("T")[0],
        interval: "1d",
      }));
      res.json(result);
    } catch (error: any) {
      if (!error.message?.includes("Too Many Requests")) {
        console.error("Yahoo Finance Historical Error:", error.message);
      }
      // Fallback mock data
      const mockData = Array.from({ length: 30 }).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (29 - i));
        return {
          date: d.toISOString(),
          close: Math.random() * 100 + 100,
        };
      });
      res.json(mockData);
    }
  });

  // 2. Get Stock News (for a specific ticker)
  app.get("/api/news/:ticker", async (req, res) => {
    const { ticker } = req.params;
    try {
      const result: any = await getCached(`news_${ticker}`, () => yahooFinance.search(ticker, { newsCount: 10 }));
      res.json(result.news || []);
    } catch (error: any) {
      if (!error.message?.includes("Too Many Requests")) {
        console.error("Yahoo Finance News Error:", error.message);
      }
      res.json([
        { title: `Analysts update forecast for ${ticker}`, publisher: "Financial News", link: "#" },
        { title: `${ticker} announces new product line`, publisher: "Market Watch", link: "#" }
      ]);
    }
  });

  // 3. Get General Market News
  app.get("/api/news", async (req, res) => {
    try {
      // Fetch general news for top tickers as a proxy for "market news"
      // or use a generic search
      const result: any = await getCached("news_QQQ", () => yahooFinance.search("QQQ", { newsCount: 10 }));
      res.json(result.news || []);
    } catch (error: any) {
      if (!error.message?.includes("Too Many Requests")) {
        console.error("Yahoo Finance General News Error:", error.message);
      }
      res.json([
        { title: "Market hits new all-time highs despite inflation fears", publisher: "WSJ", link: "#" },
        { title: "Tech stocks lead the rally this week", publisher: "Bloomberg", link: "#" }
      ]);
    }
  });

  app.post("/api/analyze-algo", async (req, res) => {
    try {
      const { rules, ticker } = req.body;
      const rulesText = rules
        .map((r: any) => `IF ${r.condition} THEN ${r.action}`)
        .join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Analyze the following algorithmic trading strategy for stock ${ticker}:
        
${rulesText}

Act as an expert quantitative analyst. Provide a brief critique of this strategy focusing on:
1. Potential strengths
2. Glaring weaknesses or edge cases (e.g. gaps, sudden crashes)
3. One actionable recommendation to improve safety or returns.

Keep the response under 150 words.`,
      });

      res.json({ analysis: response.text });
    } catch (error: any) {
      console.error(error);
      res
        .status(500)
        .json({ error: error.message || "Failed to analyze strategy" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production serving
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // For Express 4
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
