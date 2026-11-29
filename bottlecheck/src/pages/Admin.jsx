import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

const RESULT = { already_verified: "Checked again", withdrawn: "Withdrawn code scanned", locked: "Locked code scanned" };

export default function Admin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api("/api/admin/overview"));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function withdraw(e) {
    e.preventDefault();
    setError("");
    setNote("");
    try {
      await api("/api/admin/revoke", { method: "POST", body: { code } });
      setNote(`Code ${code.toUpperCase()} has been withdrawn.`);
      setCode("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data && !error) return <p className="mute">Loading…</p>;

  return (
    <div className="view">
      <div className="head">
        <div>
          <p className="kicker">Platform admin</p>
          <h1>Overview</h1>
        </div>
      </div>
      {error && <p className="warn-text" role="alert">{error}</p>}
      {note && <p className="notice" role="status">{note}</p>}

      <div className="grid stats">
        <div className="card stat"><span className="mute">Codes in the system</span><b>{data?.totalCodes ?? 0}</b></div>
        <div className="card stat"><span className="mute">Breweries</span><b>{data?.breweries?.length ?? 0}</b></div>
        <div className="card stat warn"><span className="mute">Alerts</span><b>{data?.alerts?.length ?? 0}</b></div>
      </div>

      <div className="split">
        <section className="card">
          <h2>Breweries</h2>
          <div className="list">
            {(data?.breweries ?? []).map((b) => (
              <div key={b.name}>
                <span>{b.name}</span>
                <span className="mute">{b.codes} codes · {b.verified} checked</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>Withdraw a code</h2>
          <form className="form top-gap" onSubmit={withdraw}>
            <label>Bottle code
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="12-character code" required />
            </label>
            <button type="submit">Withdraw code</button>
          </form>
        </section>
      </div>

      <section className="card top-gap">
        <h2>Alerts</h2>
        <div className="list">
          {(data?.alerts ?? []).length === 0 && <p className="mute">No alerts.</p>}
          {(data?.alerts ?? []).map((a, i) => (
            <div key={i}>
              <span><code>{a.code}</code> · {new Date(a.scanned_at).toLocaleString("en-GB")}</span>
              <span className="badge warn">{RESULT[a.result] ?? a.result}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
