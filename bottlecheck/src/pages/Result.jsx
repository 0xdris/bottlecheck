import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import { api } from "../api.js";

// Requests that are still waiting, keyed by code. Stops React's development double-run from checking twice.
const inFlight = new Map();

// The first check of a code is the only one that marks it. Its answer is kept for this tab, so a page
// refresh shows the same result instead of "Previously verified".
function verifyOnce(code) {
  const key = `bc_result_${code}`;
  const saved = sessionStorage.getItem(key);
  if (saved) return Promise.resolve(JSON.parse(saved));
  if (!inFlight.has(code)) {
    inFlight.set(
      code,
      api("/api/verify", { method: "POST", body: { code } })
        .then((data) => {
          sessionStorage.setItem(key, JSON.stringify(data));
          inFlight.delete(code);
          return data;
        })
        .catch((err) => {
          inFlight.delete(code);
          throw err;
        })
    );
  }
  return inFlight.get(code);
}

const TONE = { authentic: "ok", already_verified: "warn", locked: "warn", not_registered: "warn" };

export default function Result() {
  const { code } = useParams();
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let live = true;
    verifyOnce(code)
      .then((data) => live && setState({ status: "done", data }))
      .catch((err) => live && setState({ status: "error", message: err.message }));
    return () => { live = false; };
  }, [code]);

  return (
    <div className="consumer">
      <header className="topbar"><Logo height={40} /></header>
      <main className="narrow">
        {state.status === "loading" && <p className="mute">Checking this bottle…</p>}
        {state.status === "error" && (
          <div className="card result invalid">
            <h2>We could not check this bottle</h2>
            <p className="mute">{state.message}</p>
          </div>
        )}
        {state.status === "done" && (
          <div className={`card result ${state.data.result}`} role="status">
            <div className="between">
              <h2>{state.data.title}</h2>
              <span className={`badge ${TONE[state.data.result] ?? "bad"}`}>{state.data.title}</span>
            </div>
            <p className="mute top-gap">{state.data.message}</p>
            {state.data.details && (
              <div className="details">
                <div><span>Product</span><b>{state.data.details.product}</b></div>
                <div><span>Manufacturer</span><b>{state.data.details.brewery}</b></div>
                <div><span>Batch no.</span><b>{state.data.details.batchNo}</b></div>
                <div><span>Carton no.</span><b>{state.data.details.cartonNo ?? "Not recorded"}</b></div>
                <div><span>Manufactured</span><b>{formatDate(state.data.details.manufacturedOn)}</b></div>
                <div><span>Expiry date</span><b>{formatDate(state.data.details.expiryOn)}</b></div>
              </div>
            )}
            <p className="mute small top-gap">Bottle code: {code}</p>
          </div>
        )}
      </main>
    </div>
  );
}

function formatDate(value) {
  if (!value) return "Not recorded";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
