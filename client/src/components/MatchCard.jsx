import { ArrowUpRight, Radio } from "lucide-react";
import { Link } from "react-router-dom";

const initials = (name = "") => name.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();

export default function MatchCard({ match }) {
  const id = match.id ?? match.match_id;
  const teamA = match.team_a || match.teamA || "Team A";
  const teamB = match.team_b || match.teamB || "Team B";
  const live = match.status === "live";
  return (
    <Link to={`/matches/${id}`} className="match-card">
      <div className="match-card-top"><span className="eyebrow">{match.match_type || "CRICKET"} · {match.venue || "Match centre"}</span>{live ? <span className="live-pill"><i/> LIVE</span> : <span className="status-label">{match.status || "upcoming"}</span>}</div>
      <div className="teams">
        <div className="team-row"><span className="team-avatar">{initials(teamA)}</span><strong>{teamA}</strong><b>{match.team_a_score || match.score_a || "—"}</b></div>
        <div className="team-row"><span className="team-avatar">{initials(teamB)}</span><strong>{teamB}</strong><b>{match.team_b_score || match.score_b || "—"}</b></div>
      </div>
      <div className="match-card-bottom"><span>{match.result || (live ? "Follow the live action" : "View match details")}</span><ArrowUpRight size={16}/></div>
    </Link>
  );
}
