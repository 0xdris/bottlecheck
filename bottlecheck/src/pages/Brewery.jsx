import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

const STATUS = { issued: "Active", locked: "Locked", revoked: "Withdrawn" };
const TONE = { issued: "ok", locked: "warn", revoked: "bad" };
const RESULT = { authentic: "Authentic", already_verified: "Previously verified", withdrawn: "Withdrawn", locked: "Locked", not_registered: "Not registered", unknown: "Not authentic" };

export default function Brewery() {
  const [data, setData] = useState(null);
  const [batches, setBatches] = useState([]);
  const [error, setError] = useState("");
  const [batchRef, setBatchRef] = useState("");
  const [count, setCount] = useState(50);
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [summary, list] = await Promise.all([api("/api/brewery/summary"), api("/api/brewery/code-batches")]);
      setData(summary);
      setBatches(list.batches);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createBatch(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api("/api/brewery/code-batches", { method: "POST", body: { batchRef, count: Number(count) } });
      setCreated(res);
      setBatchRef("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function downloadCsv(ref) {
    const { codes } = await api(`/api/brewery/code-batches?ref=${encodeURIComponent(ref)}`);
    const rows = ["code,status,batch,link"];
    for (const c of codes) rows.push(`${c},unscanned,${ref},${window.location.origin}/v/${c}`);
    const url = URL.createObjectURL(new Blob([rows.join("\n") + "\n"], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${ref}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!data && !error) return <p className="mute">Loading…</p>;

  const s = data?.stats ?? {};
  return (
    <div className="view">
      <div className="head">
        <div>
          <p className="kicker">Brewery dashboard</p>
          <h1>Your codes and records</h1>
        </div>
      </div>
      {error && <p className="warn-text" role="alert">{error}</p>}

      <div className="grid stats">
        <div className="card stat"><span className="mute">Codes issued</span><b>{s.issued ?? 0}</b></div>
        <div className="card stat ok"><span className="mute">Packed onto bottles</span><b>{s.registered ?? 0}</b></div>
        <div className="card stat ok"><span className="mute">Authentic checks</span><b>{s.verified ?? 0}</b></div>
        <div className="card stat warn"><span className="mute">Locked</span><b>{s.locked ?? 0}</b></div>
        <div className="card stat bad"><span className="mute">Withdrawn</span><b>{s.withdrawn ?? 0}</b></div>
      </div>

      <div className="split">
        <section className="card">
          <h2>Create a code batch</h2>
          <p className="mute small top-gap">Each batch is a set of new codes. Use a new name for every batch.</p>
          <form className="form" onSubmit={createBatch}>
            <label>Batch name
              <input value={batchRef} onChange={(e) => setBatchRef(e.target.value)} placeholder="BATCH-002" required />
            </label>
            <label>How many codes
              <input type="number" min="1" max="1000" value={count} onChange={(e) => setCount(e.target.value)} required />
            </label>
            <button className="solid" type="submit" disabled={busy}>{busy ? "Creating…" : "Create codes"}</button>
          </form>
          {created && (
            <div className="notice top-gap">
              <b>{created.count} codes created in {created.batchRef}.</b>
              <div className="row">
                <button onClick={() => downloadCsv(created.batchRef)}>Download CSV</button>
                <Link className="button-link" to={`/staff/print/${created.batchRef}`}>Print QR sheet</Link>
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Batches</h2>
          {batches.length === 0 && <p className="mute top-gap">No batches yet.</p>}
          <div className="list">
            {batches.map((b) => (
              <div key={b.batch_ref}>
                <span><b>{b.batch_ref}</b> · {b.issued_count} codes · {b.verified} checked</span>
                <span className="row">
                  <button className="ghost" onClick={() => downloadCsv(b.batch_ref)}>CSV</button>
                  <Link className="button-link" to={`/staff/print/${b.batch_ref}`}>Print</Link>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card top-gap">
        <h2>Bottles</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Code</th><th>Product</th><th>Batch</th><th>Carton</th><th>Status</th></tr></thead>
            <tbody>
              {(data?.bottles ?? []).map((x) => (
                <tr key={x.code}>
                  <td><code>{x.code}</code></td>
                  <td>{x.brand ?? <span className="mute">Not packed yet</span>}</td>
                  <td>{x.batch_no ?? "—"}</td>
                  <td>{x.carton_no ?? "—"}</td>
                  <td><span className={`badge ${x.first_verified_at ? "ok" : TONE[x.status]}`}>{x.first_verified_at ? "Checked" : STATUS[x.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card top-gap">
        <h2>Recent checks</h2>
        <div className="list">
          {(data?.scans ?? []).length === 0 && <p className="mute">No checks yet.</p>}
          {(data?.scans ?? []).map((x, i) => (
            <div key={i}>
              <span><code>{x.code}</code> · {new Date(x.scanned_at).toLocaleString("en-GB")}</span>
              <span className="badge muted">{RESULT[x.result] ?? x.result}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
