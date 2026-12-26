import { GoogleGenAI } from "@google/genai";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const fallbackAnswer = (question, context) => {
  const q = question.toLowerCase();
  const match = context.match || {};
  const innings = context.current_innings;
  const score = innings
    ? `${innings.batting_team}: ${innings.total_runs}/${innings.wickets} in ${innings.overs} overs`
    : "No innings data is available yet";

  // Check dominance before generic "who" intent.
  if (/domin|momentum|on top|ahead|better position|winning/.test(q)) {
    const allInnings = context.innings || [];
    if (allInnings.length >= 2) {
      const first = allInnings[0];
      const chase = allInnings[1];
      const target = Number(first.total_runs) + 1;
      const runsNeeded = Math.max(0, target - Number(chase.total_runs));
      const wicketsRemaining = Math.max(0, 10 - Number(chase.wickets));
      const firstRate = Number(first.run_rate || 0);
      const chaseRate = Number(chase.run_rate || 0);

      if (runsNeeded === 0) {
        return `${chase.batting_team} have completed the chase and are in control. They reached the target of ${target}.`;
      }
      if (wicketsRemaining <= 3 && runsNeeded > 20) {
        return `${first.batting_team} currently have the advantage. ${chase.batting_team} need ${runsNeeded} more runs with only ${wicketsRemaining} wickets remaining.`;
      }
      if (chaseRate > firstRate && wicketsRemaining >= 5) {
        return `${chase.batting_team} currently have the momentum: ${chase.total_runs}/${chase.wickets} at ${chaseRate} runs per over, chasing ${target}. ${runsNeeded} runs are still needed with ${wicketsRemaining} wickets in hand.`;
      }
      return `${first.batting_team} have a slight advantage at the moment. ${chase.batting_team} are ${chase.total_runs}/${chase.wickets}, need ${runsNeeded} more runs from the target of ${target}, with ${wicketsRemaining} wickets remaining.`;
    }
    if (innings) {
      const leaders = (context.top_scorers || [])
        .slice(0, 2)
        .map((item) => `${item.batter} (${item.runs})`)
        .join(", ");
      return `${innings.batting_team} are currently setting the pace at ${score}, with a run rate of ${innings.run_rate}. ${leaders ? `Leading run-scorers: ${leaders}.` : ""} There is no second-innings score yet, so it is too early to compare both teams fairly.`;
    }
    return "There are no recorded innings yet, so I cannot identify a team dominating the match.";
  }

  if (/required run rate|target|chase/.test(q)) {
    return context.chase
      ? `The target is ${context.chase.target}. ${context.chase.runs_needed} runs are needed with ${context.chase.wickets_remaining} wickets remaining.`
      : "A chase is not currently available in the recorded match data.";
  }
  if (/score|runs|wicket|overs|how many/.test(q)) {
    return innings
      ? `Current score: ${score}. Extras: ${innings.extras}. Run rate: ${innings.run_rate}.`
      : "The match has no recorded innings yet, so live score information is not available.";
  }
  if (/last over|recent|latest/.test(q)) {
    const recent = (context.recent_balls || []).slice(-6);
    if (!recent.length) return "No deliveries have been recorded yet.";
    const runs = recent.reduce((sum, ball) => sum + Number(ball.total_runs || 0), 0);
    const wickets = recent.filter((ball) => ball.is_wicket).length;
    return `The latest ${recent.length} recorded deliveries produced ${runs} runs${wickets ? ` and ${wickets} wicket(s)` : ""}.`;
  }
  if (/who|team|playing/.test(q)) {
    return `${match.team_a} are playing ${match.team_b}${match.venue ? ` at ${match.venue}` : ""}. Match status: ${match.status}.`;
  }
  return `I can help with the recorded match facts. ${score}. Ask me about the score, wickets, overs, target, required runs or recent deliveries.`;
};

export const answerMatchQuestion = async (question, context) => {
  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({ model: MODEL, contents: `Answer using only this verified cricket match context. Never invent facts. If absent, say so.\nCONTEXT: ${JSON.stringify(context)}\nQUESTION: ${question}`, config: { temperature: 0.2, maxOutputTokens: 220 } });
      const answer = response.text?.trim();
      if (answer) return answer;
    } catch (error) { console.warn("Gemini Ask Match unavailable; using deterministic answer:", error.message); }
  }
  return fallbackAnswer(question, context);
};
