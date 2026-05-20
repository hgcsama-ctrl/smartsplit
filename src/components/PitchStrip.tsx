import { NavLink } from "react-router-dom";
import { useT } from "../lib/i18n";

export function PitchStrip() {
  const { t } = useT();
  const STEPS = [
    { n: 1, to: "/",         key: "pitch.problem"  },
    { n: 2, to: "/capture",  key: "pitch.capture"  },
    { n: 3, to: "/squad",    key: "pitch.squad"    },
    { n: 4, to: "/allocate", key: "pitch.allocate" },
    { n: 5, to: "/settle",   key: "pitch.settle"   },
  ];
  return (
    <nav className="pitch-strip" aria-label="Pitch flow">
      {STEPS.map((s) => (
        <NavLink
          key={s.n}
          to={s.to}
          end={s.to === "/"}
          className={({ isActive }) => `step${isActive ? " active" : ""}`}
        >
          <span className="num">{s.n}</span>
          <span>{t(s.key)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
