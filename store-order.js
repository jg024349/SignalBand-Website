const form = document.querySelector("#team-order");
const software = form.elements.software;
const standard = form.elements.standard;
const rugged = form.elements.rugged;
const summary = document.querySelector("#order-summary");
const action = document.querySelector("#order-action");
const hint = document.querySelector("#order-hint");
const storageKey = "signalband.team-order.v1";
const currency = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD", maximumFractionDigits: 0});
let combinedCheckout = false;
let serviceChargePercent = 3;
try {
  const saved = JSON.parse(sessionStorage.getItem(storageKey));
  if (saved) {
    software.checked = saved.software === true;
    standard.value = saved.standard;
    rugged.value = saved.rugged;
  }
} catch { /* Browser storage is optional. */ }

function updateOrder() {
  const quantities = {software: Number(software.checked), standard: Number(standard.value), rugged: Number(rugged.value)};
  const lines = [
    [quantities.software, "Software Ownership", 500],
    [quantities.standard, "Standard Watch", 200],
    [quantities.rugged, "Rugged Watch", 300]
  ].filter(([quantity]) => quantity > 0);
  const valid = form.checkValidity() && lines.length > 0;
  const subtotal = lines.reduce((sum, [qty, , price]) => sum + qty * price, 0);
  const description = lines.map(([qty, name, price]) => qty + " × " + name + " (" + currency.format(qty * price) + ")");
  summary.textContent = valid ? description.join(" · ") : "Choose software or enter a watch quantity to start your order.";
  document.querySelector("#subtotal").textContent = valid ? currency.format(subtotal) : "—";
  const shipping = quantities.standard + quantities.rugged > 0 ? 25 : 0;
  const serviceCharge = Math.round(subtotal * serviceChargePercent) / 100;
  document.querySelector("#order-shipping").textContent = valid ? "Shipping: " + currency.format(shipping) : "";
  document.querySelector("#order-service-charge").textContent = valid && serviceChargePercent > 0 ? "Checkout service charge (" + serviceChargePercent + "%): " + currency.format(serviceCharge) : "";
  document.querySelector("#order-total").textContent = valid ? "Total before tax: " + currency.format(subtotal + shipping + serviceCharge) : "";
  action.disabled = !valid;
  action.textContent = combinedCheckout ? "Check out with Square" : "Request a team invoice";
  hint.textContent = combinedCheckout ? "Square opens in a new tab. Your selections stay here." : "Email your selections to receive one Square invoice for the whole order.";
  try { sessionStorage.setItem(storageKey, JSON.stringify({software: software.checked, standard: standard.value, rugged: rugged.value})); } catch {}
  return {quantities, description, subtotal};
}

form.addEventListener("input", updateOrder);
form.addEventListener("submit", event => {
  const order = updateOrder();
  if (action.disabled) { event.preventDefault(); return; }
  if (combinedCheckout) {
    form.elements.requestId.value = crypto.randomUUID();
    return;
  }
  event.preventDefault();
  const body = ["Please send me a Square invoice for this order.", "", ...order.description, "Subtotal before tax and shipping: " + currency.format(order.subtotal), "Flat shipping for watch orders: " + currency.format(order.quantities.standard + order.quantities.rugged > 0 ? 25 : 0), "Checkout service charge (3%): " + currency.format(order.subtotal * 0.03), "", "Team name:", "Shipping ZIP code:"].join("\n");
  location.href = "mailto:jamie@signalbandllc.com?subject=SignalBand%20team%20order&body=" + encodeURIComponent(body);
});
updateOrder();
if (location.protocol === "https:" || location.protocol === "http:") {
  fetch("/api/team-checkout", {cache: "no-store"}).then(r => r.ok ? r.json() : null).then(data => {
    combinedCheckout = data?.ready === true && Number(data?.serviceChargePercent) === 3;
    updateOrder();
  }).catch(() => {});
}