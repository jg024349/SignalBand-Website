const PATH = "/api/contact";
const TO = "jamie@signalbandllc.com";
const FROM = "website@forms.signalbandllc.com";

function json(body, status = 200) {
  return Response.json(body, {status, headers: {"Cache-Control": "no-store"}});
}

function clean(value, limit) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== PATH) return json({error: "Not found"}, 404);
    if (request.method === "GET") return json({ready: typeof env.EMAIL?.send === "function"});
    if (request.method !== "POST") return json({error: "Method not allowed"}, 405);
    if (request.headers.get("Origin") !== url.origin) return json({error: "Invalid origin"}, 403);
    if (typeof env.EMAIL?.send !== "function") return json({error: "Contact form is not ready"}, 503);
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return json({error: "Invalid request"}, 415);
    const raw = await request.text();
    if (raw.length > 10000) return json({error: "Message is too long"}, 413);
    let data;
    try { data = JSON.parse(raw); } catch { return json({error: "Invalid request"}, 400); }
    if (clean(data._honey, 100)) return json({ok: true});
    const name = clean(data.name, 100);
    const email = clean(data.email, 254);
    const phone = clean(data.phone, 50);
    const team = clean(data.team, 100);
    const message = clean(data.message, 4000);
    if (!name || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({error: "Please enter your name, valid email, and phone number."}, 400);
    }
    const text = [
      "New SignalBand demo request", "",
      "Name: " + name, "Email: " + email, "Phone: " + phone,
      "Team / Program: " + (team || "Not provided"), "",
      "Message:", message || "Not provided"
    ].join("\n");
    try {
      await env.EMAIL.send({
        from: FROM,
        to: TO,
        replyTo: email,
        subject: "New SignalBand demo request",
        text
      });
      return json({ok: true});
    } catch (error) {
      console.error("Contact email failed", error?.code || "unknown");
      return json({error: "We could not send your message. Please email jamie@signalbandllc.com."}, 502);
    }
  }
};
