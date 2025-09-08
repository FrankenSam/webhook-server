const express = require("express");
const crypto = require("crypto");

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "dev-verify-token";
const APP_SECRET = process.env.APP_SECRET; // optional: for X-Hub-Signature-256 verification

const app = express();

// keep raw body for signature verification
app.use(express.json({
  verify: (req, res, buf) => { req.rawBody = buf; }
}));

function validSig(raw, header) {
  // if no APP_SECRET is set, skip strict checking (still fine for dev)
  if (!APP_SECRET) return true;
  if (!header || !header.startsWith("sha256=")) return false;

  const sent = header.slice(7);
  const mac = crypto.createHmac("sha256", APP_SECRET).update(raw).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(mac, "hex"), Buffer.from(sent, "hex"));
  } catch {
    return false;
  }
}

// GET: webhook verification handshake
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === VERIFY_TOKEN && challenge) {
    return res.status(200).send(challenge);
  }
  return res.status(403).send("Verification failed");
});

// POST: receive events
app.post("/webhook", (req, res) => {
  const sig = req.get("X-Hub-Signature-256");
  if (!validSig(req.rawBody, sig)) {
    return res.status(403).send("Invalid signature");
  }

  console.log("== HEADERS ==");
  console.log(req.headers);
  console.log("== RAW BODY ==");
  console.log(req.rawBody.toString());

  // IMPORTANT: respond fast so the sender doesn't retry
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Listening on ${PORT}`));
