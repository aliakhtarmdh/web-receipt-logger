// Receipt inbox: receives Apple Pay Wallet Transactions from iOS Shortcuts,
// holds them until the web app pulls and acknowledges them.
//
//   POST /capture  (WRITE_TOKEN)  store one Wallet Transaction
//   GET  /pending  (READ_TOKEN)   list stored items
//   POST /ack      (READ_TOKEN)   delete items the app has pulled
//
// Runs on the Cloudflare free plan: keep CPU work and D1 queries small.

var MAX_BODY_BYTES = 2048;
var MAX_CAPTURE_BYTES = 32768;
var MAX_CAPTURE_LINES = 100;
var MAX_ACK_IDS = 100;
var MAX_STORED = 1000;
var MAX_FAILURES_PER_MINUTE = 20;
var RETENTION_DAYS = 30;

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (err) {
      return json({ error: "error" }, 500, request, env, false);
    }
  },

  async scheduled(event, env) {
    var cutoff = Date.now() - RETENTION_DAYS * 86400000;
    await env.DB.batch([
      env.DB.prepare("DELETE FROM captures WHERE created_at < ?1").bind(cutoff),
      env.DB.prepare("DELETE FROM auth_failures_ip WHERE bucket < ?1").bind(Math.floor(Date.now() / 60000) - 60)
    ]);
  }
};

async function route(request, env) {
  var url = new URL(request.url);
  var path = url.pathname;
  var method = request.method;

  if (url.protocol !== "https:") return json({ error: "error" }, 400, request, env, false);

  if (method === "OPTIONS") return preflight(request, env);

  if (path === "/capture" && method === "POST") {
    if (!(await authorize(request, env, env.WRITE_TOKEN))) return unauthorized(request, env);
    return capture(request, env);
  }
  if (path === "/pending" && method === "GET") {
    if (!(await authorize(request, env, env.READ_TOKEN))) return unauthorized(request, env);
    return pending(request, env);
  }
  if (path === "/ack" && method === "POST") {
    if (!(await authorize(request, env, env.READ_TOKEN))) return unauthorized(request, env);
    return ack(request, env);
  }
  return json({ error: "not found" }, 404, request, env, false);
}

// ---------- handlers ----------

// Body is one or more JSON objects, one per line (the Shortcut's retry file is sent as-is).
// Each line: { merchant, amount, card?, currency?, timestamp? }.
// A duplicate (same merchant, amount, timestamp) is ignored but still counts as success, so a
// resend is safe. Invalid lines are dropped and counted in "rejected", so one bad line cannot
// block the rest of the retry file.
async function capture(request, env) {
  var text = await readText(request, MAX_CAPTURE_BYTES);
  if (text === null) return json({ error: "invalid" }, 400, request, env, false);

  var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, MAX_CAPTURE_LINES);
  if (!lines.length) return json({ error: "invalid" }, 400, request, env, false);

  var now = Date.now();
  var stmts = [];
  var rejected = 0;
  lines.forEach(function (line) {
    var rec = parseRecord(line);
    if (!rec) { rejected++; return; }
    stmts.push(env.DB.prepare(
      "INSERT OR IGNORE INTO captures (merchant, amount_cents, currency, card, ts, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
    ).bind(rec.merchant, rec.amountCents, rec.currency, rec.card, rec.ts, now));
  });

  var accepted = 0;
  if (stmts.length) {
    var count = await env.DB.prepare("SELECT COUNT(*) AS n FROM captures").first();
    if (count && count.n + stmts.length > MAX_STORED) return json({ error: "full" }, 507, request, env, false);
    var results = await env.DB.batch(stmts);
    // meta.changes is 1 for a new row and 0 when INSERT OR IGNORE skipped a duplicate.
    results.forEach(function (r) { if (r && r.meta && r.meta.changes > 0) accepted++; });
  }
  return json({ ok: true, accepted: accepted, duplicates: stmts.length - accepted, rejected: rejected }, 200, request, env, false);
}

function parseRecord(line) {
  var body;
  try { body = JSON.parse(line); } catch (e) { return null; }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;

  var merchant = cleanText(body.merchant, 100);
  var amountCents = parseAmountCents(body.amount);
  var currency = pickCurrency(body);
  var card = body.card ? cleanText(String(body.card), 60) : null;
  var ts = parseTimestamp(body.timestamp);
  if (!merchant || amountCents === null || !currency || !ts) return null;
  return { merchant: merchant, amountCents: amountCents, currency: currency, card: card, ts: ts };
}

// Explicit "currency" wins. Otherwise detect it from the amount text:
// "RM12.50" -> MYR, "USD 5.00" -> USD, a bare symbol like "$5.00" -> XXX (unknown, the app asks you for the RM amount),
// a plain number -> MYR.
function pickCurrency(body) {
  if (typeof body.currency === "string" && body.currency.trim()) {
    var c = body.currency.trim().toUpperCase();
    return /^[A-Z]{3}$/.test(c) ? c : null;
  }
  if (typeof body.amount !== "string") return "MYR";
  var s = body.amount.trim();
  var letters = s.replace(/[^A-Za-z]/g, "").toUpperCase();
  if (letters === "RM") return "MYR";
  if (letters.length === 3) return letters;
  if (/[^0-9.,\s\-A-Za-z]/.test(s) || letters.length) return "XXX";
  return "MYR";
}

