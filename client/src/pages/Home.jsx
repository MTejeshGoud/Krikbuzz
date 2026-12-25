import { ArrowRight, Flame, Radio, Sparkles, Target, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import MatchCard from "../components/MatchCard";
import SectionHeading from "../components/SectionHeading";

export default function Home() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get(API.matches).then((r) => {
      const rows = Array.isArray(r.data) ? r.data : (r.data.matches || []);
      setMatches(rows);
    }).catch((e) => setError(getErrorMessage(e))).finally(() => setLoading(false));
  }, []);
  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "upcoming");
  return <div className="page-stack">
    <section className="hero-panel">
      <div className="hero-copy"><div className="hero-kicker"><span className="pulse-dot"/> THE GAME. THE PEOPLE. THE MOMENT.</div><h1>Every ball has<br/><em>a story.</em></h1><p>Follow the action, back your instincts and connect with cricket fans who feel every run.</p><div className="hero-actions"><Link className="button button-primary" to="/matches">Explore matches <ArrowRight size={17}/></Link><Link className="button button-ghost" to="/community">Join the conversation</Link></div></div>
      <div className="hero-orbit"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="cricket-ball"><span/></div><div className="orbit-caption"><Radio size={14}/> LIVE THE GAME</div></div>
      <div className="hero-stat"><span>BUILT FOR FANS</span><strong>24/7</strong><small>Cricket community</small></div>
    </section>
    <div className="quick-grid">
      <Link to="/predictions" className="quick-card"><span className="quick-icon lime"><Target/></span><div><strong>Make a call</strong><small>Predict the next over</small></div><ArrowRight size={17}/></Link>
      <Link to="/leaderboard" className="quick-card"><span className="quick-icon purple"><Trophy/></span><div><strong>Climb the ranks</strong><small>See who's on top</small></div><ArrowRight size={17}/></Link>
      <Link to="/community" className="quick-card"><span className="quick-icon orange"><Users/></span><div><strong>Find your people</strong><small>Talk cricket, live</small></div><ArrowRight size={17}/></Link>
    </div>
    <section><SectionHeading eyebrow="DON'T MISS A BALL" title="Live right now" description="The matches everyone's talking about." action={<Link className="text-link" to="/matches">All matches <ArrowRight size={15}/></Link>}/>{loading ? <div className="skeleton-grid"><div className="skeleton"/><div className="skeleton"/></div> : error ? <div className="notice notice-error">{error}</div> : live.length ? <div className="match-grid">{live.map((m) => <MatchCard key={m.id || m.match_id} match={m}/>)}</div> : <div className="empty-state"><Flame size={22}/><strong>No live matches at the moment</strong><span>Check upcoming fixtures or come back when play begins.</span><Link to="/matches" className="text-link">Browse matches →</Link></div>}</section>
    <section><SectionHeading eyebrow="COMING UP" title="Next on the pitch" description="Get ready for the next big moment." action={<Link className="text-link" to="/matches">View schedule <ArrowRight size={15}/></Link>}/>{loading ? <div className="skeleton-grid"><div className="skeleton"/><div className="skeleton"/></div> : upcoming.length ? <div className="match-grid">{upcoming.slice(0, 4).map((m) => <MatchCard key={m.id || m.match_id} match={m}/>)}</div> : <div className="empty-state compact"><Sparkles size={20}/><span>No upcoming fixtures returned by the API yet.</span></div>}</section>
  </div>;
}
