import { Moon, Sun } from "lucide-react";
import { useApp } from "../context/AppContext";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  return <button className="icon-button" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle theme">{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>;
}
