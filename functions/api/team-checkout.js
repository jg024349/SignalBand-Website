// Cloudflare Pages environment settings. Store SQUARE_ACCESS_TOKEN as a secret.
const products = ["software", "standard", "rugged"];
function configured(env) {
  return Boolean(env.SQUARE_ACCESS_TOKEN && env.SQUARE_LOCATION_ID &&
    /^\d{1,7}$/.test(env.SHIPPING_CENTS || ""));
}

export function onRequestGet({env}) {
  return Response.json({ready: configured(env)}, {headers: {"Cache-Control": "no-store"}});
}

function retry(message, status) {
  return new Response("<!doctype html><html lang=en><meta charset=utf-8><title>SignalBand checkout</title><h1>SignalBand checkout</h1><p>" + message + "</p><p>Return to the store tab to review your order, or <a href='/store.html#store-products'>open the store</a>.</p>", {status, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store"}});
}

export async function onRequestPost({request, env}) {
  if (request.headers.get("Origin") !== new URL(request.url).origin) return retry("Please start checkout from the store.", 403);
  if (!configured(env)) return retry("Combined checkout is unavailable. Please request a team invoice.", 503);
  const form = await request.formData();
  const items = [];
  for (const key of products) {
    const raw = form.get(key) ?? "0";
    if (!(key === "software" ? /^[01]$/ : /^\d{1,3}$/).test(raw)) return retry("Please check the quantities in your order.", 400);
    if (Number(raw)) items.push({name: key === "software" ? "Software Ownership" : key === "standard" ? "Standard Watch" : "Rugged Watch", quantity: String(Number(raw)), base_price_money: {amount: key === "software" ? 50000 : key === "standard" ? 20000 : 30000, currency: "USD"}});
  }
  const requestId = form.get("requestId");
  if (!items.length || !/^[a-f0-9-]{36}$/i.test(requestId)) return retry("Please review your order and try again.", 400);
  const ship = Number(form.get("standard")) + Number(form.get("rugged")) > 0;
  const options = {ask_for_shipping_address: ship, redirect_url: new URL("/store.html", request.url).href};
  if (ship && Number(env.SHIPPING_CENTS)) options.shipping_fee = {name: "Shipping", charge: {amount: Number(env.SHIPPING_CENTS), currency: "USD"}};
  try {
    const response = await fetch("https://connect.squareup.com/v2/online-checkout/payment-links", {
      method: "POST",
      headers: {"Authorization": "Bearer " + env.SQUARE_ACCESS_TOKEN, "Content-Type": "application/json", "Square-Version": "2025-10-16"},
      body: JSON.stringify({idempotency_key: requestId, order: {location_id: env.SQUARE_LOCATION_ID, line_items: items, pricing_options: {auto_apply_taxes: true}}, checkout_options: options})
    });
    if (response.ok) {
      const link = (await response.json()).payment_link?.url;
      if (link) return Response.redirect(link, 303);
    }
  } catch { /* Show the same recovery screen if Square is unreachable. */ }
  return retry("We couldn't open Square checkout. Your selections are still in the store tab.", 502);
}