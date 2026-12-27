# Direct contact form setup

The home page submits directly to `/api/contact` through the Cloudflare Worker. After deployment, send a test inquiry and confirm that it arrives in Jamie's inbox.

1. In Cloudflare, open **Compute > Email Service > Email Sending** and onboard `forms.signalbandllc.com` as a sending domain. Cloudflare adds records for its sending subdomain; leave the existing Microsoft 365 MX records alone.
2. Under **Email Routing > Destination Addresses**, add and verify `jamie@signalbandllc.com` if it is not already verified.
3. Under **Workers & Pages**, create a new Worker named `signalband-contact`. Replace its code with `signalband-contact-worker.js` and deploy it.
4. In the new Worker's **Settings > Bindings**, add an **Email Sending** binding named `EMAIL`. Restrict its destination to `jamie@signalbandllc.com` if the dashboard offers that option. Deploy the binding change.
5. In **Settings > Domains & Routes**, add a route for `signalbandllc.com/api/contact*` to this Worker. If visitors can use `www.signalbandllc.com` without redirecting to the root domain, add `www.signalbandllc.com/api/contact*` too. Leave the website's Atlas tunnel and the checkout Worker routes unchanged.
6. Visit `https://signalbandllc.com/api/contact`. It should return `{"ready":true}`. Then publish `index.html`, `contact-form.js`, and `styles.css` to the website host and send one test inquiry from the live form. Confirm the message arrives in Jamie's inbox.

The Worker sends from `website@forms.signalbandllc.com` to Jamie's verified inbox, with the customer's address set as Reply-To. The endpoint validates required fields, limits message size, and ignores the existing honeypot field. A Cloudflare rate limit on `/api/contact` is recommended before launch.
