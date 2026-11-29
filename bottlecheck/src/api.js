// One place for every call to the server. Errors carry the server's message, so screens can show it as is.
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Something went wrong. Try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}

// Turns what a QR code holds into an in-app path. Accepts a full link or a bare code. Returns null otherwise.
export function codeToPath(raw) {
  const text = String(raw ?? "").trim();
  try {
    const url = new URL(text);
    return url.pathname.startsWith("/v/") ? url.pathname : null;
  } catch {
    const code = text.toUpperCase();
    return /^[A-HJ-KM-NP-Z2-9]{12}$/.test(code) ? `/v/${code}` : null;
  }
}
