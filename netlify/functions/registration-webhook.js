// Catches the Netlify Forms outgoing webhook for the tryout signup form
// and hands the registrant to Resend: one confirmation email plus an
// Audience add so the rest of the drip can go out as Resend Broadcasts.
//
// Safe to deploy before Resend is set up. If RESEND_API_KEY is missing,
// this just acknowledges the webhook and does nothing else.

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_AUDIENCE_ID = process.env.RESEND_AUDIENCE_ID;
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Coach Tenise <tryouts@claycountybball.com>";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  if (!RESEND_API_KEY) {
    console.log("RESEND_API_KEY not set yet, skipping email send for this submission.");
    return { statusCode: 200, body: "ok (resend not configured)" };
  }

  let data;
  try {
    const body = JSON.parse(event.body);
    data = body.payload ? body.payload.data : body.data;
  } catch (err) {
    console.error("Could not parse form webhook payload", err);
    return { statusCode: 200, body: "ok (unparseable payload)" };
  }

  if (!data || !data.Email) {
    console.log("No email field on this submission, skipping.");
    return { statusCode: 200, body: "ok (no email)" };
  }

  const playerName = data["Player Name"] || "your player";
  const parentFirstName = (data["Parent Name"] || "").split(" ")[0] || "there";
  const email = data.Email;

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: email,
        subject: "You're registered for CCBA tryouts",
        html:
          "<p>Hey " + parentFirstName + ",</p>" +
          "<p>" + playerName + " is registered for Clay County Basketball Academy tryouts on " +
          "Saturday, February 6, 2027. Location and exact start time are still being finalized " +
          "based on turnout, doors will open no earlier than 10am. We will send the confirmed " +
          "details as soon as they are locked.</p>" +
          "<p>Questions in the meantime, call or text (904) 290-0261 or email " +
          "coachthaynes@gmail.com.</p>" +
          "<p>Follow @claycountybball on Instagram or Facebook for updates.</p>"
      })
    });
  } catch (err) {
    console.error("Resend email send failed", err);
  }

  if (RESEND_AUDIENCE_ID) {
    try {
      await fetch("https://api.resend.com/audiences/" + RESEND_AUDIENCE_ID + "/contacts", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + RESEND_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: email,
          first_name: parentFirstName,
          unsubscribed: false
        })
      });
    } catch (err) {
      console.error("Resend audience add failed", err);
    }
  }

  return { statusCode: 200, body: "ok" };
};
