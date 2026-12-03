/* Booking panel for the doctor profile page.
   Kept out of doctor-detail.js so the profile module stays a renderer and the
   booking flow - which has state, network calls and failure paths - is
   testable and movable on its own. */

import { getJson, postJson, escapeHtml, formatFee, formatTime } from "../api.js";
import { icon } from "../icons.js";
import { toast } from "./toast.js";
import { locale, localizeNumber, t } from "../i18n.js";

const HORIZON_DAYS = 60;

/** `2026-11-03`, in the browser's own timezone rather than UTC. */
function isoDate(date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function dateBounds() {
  const today = new Date();
  const last = new Date(today);
  last.setDate(last.getDate() + HORIZON_DAYS);
  return { min: isoDate(today), max: isoDate(last) };
}

function slotButton(slot) {
  const label = localizeNumber(formatTime(slot.time));
  if (slot.is_available) {
    return `<button class="slot" type="button" data-time="${slot.time}">${label}</button>`;
  }
  const why = slot.is_booked
    ? t("booking.alreadyBooked", "Already booked")
    : t("booking.timePassed", "This time has passed");
  return `<button class="slot" type="button" disabled title="${why}" aria-label="${label} — ${why}">${label}</button>`;
}

function slotsMarkup(payload) {
  if (!payload.bookable || !payload.slots.length) {
    /* payload.message comes from the API in English. Our own fallback is
       translated; translating the server's sentences is a later step. */
    return `<p class="slot-empty">${escapeHtml(
      payload.message || t("booking.noHours", "No consulting hours on this day.")
    )}</p>`;
  }
  const open = payload.slots.filter((slot) => slot.is_available).length;
  return `
    <div class="slot-grid">${payload.slots.map(slotButton).join("")}</div>
    <p class="slot-count">${escapeHtml(
      t("booking.slotsOpen", "{open} of {total} slots open", {
        open,
        total: payload.slots.length,
      })
    )}</p>`;
}

function panelMarkup(doctor) {
  const { min, max } = dateBounds();
  return `
    <div class="booking-fee">
      <span class="text-soft" style="font-size: var(--text-sm)">${escapeHtml(
        t("booking.fee", "Consultation fee")
      )}</span>
      <b>${localizeNumber(formatFee(doctor.fee))}</b>
    </div>

    <form id="bookingForm" novalidate>
      <div class="field">
        <label for="bookingDate">${escapeHtml(t("booking.chooseDate", "Choose a date"))}</label>
        <input class="input" type="date" id="bookingDate" min="${min}" max="${max}" required />
      </div>

      <div class="field">
        <span class="field-label">${escapeHtml(
          t("booking.availableTimes", "Available times")
        )}</span>
        <div id="slotArea" class="slot-area">
          <p class="slot-empty">${escapeHtml(
            t("booking.pickDate", "Pick a date to see open slots.")
          )}</p>
        </div>
      </div>

      <div class="field">
        <label for="bookingReason">${escapeHtml(
          t("booking.reason", "Reason for the visit")
        )}</label>
        <textarea class="input" id="bookingReason" rows="3" maxlength="500"
                  placeholder="${escapeHtml(
                    t("booking.reasonPlaceholder", "Describe your symptoms briefly")
                  )}" required></textarea>
        <p class="field-hint">${escapeHtml(
          t("booking.reasonHint", "The doctor sees this before your appointment.")
        )}</p>
      </div>

      <p class="field-error" id="bookingError" hidden></p>

      <button class="btn btn-primary btn-block btn-lg" type="submit" id="bookingSubmit" disabled>
        ${icon("calendar")} ${escapeHtml(t("booking.confirm", "Confirm booking"))}
      </button>
    </form>

    <p class="notice" style="margin-top: var(--space-4)">
      ${icon("info")}
      <span>${escapeHtml(
        t(
          "booking.notice",
          "Your slot is held as soon as you book. You can pay straight away or " +
            "later from your appointments \u2014 the booking is confirmed once payment clears."
        )
      )}</span>
    </p>`;
}

/* The same call appointments.js makes. Leaving the site is the point:
   SSLCommerz hosts the card form, so no card details ever reach CareSphere. */
async function openPayment(appointmentId, button) {
  button.disabled = true;
  const original = button.textContent;
  button.textContent = t("booking.opening", "Opening\u2026");

  try {
    const session = await postJson(
      `/payments/appointments/${encodeURIComponent(appointmentId)}/session`,
      {}
    );
    window.location.href = session.gateway_url;
  } catch (error) {
    toast(error.message, "error");
    button.disabled = false;
    button.textContent = original;
  }
}

function confirmationMarkup(appointment) {
  const when = new Date(appointment.scheduled_for);
  const day = when.toLocaleDateString(locale(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return `
    <div class="booking-done">
      <span class="booking-done-mark">${icon("check")}</span>
      <h3>${escapeHtml(t("booking.slotHeld", "Slot held"))}</h3>
      <p><b>${escapeHtml(day)}</b> \u00b7 <b>${localizeNumber(formatTime(appointment.time))}</b></p>
      <p class="text-soft" style="font-size: var(--text-sm)">
        ${escapeHtml(
          t("booking.withDoctor", "with {name}", {
            name: appointment.doctor?.name || t("booking.yourDoctor", "your doctor"),
          })
        )}
      </p>

      ${
        appointment.can_pay
          ? `<button class="btn btn-primary btn-block btn-lg" type="button" id="payNow"
                     style="margin-top: var(--space-4)"
                     data-appointment="${appointment.id}">${escapeHtml(
                       t("booking.payNow", "Pay {fee} now", {
                         fee: localizeNumber(formatFee(appointment.fee)),
                       })
                     )}</button>
             <a class="btn btn-ghost btn-block btn-sm" href="appointments.html"
                style="margin-top: var(--space-2)">${escapeHtml(
                  t("booking.payLater", "Pay later from my appointments")
                )}</a>`
          : `<a class="btn btn-primary btn-block" href="appointments.html"
                style="margin-top: var(--space-4)">${escapeHtml(
                  t("booking.viewAppointments", "View my appointments")
                )}</a>`
      }

      <button class="btn btn-ghost btn-block btn-sm" type="button" id="bookAnother"
              style="margin-top: var(--space-2)">${escapeHtml(
                t("booking.bookAnother", "Book another time")
              )}</button>
    </div>`;
}

export function mountBooking(root, doctor, { onSignedOut }) {
  let selectedTime = null;

  root.innerHTML = panelMarkup(doctor);

  const form = root.querySelector("#bookingForm");
  const dateInput = root.querySelector("#bookingDate");
  const slotArea = root.querySelector("#slotArea");
  const reason = root.querySelector("#bookingReason");
  const submit = root.querySelector("#bookingSubmit");
  const errorLine = root.querySelector("#bookingError");

  function showError(message) {
    errorLine.textContent = message;
    errorLine.hidden = !message;
  }

  function refreshSubmit() {
    submit.disabled = !(selectedTime && reason.value.trim());
  }

  async function loadSlots(value) {
    selectedTime = null;
    refreshSubmit();
    slotArea.innerHTML = `<p class="slot-empty">${escapeHtml(
      t("booking.checking", "Checking availability\u2026")
    )}</p>`;

    try {
      const payload = await getJson(
        `/doctors/${encodeURIComponent(doctor.id)}/slots?date=${encodeURIComponent(value)}`
      );
      slotArea.innerHTML = slotsMarkup(payload);
    } catch (error) {
      slotArea.innerHTML = `<p class="slot-empty">${escapeHtml(error.message)}</p>`;
    }
  }

  dateInput.addEventListener("change", () => {
    showError("");
    if (dateInput.value) loadSlots(dateInput.value);
  });

  // One delegated listener: the slot buttons are replaced on every date change.
  slotArea.addEventListener("click", (event) => {
    const button = event.target.closest(".slot");
    if (!button || button.disabled) return;
    slotArea.querySelectorAll(".slot").forEach((node) => node.classList.remove("is-selected"));
    button.classList.add("is-selected");
    selectedTime = button.dataset.time;
    showError("");
    refreshSubmit();
  });

  reason.addEventListener("input", refreshSubmit);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!selectedTime) return showError(t("booking.chooseTimeFirst", "Choose a time first."));

    submit.disabled = true;
    submit.textContent = t("booking.booking", "Booking\u2026");
    showError("");

    try {
      const appointment = await postJson("/appointments", {
        doctor_id: doctor.id,
        date: dateInput.value,
        time: selectedTime,
        reason: reason.value.trim(),
      });
      root.innerHTML = confirmationMarkup(appointment);
      root
        .querySelector("#bookAnother")
        ?.addEventListener("click", () => mountBooking(root, doctor, { onSignedOut }));

      const payNow = root.querySelector("#payNow");
      payNow?.addEventListener("click", () => openPayment(payNow.dataset.appointment, payNow));
      toast(t("booking.booked", "Appointment booked."), "success");
      return;
    } catch (error) {
      if (error.status === 401) return onSignedOut();
      // 409 means someone took the slot between the grid loading and the
      // submit, so the grid on screen is stale and has to be refetched.
      if (error.status === 409 && dateInput.value) loadSlots(dateInput.value);
      showError(error.message);
    }

    submit.innerHTML = `${icon("calendar")} ${escapeHtml(t("booking.confirm", "Confirm booking"))}`;
    refreshSubmit();
  });
}

export function mountSignInPrompt(root, doctor) {
  const next = encodeURIComponent(`doctor.html?id=${doctor.id}`);
  root.innerHTML = `
    <div class="booking-fee">
      <span class="text-soft" style="font-size: var(--text-sm)">${escapeHtml(
        t("booking.fee", "Consultation fee")
      )}</span>
      <b>${localizeNumber(formatFee(doctor.fee))}</b>
    </div>
    <p class="text-soft" style="margin: 0 0 var(--space-4); font-size: var(--text-sm)">
      ${escapeHtml(
        t("booking.signInToSee", "Sign in to see open slots and book with {name}.", {
          name: doctor.name,
        })
      )}
    </p>
    <a class="btn btn-primary btn-block btn-lg" href="login.html?next=${next}">${escapeHtml(
      t("booking.signInToBook", "Sign in to book")
    )}</a>
    <a class="btn btn-ghost btn-block btn-sm" href="register.html"
       style="margin-top: var(--space-2)">${escapeHtml(
         t("nav.createAccount", "Create an account")
       )}</a>`;
}
