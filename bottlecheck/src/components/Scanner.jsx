import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

// Opens the back camera and reads QR codes from video frames. Calls onCode once with the first code it reads.
export default function Scanner({ onCode, onClose }) {
  const videoRef = useRef(null);
  // Keep the latest callback in a ref, so the camera loop doesn't restart on every render.
  const cbRef = useRef(onCode);
  cbRef.current = onCode;
  const [err, setErr] = useState("");

  useEffect(() => {
    let stream = null;
    let raf = 0;
    let stop = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        if (stop) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        const v = videoRef.current;
        v.srcObject = s;
        v.play();
        const tick = () => {
          if (stop) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const hit = jsQR(img.data, img.width, img.height);
            if (hit) { stop = true; cbRef.current(hit.data); return; }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => setErr("The camera is not available on this device. Check that camera access is allowed for this site."));

    // Stop the camera when the scanner closes, so the camera light goes off.
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog" role="dialog" aria-label="Scan a bottle">
        <p className="kicker">Scanner</p>
        <h2>Point the camera at the bottle</h2>
        <p className="mute" style={{ margin: "6px 0 12px" }}>Hold the QR code inside the frame.</p>
        {err ? <p>{err}</p> : <video ref={videoRef} playsInline muted />}
        <div className="row end"><button onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
