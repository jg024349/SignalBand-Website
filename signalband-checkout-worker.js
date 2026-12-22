const products = [
  {field: "software", name: "Software Ownership", cents: 50000},
  {field: "standard", name: "Standard Watch", cents: 20000},
  {field: "rugged", name: "Rugged Watch", cents: 30000}
];

function serviceChargePercent() { return 3; }

function ready(env) {
  return Boolean(env.SQUARE_ACCESS_TOKEN && env.SQUARE_LOCATION_ID &&
    /^(0|[1-9][0-9]{0,6})$/.test(String(env.SHIPPING_CENTS ?? "")));
}

function page(message, status) {
  return new Response(
    "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>SignalBand checkout</title>" +
    "<h1>SignalBand checkout</h1><p>" + message +
    "</p><p><a href=\"/store.html#store-products\">Return to your order</a></p>",
    {status, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store"}}
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/team-checkout") return new Response("Not found", {status: 404});
    if (request.method === "GET") {
      return Response.json({ready: ready(env), serviceChargePercent: serviceChargePercent()}, {headers: {"Cache-Control": "no-store"}});
    }
    if (request.method !== "POST") return new Response("Method not allowed", {status: 405});
    if (request.headers.get("Origin") !== url.origin) return page("Open checkout from the SignalBand store.", 403);
    if (!ready(env)) return page("Checkout is being configured. Please contact SignalBand to order.", 503);

    let form;
    try { form = await request.formData(); }
    catch { return page("Please review your order and try again.", 400); }
    const lines = [];
    for (const product of products) {
      const raw = form.get(product.field) ?? "0";
      const valid = product.field === "software" ? /^[01]$/.test(raw) : /^(0|[1-9][0-9]{0,2})$/.test(raw);
      if (!valid) return page("Please check the quantities in your order.", 400);
      if (Number(raw) > 0) lines.push({
        name: product.name,
        quantity: String(Number(raw)),
        base_price_money: {amount: product.cents, currency: "USD"}
      });
    }
    const requestId = form.get("requestId");
    if (lines.length === 0 || typeof requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(requestId)) {
      return page("Please review your order and try again.", 400);
    }

    const hasWatches = Number(form.get("standard")) + Number(form.get("rugged")) > 0;
    const options = {
      ask_for_shipping_address: hasWatches,
      redirect_url: new URL("/store.html", url).href
    };
    if (hasWatches && Number(env.SHIPPING_CENTS) > 0) {
      options.shipping_fee = {
        name: "Shipping",
        charge: {amount: Number(env.SHIPPING_CENTS), currency: "USD"}
      };
    }
    try {
      const rate = serviceChargePercent();
      const serviceCharges = rate > 0 ? [{
        name: "Checkout service charge",
        percentage: String(rate),
        scope: "ORDER",
        calculation_phase: "SUBTOTAL_PHASE",
        taxable: false
      }] : [];
      const square = await fetch("https://connect.squareup.com/v2/online-checkout/payment-links", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + env.SQUARE_ACCESS_TOKEN,
          "Content-Type": "application/json",
          "Square-Version": "2026-12-16"
        },
        body: JSON.stringify({
          idempotency_key: requestId,
          order: {
            location_id: env.SQUARE_LOCATION_ID,
            line_items: lines,
            service_charges: serviceCharges,
            pricing_options: {auto_apply_taxes: true}
          },
          checkout_options: options
        })
      });
      if (square.ok) {
        const checkout = (await square.json()).payment_link?.url;
        if (checkout) return Response.redirect(checkout, 303);
      }
    } catch { /* Keep the customer on a recoverable page. */ }
    return page("Square checkout could not open. Your order is still available in the store tab.", 502);
  }
};