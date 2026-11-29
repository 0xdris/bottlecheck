import { currentSession } from "../../lib/session.js";

// The front end calls this on load to decide whether to show the staff screens.
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Use GET" });
  const s = currentSession(req);
  if (!s) return res.status(401).json({ error: "Sign in to continue." });
  return res.status(200).json({ email: s.email, role: s.role });
}
