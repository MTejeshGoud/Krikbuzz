import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

const initials = (name = "") =>
  name.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();

const scoreText = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const runs = value.total_runs ?? value.runs;
    const wickets = value.wickets;
    const legalBalls = Number(value.legal_balls ?? value.legalBalls);
    const overs = Number.isFinite(legalBalls)
      ? `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`
      : value.overs;
    if (runs !== undefined && wickets !== undefined) {
      return `${runs}/${wickets}${overs !== undefined ? ` (${overs})` : ""}`;
    }
  }
  return "—";
};

export default function MatchCard({ match }) {
  const id = match.id ?? match.match_id;
  const teamA = match.team_a || match.teamA || "Team A";
  const teamB = match.team_b || match.teamB || "Team B";
  const live = match.status === "live";
  const scoreA = scoreText(match.team_a_score ?? match.score_a);
  const scoreB = scoreText(match.team_b_score ?? match.score_b);

  return (
    <Link to={`/matches/${id}`} className="match-card">
      <div className="match-card-top">
        <span className="eyebrow">{match.match_type || "CRICKET"} · {match.venue || "Match centre"}</span>
        {live ? <span className="live-pill"><i /> LIVE</span> : <span className="status-label">{match.status || "upcoming"}</span>}
      </div>
      <div className="teams">
        <div className="team-row"><span className="team-avatar">{initials(teamA)}</span><strong>{teamA}</strong><b>{scoreA}</b></div>
        <div className="team-row"><span className="team-avatar">{initials(teamB)}</span><strong>{teamB}</strong><b>{scoreB}</b></div>
      </div>
      <div className="match-card-bottom">
        <span>{match.result || (live ? "Follow the live action" : match.status === "completed" ? "Match completed" : "View match details")}</span>
        <ArrowUpRight size={16} />
      </div>
    </Link>
  );
}
