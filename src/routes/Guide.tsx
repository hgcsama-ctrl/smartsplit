import { Link } from "react-router-dom";
import { COMICS, type Comic, type Panel } from "../lib/comics";

export default function Guide() {
  return (
    <>
      <section>
        <p className="eyebrow">How it works</p>
        <h1 className="h1">Three scenes you already know.</h1>
        <p className="subtle" style={{ marginTop: 10 }}>
          A flat-average split breaks the moment anyone orders differently. Here's why
          SmartSplit exists — in four panels each.
        </p>
      </section>

      {COMICS.map((c) => (
        <ComicBlock key={c.id} comic={c} />
      ))}

      <Link to="/capture" className="btn primary block">
        Try it now → Capture a receipt
      </Link>
    </>
  );
}

function ComicBlock({ comic }: { comic: Comic }) {
  return (
    <section className="comic">
      <div className="comic__header">
        <span className="comic__emoji">{comic.emoji}</span>
        <div>
          <h2 className="h2">{comic.title}</h2>
          <p className="subtle">{comic.subtitle}</p>
        </div>
      </div>
      <div className="comic__grid">
        {comic.panels.map((p, i) => (
          <ComicPanel key={i} index={i} panel={p} />
        ))}
      </div>
      <div className="comic__moral">
        <span className="comic__moral-tag">SmartSplit way</span>
        {comic.moral}
      </div>
    </section>
  );
}

function ComicPanel({ panel, index }: { panel: Panel; index: number }) {
  return (
    <div className={`panel panel--${panel.tone}`}>
      <span className="panel__num">{index + 1}</span>
      <div className="panel__scene">{panel.scene}</div>
      {panel.speech && (
        <div className="panel__bubble">
          {panel.speaker && <span className="panel__speaker">{panel.speaker}: </span>}
          {panel.speech}
        </div>
      )}
      <div className="panel__caption">{panel.caption}</div>
    </div>
  );
}
