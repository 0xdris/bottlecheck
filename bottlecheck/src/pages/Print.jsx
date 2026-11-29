import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import QRCode from "qrcode";
import { api } from "../api.js";

// A printable sheet of QR codes for one batch. Codes are drawn here, in the browser, and never leave the server
// except to the signed-in brewery.
export default function Print() {
  const { ref } = useParams();
  const [cells, setCells] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api(`/api/brewery/code-batches?ref=${encodeURIComponent(ref)}`)
      .then(async ({ codes }) => {
        const origin = window.location.origin;
        const drawn = await Promise.all(
          codes.map(async (c) => ({ code: c, img: await QRCode.toDataURL(`${origin}/v/${c}`, { margin: 1, width: 220 }) }))
        );
        if (live) setCells(drawn);
      })
      .catch((err) => live && setError(err.message));
    return () => { live = false; };
  }, [ref]);

  if (error) return <p className="warn-text" role="alert">{error}</p>;
  if (!cells) return <p className="mute">Preparing codes…</p>;

  return (
    <div className="print-page">
      <div className="no-print row">
        <button className="solid" onClick={() => window.print()}>Print</button>
        <span className="mute">{cells.length} codes in {ref}</span>
      </div>
      <div className="qr-sheet">
        {cells.map((c) => (
          <div className="qr-cell" key={c.code}>
            <img src={c.img} alt={`QR code ${c.code}`} />
            <div className="small"><code>{c.code}</code></div>
          </div>
        ))}
      </div>
    </div>
  );
}
