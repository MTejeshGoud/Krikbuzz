import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import { useApp } from "../context/AppContext";
import Brand from "../components/Brand";

export default function Auth({ mode = "login" }) {
  const signup = mode === "signup";
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { setUser } = useApp();
  const navigate = useNavigate();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const res = await api.post(signup ? API.signup : API.login, signup ? form : { email: form.email, password: form.password });
      const token = res.data.token || res.data.accessToken;
      if (token) localStorage.setItem("krikbuzz_token", token);
      setUser(res.data.user || res.data);
      navigate("/");
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setBusy(false); }
  };
  return <div className="auth-layout"><div className="auth-art"><Brand/><div><span className="hero-kicker"><span className="pulse-dot"/> YOUR CRICKET COMMUNITY</span><h1>Don't just<br/>watch the game.<br/><em>Live it.</em></h1><p>One place for the score, the banter and the big calls.</p></div><span className="muted tiny">Krikbuzz Live · Cricket connects us.</span></div><div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}><div className="auth-mobile-brand"><Brand/></div><span className="eyebrow accent">{signup ? "JOIN THE COMMUNITY" : "WELCOME BACK"}</span><h2>{signup ? "Create your account" : "Good to see you again."}</h2><p className="muted">{signup ? "Your seat in the stands is waiting." : "Sign in and get back to the action."}</p>{signup && <label>Your username<input name="username" value={form.username} onChange={update} minLength="3" maxLength="30" required placeholder="e.g. coverdrive_07"/></label>}<label>Email address<input type="email" name="email" value={form.email} onChange={update} required placeholder="you@example.com"/></label><label>Password<div className="password-wrap"><input type={show ? "text" : "password"} name="password" value={form.password} onChange={update} minLength="8" required placeholder="At least 8 characters"/><button type="button" onClick={() => setShow(!show)}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>{error && <div className="notice notice-error">{error}</div>}<button className="button button-primary full-width" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Sign in"} <ArrowRight size={17}/></button><div className="auth-note"><ShieldCheck size={15}/> Your account is protected.</div><p className="auth-switch">{signup ? "Already a member?" : "New to Krikbuzz?"} <Link to={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link></p></form></div></div>;
}
