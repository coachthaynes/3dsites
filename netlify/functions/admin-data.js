// Serves data for the password gated /admin dashboard: tryout registrations
// logged by registration-webhook.js, plus basic site/config status.
// Requires the x-admin-key header to match ADMIN_DASHBOARD_KEY. Returns
// nothing at all if that does not match, so the key is a real gate, not
// just a UI nicety.

const { getStore } = require("@netlify/blobs");

const ADMIN_DASHBOARD_KEY = process.env.ADMIN_DASHBOARD_KEY;

exports.handler = async (event) => {
  const providedKey = event.headers["x-admin-key"] || event.headers["X-Admin-Key"];

  if (!ADMIN_DASHBOARD_KEY || !providedKey || providedKey !== ADMIN_DASHBOARD_KEY) {
    return { statusCode: 401, body: JSON.stringify({ error: "Unauthorized" }) };
  }

  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  let registrations = [];
  try {
    const store = getStore("registrations");
    const { blobs } = await store.list();
    const entries = await Promise.all(
      blobs.map(async (b) => {
        try {
          return await store.get(b.key, { type: "json" });
        } catch (err) {
          return null;
        }
      })
    );
    registrations = entries
      .filter(Boolean)
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
  } catch (err) {
    console.error("Failed to read registrations store", err);
  }

  const status = {
    resendConfigured: Boolean(process.env.RESEND_API_KEY),
    resendAudienceConfigured: Boolean(process.env.RESEND_AUDIENCE_ID),
  };

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ registrations, status }),
  };
};
