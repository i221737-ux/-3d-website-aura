# AURA — Product Website and Orders

Interactive product website with a Vercel order API, Supabase order storage, and a private owner dashboard.

## Run locally

The static pages can be served with `npx serve .`. To run the API routes locally, configure the environment variables in `.env.local` and use `npx vercel dev`.

## Order backend setup

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL editor. Row Level Security is enabled and direct access for public and authenticated client roles is revoked; the database service key is used only by the Vercel API.
2. In Supabase Authentication, create and confirm an admin user. Set `ADMIN_EMAIL` to that account's email. The `/admin.html` dashboard uses Supabase email/password authentication and a signed, HTTP-only session cookie.
3. Configure a Resend account and verify the sender domain. Set `RESEND_API_KEY`, `ORDER_EMAIL_FROM`, and `ORDER_ALERT_EMAIL`. New orders are emailed to the configured alert recipient.
4. Configure the WhatsApp Business Cloud API. Create and get approval for a Utility template named `aura_order_update` using this body:

   `Hi {{1}}, your AURA order {{2}} is now {{3}}. Thank you for choosing AURA by Ayaan.`

   Set its language to the same value as `WHATSAPP_TEMPLATE_LANGUAGE`. The site sends this template only after an admin confirms or cancels an order, and only when the customer opted in to WhatsApp updates. The template must be approved by Meta before sending works.
5. Add the values from [`.env.example`](./.env.example) to the Vercel project's Environment Variables for the environments you use. `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `RESEND_API_KEY`, and `WHATSAPP_ACCESS_TOKEN` are server-only secrets; never add them to browser code or commit them. Generate a session secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
6. Redeploy after setting the variables. Customers submit orders at the product checkout. Review and update statuses at `/admin.html`; failed email or WhatsApp notifications can be retried there.

The checkout collects the customer's name, Pakistani mobile number, email, delivery address, product, and quantity. After an order is saved to the backend, the customer can open a prefilled WhatsApp message to AURA at `0307 0055110` and send the order details. The customer must tap Send in WhatsApp; submitting the form alone does not send a WhatsApp message. Review and confirm or cancel the saved order in `/admin.html`. WhatsApp opt-in is optional; only customers who opt in receive the configured status template after you update their order.
