
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const generateCommentary = async (ball, innings) => {
  const batterRuns = Number(ball.batter_runs);
  const extraRuns = Number(ball.extra_runs);
  const totalRuns = Number(ball.total_runs);

  const prompt = `
You are a professional cricket commentator.

Generate one exciting but factually accurate cricket commentary
line based only on the supplied delivery information.

RULES:
- Maximum 25 words.
- Do not invent player names, field positions, emotions or events.
- Mention a boundary only when the recorded runs support it.
- Distinguish batter runs from extras.
- Mention a wicket only when is_wicket is true.
- Do not claim a six or four unless batter_runs is exactly 6 or 4.
- Do not describe a wide or no-ball as a legal delivery.
- Use natural, engaging cricket commentary.
- Return commentary only, without quotation marks.

DELIVERY INFORMATION:
Batter: ${ball.batter || "Unknown"}
Bowler: ${ball.bowler || "Unknown"}
Batter runs: ${batterRuns}
Extra runs: ${extraRuns}
Total runs: ${totalRuns}
Extra type: ${ball.extra_type || "none"}
Legal delivery: ${ball.legal_ball}
Wicket: ${ball.is_wicket}
Wicket type: ${ball.wicket_type || "none"}
Dismissed player: ${ball.dismissed_player || "none"}

CURRENT INNINGS:
Batting team: ${innings.batting_team}
Runs: ${innings.total_runs}
Wickets: ${innings.wickets}
Legal balls: ${innings.legal_balls}
`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      temperature: 0.7,
      maxOutputTokens: 100,
    },
  });

  const commentary = response.text?.trim();

  if (!commentary) {
    throw new Error("Gemini returned empty commentary");
  }

  return commentary.replace(/^["']|["']$/g, "").slice(0, 500);
};

export const classifyCommentaryType = (ball) => {
  if (ball.is_wicket) return "wicket";

  if (
    Number(ball.batter_runs) === 4 ||
    Number(ball.batter_runs) === 6
  ) {
    return "boundary";
  }

  if (Number(ball.extra_runs) > 0) {
    return "extra";
  }

  return "general";
};
