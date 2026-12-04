/* ==========================================================
   CB Tech Review Page - script.js
   1 Settings | 2 Build the stars | 3 Repair follow-up
   4 Pre-select service from link | 5 Submit the review
   (reviews are emailed to you through Web3Forms)
   ========================================================== */


/* ---------- 1. Settings ---------- */
// Your Web3Forms access key. It emails every review to your inbox.
// Get it free at web3forms.com. It is designed to sit in public page
// code, so it is safe on GitHub.
const ACCESS_KEY = "1a0803b1-73cc-42f9-840c-f07b280996e2";

// OPTIONAL: Google Apps Script web app URL. Only needed if you also want
// reviews saved in a Google Sheet and shown on reviews.html.
const ENDPOINT = "";

// Friendly service names used in the email
const SERVICE_NAMES = {
  "products": "Products",
  "cctv-starlink": "CCTV or Starlink",
  "systems": "Systems",
  "repair": "Repair",
  "onsite": "On-site visit"
};

const form = document.getElementById("f");
const errorBox = document.getElementById("err");
const sendButton = document.getElementById("go");
const themeToggle = document.getElementById("theme-toggle");

function updateThemeToggle() {
  const isDark = document.documentElement.dataset.theme === "dark";
  themeToggle.textContent = isDark ? "Dark mode: On" : "Dark mode: Off";
  themeToggle.setAttribute("aria-pressed", String(isDark));
}

updateThemeToggle();

themeToggle.addEventListener("click", () => {
  document.documentElement.dataset.theme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  updateThemeToggle();

  try {
    localStorage.setItem("cb-tech-review-theme", document.documentElement.dataset.theme);
  } catch (error) {
    console.warn("Could not save the theme preference; it will reset on reload.", error);
  }
});


/* ---------- 2. Build the star ratings ---------- */
// Every .stars container gets five radio buttons with star labels.
// The container's data-name (overall, speed, staff, value) names the group.
document.querySelectorAll(".stars").forEach(group => {
  const name = group.dataset.name;

  // Count down from 5 to 1: the CSS reverses the row so stars display 1 to 5
  for (let i = 5; i >= 1; i--) {
    const label = i + " star" + (i > 1 ? "s" : "");

    group.insertAdjacentHTML("beforeend",
      `<input type="radio" name="${name}" id="${name}${i}" value="${i}">` +
      `<label for="${name}${i}" title="${label}" aria-label="${label}">&#9733;</label>`
    );
  }
});


/* ---------- 3. Show the repair follow-up when needed ---------- */
// "Was your problem fixed?" only applies to repairs and on-site visits.
form.addEventListener("change", () => {
  const service = form.service.value;
  const needsFollowUp = service === "repair" || service === "onsite";

  document.getElementById("fix").classList.toggle("on", needsFollowUp);
});


/* ---------- 4. Pre-select the service from the link ---------- */
// Example link: review.html?service=repair ticks the Repair tile.
const linkParams = new URLSearchParams(location.search);
const serviceFromLink = linkParams.get("service");

if (serviceFromLink) {
  const tile = form.querySelector(
    `[name=service][value="${CSS.escape(serviceFromLink)}"]`
  );

  if (tile) {
    tile.checked = true;
    form.dispatchEvent(new Event("change"));  // also shows the follow-up
  }
}


/* ---------- 5. Submit the review ---------- */
form.addEventListener("submit", async event => {
  event.preventDefault();               // stop the normal page reload
  errorBox.textContent = "";

  // Spam trap: real people never see this field, so a filled one is a bot.
  if (form.website.value) return;

  // Required fields
  if (!form.service.value) {
    errorBox.textContent = "Choose what we helped you with.";
    return;
  }
  if (!form.overall.value) {
    errorBox.textContent = "Give an overall star rating.";
    return;
  }

  // Collect everything into one object
  const review = Object.fromEntries(new FormData(form));
  delete review.website;                               // spam trap is not data
  review.publish = form.publish.checked;               // true or false
  review.submittedAt = new Date().toISOString();
  review.ref = linkParams.get("ref") || "";            // e.g. invoice number

  sendButton.disabled = true;
  sendButton.textContent = "Sending...";

  try {
    if (ACCESS_KEY) {
      await sendEmail(review);          // must succeed, or the error shows
    }

    if (ENDPOINT) {
      logToSheet(review);               // optional extra copy, never blocks
    }

    if (!ACCESS_KEY && !ENDPOINT) {
      console.log("Review (no ACCESS_KEY set):", review);   // test mode
    }

    // Success: hide the form, show the thank-you message
    form.style.display = "none";
    const thanks = document.getElementById("ok");
    thanks.classList.add("on");
    thanks.style.display = "block";
    thanks.focus();

  } catch (_) {
    errorBox.textContent =
      "Could not send your review. Check your connection and try again.";
    sendButton.disabled = false;
    sendButton.textContent = "Send review";
  }
});


/* ---------- Helpers ---------- */
// Send the review to your inbox through Web3Forms.
// Throws an error if Web3Forms does not accept it.
async function sendEmail(review) {
  const stars = Number(review.overall);

  // Only the fields the client filled in appear in the email
  const fields = {
    "Service": SERVICE_NAMES[review.service] || review.service,
    "Overall rating": stars + " / 5",
    "Speed": review.speed,
    "Staff and communication": review.staff,
    "Value for money": review.value,
    "Problem fixed": review.fixed,
    "Technician": review.technician,
    "Comment": review.comment,
    "Name": review.name,
    "Contact": review.phone,
    "May be published": review.publish ? "Yes" : "No",
    "Reference": review.ref,
    "Submitted": review.submittedAt
  };

  const payload = {
    access_key: ACCESS_KEY,
    subject: (stars <= 2 ? "[LOW SCORE] " : "") +
             "New CB Tech review: " + stars + " stars (" + fields["Service"] + ")",
    from_name: "CB Tech Review Page"
  };

  for (const [label, value] of Object.entries(fields)) {
    if (value) payload[label] = value;
  }

  // If the contact looks like an email, you can reply straight to the client
  if (/^\S+@\S+\.\S+$/.test(review.phone || "")) {
    payload.email = review.phone;
  }

  const response = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();

  if (!result.success) throw new Error(result.message || "Web3Forms rejected it");
}

// Optional: save a copy in the Google Sheet (Apps Script needs "no-cors").
function logToSheet(review) {
  fetch(ENDPOINT, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(review)
  }).catch(() => {});                   // a Sheet failure must not stop the review
}
