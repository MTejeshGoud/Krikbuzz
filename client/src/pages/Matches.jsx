import { useEffect, useMemo, useState } from "react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import MatchCard from "../components/MatchCard";
import SectionHeading from "../components/SectionHeading";

export default function Matches() {
  const [matches, setMatches] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => { api.get(API.matches).then((r) => setMatches(Array.isArray(r.data) ? r.data : r.data.matches || [])).catch((e) => setError(getErrorMessage(e))).finally(() => setLoading(false)); }, []);
  const visible = useMemo(() => filter === "all" ? matches : matches.filter((m) => m.status === filter), [matches, filter]);
  return <div className="page-stack"><SectionHeading eyebrow="THE FIXTURES" title="Match centre" description="Every fixture, every format, all in one place."/><div className="filter-row">{["all","live","upcoming","completed"].map((f) => <button key={f} className={`filter-chip ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>{f === "all" ? "All matches" : f[0].toUpperCase()+f.slice(1)}</button>)}</div>{loading ? <div className="skeleton-grid"><div className="skeleton"/><div className="skeleton"/></div> : error ? <div className="notice notice-error">{error}</div> : visible.length ? <div className="match-grid">{visible.map((m) => <MatchCard key={m.id || m.match_id} match={m}/>)}</div> : <div className="empty-state"><span>No matches found in this category.</span></div>}</div>;
}
