const TIMEOUT_MS = 15000;

function parseBody(body) {
  if (!body) return null;
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return typeof body === "object" ? body : null;
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  const targetUrl = process.env.GHL_WEBHOOK_URL;
  if (!targetUrl) {
    console.error("Missing GHL_WEBHOOK_URL environment variable.");
    return sendJson(res, 500, { ok: false, error: "Server configuration error" });
  }

  const payload = parseBody(req.body);
  if (!payload || !payload.full_name || !payload.email || !payload.phone) {
    return sendJson(res, 400, { ok: false, error: "Invalid submission payload" });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!upstream.ok) {
      console.error("Upstream delivery failed with status:", upstream.status);
      return sendJson(res, 502, { ok: false, error: "Upstream request failed" });
    }

    return sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error("Upstream request error:", err && err.name ? err.name : "UnknownError");
    return sendJson(res, 504, { ok: false, error: "Upstream request timed out or failed" });
  } finally {
    clearTimeout(timer);
  }
};

