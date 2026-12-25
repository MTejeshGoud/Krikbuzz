import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext";
import SectionHeading from "../components/SectionHeading";
export default function Profile() {
  const { user, logout } = useApp();
  return <div className="page-stack"><SectionHeading eyebrow="YOUR KRikBUZZ" title="Your profile" description="Your place in the cricket community."/><div className="panel profile-panel"><div className="profile-avatar">{(user?.username || "F").slice(0,1).toUpperCase()}</div><h3>{user?.username || "Cricket fan"}</h3><p className="muted">{user?.email || ""}</p><button className="button button-secondary" onClick={logout}>Sign out</button></div></div>;
}
