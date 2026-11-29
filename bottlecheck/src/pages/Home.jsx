import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import Scanner from "../components/Scanner.jsx";
import { codeToPath } from "../api.js";

// The consumer's only screen: scan, then see the result. No sign-in, no personal details, nothing to pay.
export default function Home() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  function onCode(raw) {
    setOpen(false);
    const path = codeToPath(raw);
    if (path) navigate(path);
    else setError("This QR code is not a BottleCheck code.");
  }

  return (
    <div className="consumer">
      <header className="topbar"><Logo height={40} /></header>
      <main className="narrow">
        <p className="kicker">Check a bottle</p>
        <h1>Scan the QR code on the bottle</h1>
        <p className="mute">We will confirm whether the bottle is authentic and show its details. No sign-in or personal details are needed, and checking is free.</p>
        <button className="scanbtn" onClick={() => { setError(""); setOpen(true); }}>Scan bottle</button>
        {error && <p className="warn-text" role="alert">{error}</p>}
      </main>
      {open && <Scanner onCode={onCode} onClose={() => setOpen(false)} />}
    </div>
  );
}