async function pending(request, env) {
  var res = await env.DB.prepare(
    "SELECT id, merchant, amount_cents, currency, card, ts FROM captures ORDER BY id LIMIT 100"
  ).all();
  var items = (res.results || []).map(function (r) {
    return { id: r.id, merchant: r.merchant, amount: r.amount_cents / 100, currency: r.currency, card: r.card, timestamp: r.ts };
  });
  return json({ items: items }, 200, request, env, true);
}

async function ack(request, env) {
  var body = await readJson(request);
  if (!body || !Array.isArray(body.ids) || body.ids.length > MAX_ACK_IDS) {
    return json({ error: "invalid" }, 400, request, env, true);
  }
  var ids = body.ids.filter(function (n) { return Number.isInteger(n) && n > 0; });
  if (ids.length) {
    await env.DB.batch(ids.map(function (id) {
      return env.DB.prepare("DELETE FROM captures WHERE id = ?1").bind(id);
    }));
  }
  return json({ ok: true }, 200, request, env, true);
}

// ---------- auth ----------

async function authorize(request, env, expected) {
  if (!expected) return false;
  var header = request.headers.get("Authorization") || "";
  var m = /^Bearer (.+)$/.exec(header);
  var supplied = m ? m[1] : "";

  var ipKey = await clientKey(request, env);
  if (await isLockedOut(env, ipKey)) return false;

  var ok = await safeEqual(supplied, expected);
  if (!ok) await recordFailure(env, ipKey);
  return ok;
}

// Rate limiting is per client, so a stranger who finds the URL can only lock out themselves.
// Cloudflare sets CF-Connecting-IP and clients cannot override it. IPv6 is grouped by /64,
// because one device or network usually holds a whole /64 and could rotate addresses inside it.
// The stored key is a SHA-256 of the address mixed with WRITE_TOKEN, so the table holds no readable IPs.
async function clientKey(request, env) {
  var ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (ip.indexOf(":") !== -1) ip = ipv6Prefix64(ip);
  var digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((env.WRITE_TOKEN || "") + "|" + ip));
  return Array.from(new Uint8Array(digest).slice(0, 16)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
}

// Compare SHA-256 digests with a constant-time comparison, so length and content do not leak.
async function safeEqual(a, b) {
  var enc = new TextEncoder();
  var da = await crypto.subtle.digest("SHA-256", enc.encode(a));
  var db = await crypto.subtle.digest("SHA-256", enc.encode(b));
  return crypto.subtle.timingSafeEqual(da, db);
}

async function isLockedOut(env, ipKey) {
  var bucket = Math.floor(Date.now() / 60000);
  var row = await env.DB.prepare("SELECT count FROM auth_failures_ip WHERE ip_key = ?1 AND bucket = ?2").bind(ipKey, bucket).first();
  return !!row && row.count >= MAX_FAILURES_PER_MINUTE;
}

async function recordFailure(env, ipKey) {
  var bucket = Math.floor(Date.now() / 60000);
  await env.DB.prepare(
    "INSERT INTO auth_failures_ip (ip_key, bucket, count) VALUES (?1, ?2, 1) ON CONFLICT(ip_key, bucket) DO UPDATE SET count = count + 1"
  ).bind(ipKey, bucket).run();
}

// "2001:db8::1" -> "2001:0db8:0000:0000::/64". Expands "::" so short and long forms of one address match.
function ipv6Prefix64(ip) {
  var halves = ip.split("::");
  var left = halves[0] ? halves[0].split(":") : [];
  var right = halves.length > 1 && halves[1] ? halves[1].split(":") : [];
  var fill = [];
  for (var i = left.length + right.length; i < 8; i++) fill.push("0");
  var groups = left.concat(fill, right).slice(0, 4).map(function (g) { return ("0000" + g).slice(-4).toLowerCase(); });
  return groups.join(":") + "::/64";
}

function unauthorized(request, env) {
  return json({ error: "unauthorized" }, 401, request, env, false);
}

// ---------- validation ----------

async function readText(request, max) {
  var len = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (len > max) return null;
  var text = await request.text();
  if (text.length > max) return null;
  return text;
}

async function readJson(request) {
  var text = await readText(request, MAX_BODY_BYTES);
  if (text === null) return null;
  try {
    var data = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch (e) {
    return null;
  }
}

function cleanText(value, max) {
  if (typeof value !== "string") return "";
  // strip control characters, collapse whitespace
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

// Accepts 12.5, "12.50", "RM12.50", "1,234.50". Returns integer cents, or null.
function parseAmountCents(value) {
  var n;
  if (typeof value === "number") n = value;
  else if (typeof value === "string") n = parseFloat(value.replace(/[^0-9.\-]/g, ""));
  else return null;
  if (!isFinite(n) || n <= 0 || n >= 10000000) return null;
  return Math.round(n * 100);
}

function parseTimestamp(value) {
  if (value === undefined || value === null || value === "") return new Date().toISOString();
  if (typeof value !== "string") return null;
  var d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

// ---------- responses and CORS ----------

// CORS is only added to the endpoints the web app calls (withCors = true).
function json(data, status, request, env, withCors) {
  var headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };
  if (withCors) addCors(headers, request, env);
  return new Response(JSON.stringify(data), { status: status, headers: headers });
}

function addCors(headers, request, env) {
  var origin = request.headers.get("Origin");
  if (origin && origin === env.ALLOWED_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
  }
}

function preflight(request, env) {
  var headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "600"
  };
  addCors(headers, request, env);
  return new Response(null, { status: 204, headers: headers });
}
