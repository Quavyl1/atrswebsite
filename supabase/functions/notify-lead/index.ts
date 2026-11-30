// ATRS lead notification — Supabase Edge Function
// Triggered by a Database Webhook on INSERT into proposal_requests,
// capability_requests, or newsletter_subscribers.
//
// Deploy:  supabase functions deploy notify-lead --project-ref ulufugwhojiuqcgemkpf
// Secrets: supabase secrets set RESEND_API_KEY=your_key_here
// Then create one Database Webhook per table (Dashboard > Database > Webhooks),
// pointing to this function's URL, event = INSERT.

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const NOTIFY_TO = "info@atrseng.co.ke";
const FROM = "ATRS Website <notifications@atrseng.co.ke>"; // domain must be verified in Resend
const PDF_URL = "https://atrseng.co.ke/capability-statement.pdf";

async function send(to: string, subject: string, html: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to, subject, html }),
  });
  if (!r.ok) console.error("resend error", r.status, await r.text());
}

Deno.serve(async (req) => {
  const payload = await req.json(); // { type: "INSERT", table, record, ... }
  const { table, record } = payload;

  if (table === "proposal_requests") {
    await send(NOTIFY_TO, `New proposal request — ${record.organisation}`,
      `<p><strong>${record.name}</strong> (${record.organisation}, ${record.email})</p>
       <p>${(record.message || "").replace(/</g, "&lt;")}</p>
       <p>Reply within 24 hours.</p>`);
    await send(record.email, "We received your brief — ATRS Engineering",
      `<p>Thank you, ${record.name}. A lead engineer is reading your brief and will reply within 24 hours.</p>
       <p>If you have ToR or tender documents, reply to this email with them attached.</p>
       <p>— ATRS Engineering Consultants Limited, The Oval, Westlands, Nairobi</p>`);
  }

  if (table === "capability_requests") {
    await send(record.email, "Your ATRS capability statement",
      `<p>Thank you for your interest in ATRS Engineering.</p>
       <p><a href="${PDF_URL}">Download the capability statement (PDF)</a></p>
       <p>Planning a development, tender or corridor study? Reply to this email and a lead engineer will respond within 24 hours.</p>`);
    await send(NOTIFY_TO, `Capability statement requested — ${record.email}`,
      `<p>${record.email} requested the capability statement.</p>`);
  }

  if (table === "newsletter_subscribers") {
    await send(NOTIFY_TO, `New subscriber — ${record.email}`,
      `<p>${record.email} subscribed to: ${(record.topics || []).join(", ") || "all topics"}.</p>`);
  }

  return new Response("ok");
});
