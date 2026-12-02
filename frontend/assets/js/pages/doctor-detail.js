import { getJson, escapeHtml, formatTime } from "../api.js";
import { icon, stars } from "../icons.js";
import { mountBooking, mountSignInPrompt } from "../ui/booking.js";
import { loadCurrentUser, renderChrome } from "../ui/nav.js";
import { localizeNumber, specialtyName, t } from "../i18n.js";

/* Mapped rather than produced by toLocaleDateString: the browser would use
   the operating system's locale, so someone on an English Windows install
   would get English weekdays inside an otherwise Bangla page. */
const DAYS = [
  ["Monday", "day.monday"],
  ["Tuesday", "day.tuesday"],
  ["Wednesday", "day.wednesday"],
  ["Thursday", "day.thursday"],
  ["Friday", "day.friday"],
  ["Saturday", "day.saturday"],
  ["Sunday", "day.sunday"],
];

function scheduleRows(availability) {
  const byDay = new Map();
  availability.forEach((slot) => {
    if (!byDay.has(slot.day_of_week)) byDay.set(slot.day_of_week, []);
    byDay.get(slot.day_of_week).push(slot);
  });

  return DAYS.map(([english, key], index) => {
    const name = escapeHtml(t(key, english));
    const windows = byDay.get(index) || [];
    if (!windows.length) {
      return `<div class="schedule-row is-off"><strong>${name}</strong><span>${escapeHtml(
        t("doctor.notConsulting", "Not consulting")
      )}</span></div>`;
    }
    const text = windows
      .map(
        (slot) =>
          `${localizeNumber(formatTime(slot.start_time))} \u2013 ${localizeNumber(
            formatTime(slot.end_time)
          )}`
      )
      .join(", ");
    return `<div class="schedule-row"><strong>${name}</strong><span>${escapeHtml(text)}</span></div>`;
  }).join("");
}

function render(doctor) {
  const root = document.getElementById("doctorDetail");
  const specialty = doctor.specialty
    ? specialtyName(doctor.specialty)
    : t("doctors.specialistFallback", "Specialist");
  document.title = `${doctor.name} — CareSphere`;

  root.innerHTML = `
    <div>
      <article class="card">
        <div class="detail-header">
          <span class="avatar avatar-lg">${escapeHtml(doctor.initials)}</span>
          <div style="flex:1;min-width:14rem">
            <h1>${escapeHtml(doctor.name)}</h1>
            <div class="cluster" style="gap:var(--space-2)">
              <span class="badge badge-accent">${escapeHtml(specialty)}</span>
              <span class="rating-inline">${stars(doctor.rating)}
                <b>${localizeNumber(doctor.rating.toFixed(1))}</b>
                <span>${escapeHtml(
                  t("doctor.reviews", "({n} reviews)", { n: doctor.review_count })
                )}</span>
              </span>
            </div>
            ${
              doctor.qualification
                ? `<p class="text-soft" style="margin:var(--space-3) 0 0;font-size:var(--text-sm)">${escapeHtml(
                    doctor.qualification
                  )}</p>`
                : ""
            }
          </div>
        </div>

        <dl class="fact-grid">
          <div class="fact"><dt>${escapeHtml(
            t("doctor.hospital", "Hospital")
          )}</dt><dd>${escapeHtml(doctor.hospital)}</dd></div>
          <div class="fact"><dt>${escapeHtml(
            t("doctor.location", "Location")
          )}</dt><dd>${escapeHtml(doctor.location)}</dd></div>
          <div class="fact"><dt>${escapeHtml(t("doctor.experience", "Experience"))}</dt><dd>${
            doctor.experience_years > 0
              ? escapeHtml(t("doctor.years", "{n} years", { n: doctor.experience_years }))
              : escapeHtml(t("doctor.notListed", "Not listed"))
          }</dd></div>
          <div class="fact"><dt>${escapeHtml(
            t("doctor.contact", "Contact")
          )}</dt><dd>${localizeNumber(escapeHtml(doctor.phone))}</dd></div>
        </dl>
      </article>

      ${
        doctor.bio
          ? `<article class="card" style="margin-top:var(--space-5)">
               <h2 style="font-size:var(--text-lg)">${escapeHtml(t("doctor.about", "About"))}</h2>
               <p class="text-soft" style="margin:0">${escapeHtml(doctor.bio)}</p>
             </article>`
          : ""
      }

      <article class="card" style="margin-top:var(--space-5)">
        <h2 style="font-size:var(--text-lg)">${escapeHtml(
          t("doctor.weeklyHours", "Weekly consulting hours")
        )}</h2>
        <div class="schedule">${scheduleRows(doctor.availability || [])}</div>
      </article>
    </div>

    <aside class="card booking-card" id="bookingPanel"></aside>`;
}

function renderMissing(message) {
  document.getElementById("doctorDetail").innerHTML = `
    <div class="empty-state" style="grid-column:1/-1">
      ${icon("search")}
      <h3>${escapeHtml(t("doctor.unavailableTitle", "Doctor profile unavailable"))}</h3>
      <p>${escapeHtml(message)}</p>
      <a class="btn btn-secondary btn-sm" href="doctors.html" style="margin-top:var(--space-3)">
        ${escapeHtml(t("doctor.backToDirectory", "Back to directory"))}
      </a>
    </div>`;
}

document.addEventListener("DOMContentLoaded", async () => {
  await renderChrome();

  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) {
    window.location.replace("doctors.html");
    return;
  }

  try {
    const doctor = await getJson(`/doctors/${encodeURIComponent(id)}`);
    render(doctor);

    const panel = document.getElementById("bookingPanel");
    const user = await loadCurrentUser();
    if (user) {
      mountBooking(panel, doctor, {
        onSignedOut: () => mountSignInPrompt(panel, doctor),
      });
    } else {
      mountSignInPrompt(panel, doctor);
    }
  } catch (error) {
    renderMissing(
      error.status === 404
        ? t(
            "doctor.notFound",
            "This profile may still be awaiting approval, or it no longer exists."
          )
        : error.message
    );
  }
});
