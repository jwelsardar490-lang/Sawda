"use strict";
const express = require("express");
const crypto = require("crypto");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ACCESS_KEY = process.env.ACCESS_KEY;
const SESSION_SECRET = process.env.SESSION_SECRET;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

if (!ACCESS_KEY) console.warn("[RA WIN] ACCESS_KEY is not set in environment.");
if (!SESSION_SECRET) console.warn("[RA WIN] SESSION_SECRET is not set; a temporary secret will be used.");
const secret = SESSION_SECRET || crypto.randomBytes(32).toString("hex");

app.disable("x-powered-by");
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}
function verifyToken(token) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest();
  let actual;
  try { actual = Buffer.from(parts[1], "base64url"); } catch { return false; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    return payload.exp > Date.now();
  } catch { return false; }
}
function authorized(req, res, next) {
  const token = (req.headers.cookie || "").split(";").map(x => x.trim())
    .find(x => x.startsWith("ra_win_session="))?.slice("ra_win_session=".length);
  if (!verifyToken(token)) return res.status(401).json({ ok: false, error: "Access verification required." });
  next();
}

let attempts = new Map();
app.post("/api/verify-key", (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  if (recent.length >= 8) return res.status(429).json({ ok: false, error: "Too many attempts. Try again later." });
  const supplied = String(req.body?.key || "");
  if (!ACCESS_KEY || supplied.length > 160) {
    return res.status(503).json({ ok: false, error: "Access verification is not configured on the server." });
  }
  const a = Buffer.from(supplied);
  const b = Buffer.from(ACCESS_KEY);
  const match = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!match) {
    recent.push(now); attempts.set(ip, recent);
    return res.status(403).json({ ok: false, error: "Incorrect access key." });
  }
  attempts.delete(ip);
  const token = sign({ exp: now + SESSION_TTL_MS });
  res.setHeader("Set-Cookie", `ra_win_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS/1000)}`);
  return res.json({ ok: true });
});

app.post("/api/analyze", authorized, async (req, res) => {
  try {
    // Connect your genuine market-data/analysis engine in signal-engine.js.
    const engine = require("./signal-engine");
    const result = await engine.generateSignal(req.body || {});
    if (!result || !["CALL", "PUT"].includes(result.direction)) {
      return res.status(503).json({ ok: false, error: "Analysis engine is not connected yet." });
    }
    return res.json({ ok: true, direction: result.direction });
  } catch (err) {
    console.error("[RA WIN] Analysis error:", err.message);
    return res.status(503).json({ ok: false, error: "Analysis engine is unavailable." });
  }
});


app.post("/api/execute-trade", authorized, async (req, res) => {
  const direction = String(req.body?.direction || "");
  if (!["CALL", "PUT"].includes(direction)) {
    return res.status(400).json({ ok: false, error: "Invalid trade direction." });
  }
  try {
    // Add your broker's official, authorized order API adapter here.
    // No browser clicks or simulated orders are used by this starter.
    const broker = require("./broker-adapter");
    const result = await broker.executeTrade({ direction, amount: req.body?.amount });
    if (!result || result.ok !== true) {
      return res.status(503).json({ ok: false, error: "Broker did not confirm the order." });
    }
    return res.json({ ok: true, orderId: result.orderId || null });
  } catch (err) {
    console.error("[RA WIN] Broker execution unavailable:", err.message);
    return res.status(503).json({ ok: false, error: "Auto Trade integration is not configured." });
  }
});

app.get("/api/session", (req, res) => {
  const token = (req.headers.cookie || "").split(";").map(x => x.trim())
    .find(x => x.startsWith("ra_win_session="))?.slice("ra_win_session=".length);
  res.json({ authorized: verifyToken(token) });
});

app.post("/api/logout", (req, res) => {
  res.setHeader("Set-Cookie", "ra_win_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0");
  res.json({ ok: true });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`[RA WIN] running on port ${PORT}`));
