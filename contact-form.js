const contactForm = document.querySelector(".contact-form");
if (contactForm) {
  const button = contactForm.querySelector('button[type="submit"]');
  const status = document.querySelector("#contact-status");

  contactForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(contactForm).entries());
    button.disabled = true;
    button.textContent = "Sending...";
    status.textContent = "Sending your message...";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(fields),
        signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || result?.ok !== true) throw new Error(result?.error || "Could not confirm delivery.");
      contactForm.reset();
      status.textContent = "Thanks! Your message was sent. We will be in touch soon.";
    } catch (error) {
      status.textContent = error?.name === "AbortError"
        ? "This is taking longer than expected. We could not confirm delivery. Please email jamie@signalbandllc.com."
        : error.message || "We could not send your message. Please email jamie@signalbandllc.com.";
    } finally {
      clearTimeout(timer);
      button.disabled = false;
      button.textContent = "Submit";
    }
  });
}
