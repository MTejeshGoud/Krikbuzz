import { Bell, Menu, Search, UserCircle } from "lucide-react";
import { Outlet, Link } from "react-router-dom";
import { useState } from "react";
import Sidebar from "./Sidebar";
import ThemeToggle from "./ThemeToggle";
import { useApp } from "../context/AppContext";

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useApp();
  return <div className="app-shell">
    <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)}/>
    <div className="main-shell">
      <header className="topbar">
        <button className="icon-button mobile-only" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20}/></button>
        <div className="topbar-search"><Search size={17}/><span>Find matches, teams and fans</span><kbd>⌘ K</kbd></div>
        <div className="topbar-actions"><ThemeToggle/><button className="icon-button" aria-label="Notifications"><Bell size={18}/></button><Link className="profile-chip" to={user ? "/profile" : "/login"}><UserCircle size={19}/><span>{user?.username || "Sign in"}</span></Link></div>
      </header>
      <main className="page-content"><Outlet/></main>
      <footer className="footer"><span>© {new Date().getFullYear()} Krikbuzz Live</span><span>Made for the love of cricket <b>♥</b></span></footer>
    </div>
  </div>;
}
