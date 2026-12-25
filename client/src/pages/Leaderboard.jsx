import { useEffect, useState } from "react";
import { Crown, Medal, Trophy } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import SectionHeading from "../components/SectionHeading";

export default function Leaderboard() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get(API.leaderboard).then((r) => setRows(Array.isArray(r.data) ? r.data : r.data.leaderboard || r.data.rows || [])).catch((e) => setError(getErrorMessage(e))).finally(() => setLoading(false)); }, []);
  return <div className="page-stack"><SectionHeading eyebrow="THE HALL OF FAME" title="Leaderboard" description="The sharpest cricket minds are making their mark."/><div className="panel leaderboard-panel"><div className="leaderboard-head"><span>RANK / FAN</span><span>POINTS</span></div>{loading ? <div className="empty-state">Loading rankings…</div> : error ? <div className="notice notice-error">{error}</div> : rows.length ? rows.map((r, i) => <div className="leader-row" key={r.user_id || r.id || i}><span className={`rank-number ${i < 3 ? "top-rank" : ""}`}>{i === 0 ? <Crown size={17}/> : i === 1 ? <Medal size={17}/> : i === 2 ? <Trophy size={17}/> : String(i+1).padStart(2,"0")}</span><span className="leader-avatar">{(r.username || r.name || "F").slice(0,1).toUpperCase()}</span><span className="leader-name"><b>{r.username || r.name || "Cricket fan"}</b><small>{r.correct_predictions ?? r.correct ?? "—"} correct calls</small></span><strong className="leader-points">{r.points ?? r.total_points ?? 0}<small> pts</small></strong></div>) : <div className="empty-state">No leaderboard entries available yet.</div>}</div></div>;
}
