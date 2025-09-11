// server.js — ultra-verbose test webhook (no POST rejections)
const express = require("express");
const app = express();

// === CONFIG ===
// Keep VERIFY_TOKEN for Meta's GET verification only
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "dev-verify-token";

// Increase limits + capture raw bodies for ALL content types
app.use(express.raw({ type: "*/*", limit: "10mb" }));

// Per-request logging: everything in, nothing hidden
app.use((req, res, next) => {
  const t = new Date().toISOString();
  console.log("----- INCOMING REQUEST -----");
  console.log("time:", t);
  console.log("method:", req.method);
  console.log("path:", req.originalUrl);
  console.log("query:", req.query);
  console.log("headers:", req.headers);
  if (req.body && req.body.length) {
    // req.body is a Buffer because we used express.raw()
    console.log("raw_body_len:", req.body.length);
    // Safe toString (won’t throw on binary; may look garbled if not text/JSON)
    console.log("raw_body_utf8:\n" + req.body.toString("utf8"));
    // Best-effort pretty JSON preview
    try {
      const parsed = JSON.parse(req.body.toString("utf8"));
      console.log("parsed_json_preview:", JSON.stringify(parsed, null, 2));
    } catch (_) {
      console.log("parsed_json_preview: <not JSON>");
    }
  } else {
    console.log("raw_body_len: 0");
  }
  console.log("----------------------------");
  next();
});

// GET /webhook — required Meta verification handshake
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  // MUST echo the challenge only when mode+token match, or Meta won’t deliver POSTs later
  if (mode === "subscribe" && token === VERIFY_TOKEN && challenge) {
    return res.status(200).type("text/plain").send(challenge);
  }
  // Even on failure, we log everything above. Meta expects 403 here if it doesn’t match.
  return res.status(403).send("Verification failed");
});

// POST /webhook — accept and log EVERYTHING, never reject
app.post("/webhook", (req, res) => {
  // Don’t do any production-style checks; this is a test sink.
  // Always 200 so nothing gets dropped by our server.
  return res.status(200).send("OK");
});

// Catch-all: log any other routes/methods so you see typos/misconfigs
app.all("*", (req, res) => {
  console.log("CATCH-ALL HIT:", req.method, req.originalUrl);
  return res.status(404).send("Not found");
});

// Health check (optional)
app.get("/healthz", (_req, res) => res.status(200).send("ok"));

// Crash logging so you don’t miss failures in Render logs
process.on("uncaughtException", (err) => {
  console.error("uncaughtException:", err);
});
process.on("unhandledRejection", (reason) => {
  console.error("unhandledRejection:", reason);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Listening on ${PORT}`);
});
