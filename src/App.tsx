import { useNavigate, Route, Routes } from "react-router-dom";
import { PitchStrip } from "./components/PitchStrip";
import { TopBar } from "./components/TopBar";
import Home from "./routes/Home";
import Capture from "./routes/Capture";
import Squad from "./routes/Squad";
import Allocate from "./routes/Allocate";
import Settle from "./routes/Settle";
import Guide from "./routes/Guide";
import Memory from "./routes/Memory";
import Wallet from "./routes/Wallet";
import Status from "./routes/Status";
import { useDemoModeHotkey } from "./lib/demoMode";
import { useStore } from "./lib/storage";

export default function App() {
  const { reset } = useStore();
  const nav = useNavigate();
  const demo = useDemoModeHotkey((on) => {
    if (on) {
      reset();
      nav("/");
    }
  });

  return (
    <div className="app-shell">
      <TopBar />
      <PitchStrip />
      <main className="app-body">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/capture" element={<Capture />} />
          <Route path="/squad" element={<Squad />} />
          <Route path="/allocate" element={<Allocate />} />
          <Route path="/settle" element={<Settle />} />
          <Route path="/guide" element={<Guide />} />
          <Route path="/memory/:id" element={<Memory />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/status" element={<Status />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      {demo && (
        <div className="demo-watermark" aria-hidden>DEMO MODE</div>
      )}
    </div>
  );
}
