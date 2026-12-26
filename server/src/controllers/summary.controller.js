import { getMatchContext } from "../services/ask-match.service.js";
import { GoogleGenAI } from "@google/genai";

export const getInningsSummary = async (req, res) => {
  try {
    const matchId = Number(req.params.matchId);
    if (!Number.isSafeInteger(matchId) || matchId <= 0) return res.status(400).json({ error: "Invalid match ID" });
    const context = await getMatchContext(matchId);
    if (!context) return res.status(404).json({ error: "Match not found" });
    const current = context.current_innings;
    const balls = context.recent_balls || [];
    const runs = balls.reduce((sum, ball) => sum + Number(ball.total_runs || 0), 0);
    const wickets = balls.filter((ball) => ball.is_wicket).length;
    const highlights = [];
    if (current) highlights.push(`${current.batting_team} are ${current.total_runs}/${current.wickets} after ${current.overs} overs.`);
    if (balls.length) highlights.push(`The latest ${balls.length} recorded deliveries produced ${runs} runs and ${wickets} wicket(s).`);
    if (context.top_scorers?.length) highlights.push(`Leading run-scorer: ${context.top_scorers[0].batter} with ${context.top_scorers[0].runs} runs.`);
    while (highlights.length < 3) highlights.push("More match events will add detail to this innings summary.");
    let summary = `${context.match.team_a} vs ${context.match.team_b}: ${highlights.slice(0, 3).join(" ")}`;
    if (process.env.GEMINI_API_KEY && current) {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({ model: process.env.GEMINI_MODEL || "gemini-2.5-flash", contents: `Write a concise factual innings summary and exactly three highlights using only this data: ${JSON.stringify(context)}`, config: { temperature: 0.2, maxOutputTokens: 250 } });
        if (response.text?.trim()) summary = response.text.trim();
      } catch (error) { console.warn("AI innings summary fallback:", error.message); }
    }
    return res.json({ matchId, summary, highlights: highlights.slice(0, 3), generatedAt: new Date().toISOString(), source: process.env.GEMINI_API_KEY ? "AI with verified match context" : "verified match data" });
  } catch (error) {
    console.error("Innings summary failed:", error.message);
    return res.status(500).json({ error: "Unable to create innings summary" });
  }
};
