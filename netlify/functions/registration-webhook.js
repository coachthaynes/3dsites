// Catches the Netlify Forms outgoing webhook for the tryout signup form.
// Logs every registration to Netlify Blobs so the admin dashboard has a
// durable record, then hands the registrant to Resend for a confirmation
// email plus an Audience add, if Resend is configured.
//
// Safe to deploy before Resend is set up. If RESEND_API_KEY is missing,
// the registration is still logged, it just skips the email send.

const { getStore } = require("@netlify/blobs");

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_AUDIENCE_ID = process.env.RESEND_AUDIENCE_ID;
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Coach Tenise <tryouts@claycountybball.com>";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  let data;
  try {
    const body = JSON.parse(event.body);
    data = body.payload ? body.payload.data : body.data;
  } catch (err) {
    console.error("Could not parse form webhook payload", err);
    return { statusCode: 200, body: "ok (unparseable payload)" };
  }

  if (!data) {
    return { statusCode: 200, body: "ok (no data)" };
  }

  const playerName = data["Player Name"] || "";
  const birthdate = data["Player Birthdate"] || "";
  const gender = data["Player Gender"] || "";
  const grade = data["Player Grade or Age"] || "";
  const school = data["School Attended"] || "";
  const shirtSize = data["Shirt Size"] || "";
  const waiverAgreed = data["Waiver Agreed"] || "";
  const parentName = data["Parent Name"] || "";
  const parentFirstName = parentName.split(" ")[0] || "there";
  const email = data.Email || "";
  const phone = data.Phone || "";
  const message = data.Message || "";
  const submittedAt = new Date().toISOString();

  const record = {
    playerName,
    birthdate,
    gender,
    grade,
    school,
    shirtSize,
    waiverAgreed,
    parentName,
    email,
    phone,
    message,
    submittedAt,
    emailSent: false,
    emailError: null,
  };

  if (email && RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + RESEND_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: RESEND_FROM_EMAIL,
          to: email,
          reply_to: "coachthaynes@gmail.com",
          subject: "You're registered for CCBA tryouts",
          html:
            "<p>Hey " + parentFirstName + ",</p>" +
            "<p>" + (playerName || "your player") + " is registered for Clay County Basketball Academy tryouts on " +
            "Saturday, February 6, 2027. Location and exact start time are still being finalized " +
            "based on turnout, doors will open no earlier than 10am. We will send the confirmed " +
            "details as soon as they are locked.</p>" +
            "<p>Questions in the meantime, call or text (904) 290-0261 or email " +
            "coachthaynes@gmail.com.</p>" +
            "<p>Follow @claycountybball on Instagram or Facebook for updates.</p>"
        })
      });
      record.emailSent = res.ok;
      if (!res.ok) {
        record.emailError = "Resend responded with " + res.status;
      }
    } catch (err) {
      console.error("Resend email send failed", err);
      record.emailError = String(err);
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
  } else if (!RESEND_API_KEY) {
    record.emailError = "Resend not configured yet";
  }

  try {
    const store = getStore("registrations");
    const key = submittedAt + "-" + Math.random().toString(36).slice(2, 8);
    await store.setJSON(key, record);
  } catch (err) {
    console.error("Failed to log registration to Netlify Blobs", err);
  }

  return { statusCode: 200, body: "ok" };
};
