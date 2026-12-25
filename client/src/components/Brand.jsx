import { Activity } from "lucide-react";
import { Link } from "react-router-dom";

export default function Brand() {
  return <Link to="/" className="brand"><span className="brand-mark"><Activity size={20}/></span><span>KRIK<span>BUZZ</span><small>LIVE</small></span></Link>;
}
