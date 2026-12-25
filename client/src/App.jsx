import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Matches from "./pages/Matches";
import MatchDetail from "./pages/MatchDetail";
import Auth from "./pages/Auth";
import Predictions from "./pages/Predictions";
import Leaderboard from "./pages/Leaderboard";
import Community from "./pages/Community";
import Ask from "./pages/Ask";
import Profile from "./pages/Profile";
import { useApp } from "./context/AppContext";

function Protected({ children }) {
  const { user, authLoading } = useApp();
  if (authLoading) return <div className="loading-screen">Loading Krikbuzz…</div>;
  return user ? children : <Navigate to="/login" replace/>;
}

export default function App() {
  return <Routes>
    <Route path="/login" element={<Auth mode="login"/>}/>
    <Route path="/signup" element={<Auth mode="signup"/>}/>
    <Route element={<Layout/>}>
      <Route path="/" element={<Home/>}/>
      <Route path="/matches" element={<Matches/>}/>
      <Route path="/matches/:id" element={<MatchDetail/>}/>
      <Route path="/predictions" element={<Protected><Predictions/></Protected>}/>
      <Route path="/leaderboard" element={<Leaderboard/>}/>
      <Route path="/community" element={<Community/>}/>
      <Route path="/ask" element={<Ask/>}/>
      <Route path="/profile" element={<Protected><Profile/></Protected>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Route>
  </Routes>;
}
