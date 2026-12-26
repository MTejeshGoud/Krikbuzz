import { GoogleGenAI } from "@google/genai";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
export const classifyCommentaryType = (ball) => ball.is_wicket ? "wicket" : [4, 6].includes(Number(ball.batter_runs)) ? "boundary" : Number(ball.extra_runs) > 0 ? "extra" : "general";

const fallbackCommentary = (ball, innings) => {
  const batter = ball.batter || "The batter";
  const bowler = ball.bowler || "The bowler";
  if (ball.is_wicket) return `WICKET! ${bowler} dismisses ${ball.dismissed_player || batter}. The innings moves to ${innings.total_runs}/${innings.wickets}.`;
  if (ball.extra_type === "wide") return `Wide from ${bowler}; the batting side collects ${ball.total_runs} run(s).`;
  if (ball.extra_type === "no_ball") return `No-ball from ${bowler}. ${ball.total_runs} run(s) added to the total.`;
  if (Number(ball.batter_runs) === 6) return `SIX! ${batter} launches ${bowler} over the boundary.`;
  if (Number(ball.batter_runs) === 4) return `FOUR! ${batter} finds the boundary off ${bowler}.`;
  return `${batter} takes ${ball.total_runs} run(s) from ${bowler}. The score moves to ${innings.total_runs}/${innings.wickets}.`;
};

export const generateCommentary = async (ball, innings) => {
  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({ model: MODEL, contents: `Write one accurate cricket commentary line, max 25 words. Use only these facts: ${JSON.stringify({ ball, innings })}`, config: { temperature: 0.6, maxOutputTokens: 80 } });
      const text = response.text?.trim();
      if (text) return text.replace(/^['"]|['"]$/g, "").slice(0, 500);
    } catch (error) { console.warn("Gemini commentary unavailable; using deterministic fallback:", error.message); }
  }
  return fallbackCommentary(ball, innings);
};
