import { currentSession } from "./session.js";

// Returns the signed-in session, or sends the error and returns null. Pass the roles allowed to use the route.
export function requireStaff(req, res, roles) {
  const s = currentSession(req);
  if (!s) {
    res.status(401).json({ error: "Sign in to continue." });
    return null;
  }
  if (roles && !roles.includes(s.role)) {
    res.status(403).json({ error: "This area is not available for your account." });
    return null;
  }
  return s;
}
