import { Link } from "react-router-dom";
import { useT } from "../lib/i18n";

export function TopBar({ crumb }: { crumb?: string }) {
  const { lang, setLang } = useT();
  return (
    <header className="topbar">
      <Link to="/" className="brand">
        <span className="brand-mark">S</span>
        <span>SmartSplit</span>
      </Link>
      <div className="row center" style={{ gap: 10 }}>
        {crumb && <span className="crumb">{crumb}</span>}
        <button
          className="lang-toggle"
          onClick={() => setLang(lang === "en" ? "zh" : "en")}
          aria-label={lang === "en" ? "Switch to Chinese" : "切换到英文"}
        >
          <span className={lang === "en" ? "active" : ""}>EN</span>
          <span className="lang-toggle__sep">·</span>
          <span className={lang === "zh" ? "active" : ""}>中</span>
        </button>
      </div>
    </header>
  );
}
