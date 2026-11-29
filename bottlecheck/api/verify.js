// POST /api/verify  { "code": "2R2QVP2EJ7B2" }  (a bare code or a full link)
import { verifyCode } from "../lib/verify.js";
import { clientIp, rateLimited } from "../lib/ratelimit.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST" });
  }
  try {
    // 30 checks a minute from one address is far above a person scanning bottles, and stops automated guessing.
    if (await rateLimited(`verify:${clientIp(req)}`, 30)) {
      return res.status(429).json({ error: "Too many checks. Wait a minute and try again." });
    }
    const outcome = await verifyCode(req.body?.code, req.headers["user-agent"]);
    return res.status(200).json(outcome);
  } catch (err) {
    // The detail goes to the server log only. Database errors are never shown to the consumer.
    console.error("verify failed:", err);
    return res.status(500).json({ error: "Verification is unavailable. Try again shortly." });
  }
}
