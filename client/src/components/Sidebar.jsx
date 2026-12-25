import { Activity, Bot, Home, MessageCircle, Trophy, Target, X } from "lucide-react";
import { NavLink } from "react-router-dom";
import Brand from "./Brand";

const links = [
  ["/", "Home", Home],
  ["/matches", "Matches", Activity],
  ["/predictions", "Predictions", Target],
  ["/leaderboard", "Leaderboard", Trophy],
  ["/community", "Community", MessageCircle],
  ["/ask", "Ask Krikbuzz", Bot]
];

export default function Sidebar({ open, onClose }) {
  return <>
    {open && <button className="mobile-scrim" onClick={onClose} aria-label="Close navigation"/>}
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><Brand/><button className="icon-button mobile-only" onClick={onClose}><X size={18}/></button></div>
      <div className="side-label">YOUR SPACE</div>
      <nav>{links.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === "/"} onClick={onClose}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="community-card"><div className="community-icon"><MessageCircle size={18}/></div><strong>Cricket is better together.</strong><p>Join fans, share takes and make every over count.</p><NavLink to="/community" onClick={onClose}>Explore community ↗</NavLink></div><span className="muted tiny">Krikbuzz Live · v1.0</span></div>
    </aside>
  </>;
}
