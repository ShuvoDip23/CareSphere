/* Demo checkout: bKash / Nagad / Rocket / bank transfer.
 *
 * NOTHING HERE MOVES MONEY. The server runs a demonstration gateway that
 * mimics the shape of the real flows (pick a method, enter the account,
 * confirm with an OTP and PIN). The banner on every step says so.
 */

import { escapeHtml, postJson } from "../api.js";
import { icon } from "../icons.js";
import {
  closeButton,
  closeModal,
  makeModal,
  mmss,
  openModal,
  plural,
  shortDate,
  taka,
} from "./accommodation-common.js";

const INITIALS = { bkash: "b", nagad: "N", rocket: "R", bank: "৳" };

/**
 * @param {object} options
 * @param {object} options.booking  booking as returned by the API (pending_payment)
 * @param {object} options.meta     /accommodation/meta (methods, banks, rules)
 * @param {(booking: object|null) => void} options.onClose  booking is the paid booking, or null
 */
export function openCheckout({ booking, meta, onClose }) {
  const { backdrop, dialog } = makeModal("checkoutModal", {
    small: true,
    label: "Pay for your booking",
  });
  const ctx = { method: null, account: "", bank: "", paymentId: null, hint: "", paid: null };
  let secondsLeft = booking.hold_seconds_left;
  let timer = null;

  const finish = (result) => {
    clearInterval(timer);
    closeModal(backdrop);
    backdrop.remove();
    onClose?.(result);
  };
  backdrop.addEventListener("dismiss", () => finish(ctx.paid));

  const head = (title) => `
    <div class="modal-head"><h2>${icon("wallet")} ${escapeHtml(title)}</h2>${closeButton()}</div>`;

  const summary = () => `
    <div class="pay-summary">
      <div>
        <div class="text-soft" style="font-size:var(--text-xs)">${escapeHtml(booking.reference)} · ${escapeHtml(booking.clinic.name)}</div>
        <div class="text-soft" style="font-size:var(--text-xs)">${escapeHtml(shortDate(booking.check_in))} → ${escapeHtml(shortDate(booking.check_out))} · ${plural(booking.beds, "bed", "beds")}</div>
      </div>
      <b>${taka(booking.total)}</b>
    </div>
    <p class="text-soft" style="margin:0 0 var(--space-3);font-size:var(--text-xs)">
      Beds held for <span class="hold-timer" id="holdTimer">${mmss(secondsLeft)}</span>
    </p>`;

  const ribbon = (text) =>
    `<div class="demo-ribbon" role="note">${icon("info")}<span>${escapeHtml(text)}</span></div>`;

  const bind = () => {
    dialog
      .querySelectorAll("[data-close]")
      .forEach((b) => b.addEventListener("click", () => finish(ctx.paid)));
  };

  const spec = () => meta.methods.find((m) => m.id === ctx.method);

  function stepMethod(error = "") {
    dialog.innerHTML = `
      ${head("Choose how to pay")}
      <div class="modal-body">
        ${summary()}
        ${ribbon("Demo payment — no real money is charged and no real bKash, Nagad, Rocket or bank account is contacted.")}
        ${error ? `<div class="alert alert-error" role="alert" style="margin-bottom:var(--space-3)">${escapeHtml(error)}</div>` : ""}
        <div class="method-grid">
          ${meta.methods
            .map(
              (m) => `
            <button class="method-tile" type="button" data-method="${m.id}" style="--brand:${escapeHtml(m.color)}" aria-pressed="false">
              <span class="method-dot" aria-hidden="true">${escapeHtml(INITIALS[m.id] || "")}</span>
              <span>${escapeHtml(m.label)}<small>${m.kind === "bank" ? "Internet banking" : "Mobile wallet"}</small></span>
            </button>`
            )
            .join("")}
        </div>
      </div>`;
    bind();
    dialog.querySelectorAll("[data-method]").forEach((btn) =>
      btn.addEventListener("click", () => {
        ctx.method = btn.dataset.method;
        stepAccount();
      })
    );
  }

  function stepAccount(error = "") {
    const m = spec();
    dialog.innerHTML = `
      ${head(`Pay with ${m.label}`)}
      <form class="modal-body" id="accountForm" novalidate>
        ${summary()}
        ${ribbon("Demo: use any valid-looking number. An account ending in 00 simulates insufficient balance.")}
        <div class="alert alert-error" role="alert" id="accountError" ${error ? "" : "hidden"} style="margin-bottom:var(--space-3)">${escapeHtml(error)}</div>
        ${
          m.kind === "bank"
            ? `<div class="field"><label for="bankName">Your bank</label>
                <select class="input" id="bankName" required>
                  <option value="">Select bank…</option>
                  ${meta.banks.map((b) => `<option ${b === ctx.bank ? "selected" : ""}>${escapeHtml(b)}</option>`).join("")}
                </select></div>`
            : ""
        }
        <div class="field">
          <label for="accountNo">${escapeHtml(m.account_label)}</label>
          <input class="input" id="accountNo" inputmode="numeric" autocomplete="off"
                 placeholder="${escapeHtml(m.placeholder)}" value="${escapeHtml(ctx.account)}" required />
        </div>
        <div style="display:flex;gap:var(--space-3);justify-content:space-between;margin-top:var(--space-4)">
          <button class="btn btn-ghost" type="button" id="backToMethods">Back</button>
          <button class="btn btn-primary" type="submit" id="sendCode">Send verification code</button>
        </div>
      </form>`;
    bind();
    dialog.querySelector("#backToMethods").addEventListener("click", () => stepMethod());
    dialog.querySelector("#accountForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      ctx.account = dialog.querySelector("#accountNo").value.trim();
      ctx.bank = dialog.querySelector("#bankName")?.value || "";
      const button = dialog.querySelector("#sendCode");
      button.disabled = true;
      try {
        const data = await postJson(`/accommodation/bookings/${booking.id}/pay/start`, {
          method: ctx.method,
          account: ctx.account,
          bank_name: ctx.bank,
        });
        ctx.paymentId = data.payment.id;
        ctx.hint = data.demo_hint;
        stepVerify();
      } catch (err) {
        button.disabled = false;
        const box = dialog.querySelector("#accountError");
        box.textContent = err.message;
        box.hidden = false;
      }
    });
    dialog.querySelector("#accountNo").focus();
  }

  function stepVerify(error = "") {
    const m = spec();
    const wallet = m.kind === "wallet";
    dialog.innerHTML = `
      ${head("Confirm payment")}
      <form class="modal-body" id="verifyForm" novalidate>
        ${summary()}
        ${ribbon(ctx.hint)}
        <div class="alert alert-error" role="alert" id="verifyError" ${error ? "" : "hidden"} style="margin-bottom:var(--space-3)">${escapeHtml(error)}</div>
        <p class="text-soft" style="margin:0 0 var(--space-3);font-size:var(--text-sm)">
          Enter the 6-digit code “sent” to ${escapeHtml(ctx.account.slice(0, 3))}•••••${escapeHtml(ctx.account.slice(-3))}.
        </p>
        <div class="field"><label for="otp">Verification code (OTP)</label>
          <input class="input otp-input" id="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required /></div>
        ${
          wallet
            ? `<div class="field"><label for="pin">${escapeHtml(m.label)} PIN (${m.pin_digits} digits)</label>
                <input class="input" id="pin" type="password" inputmode="numeric" maxlength="${m.pin_digits}" autocomplete="off" required /></div>`
            : ""
        }
        <div style="display:flex;gap:var(--space-3);justify-content:space-between;margin-top:var(--space-4)">
          <button class="btn btn-ghost" type="button" id="backToAccount">Back</button>
          <button class="btn btn-primary" type="submit" id="payNow">Pay ${taka(booking.total)}</button>
        </div>
      </form>`;
    bind();
    dialog.querySelector("#backToAccount").addEventListener("click", () => stepAccount());
    dialog.querySelector("#verifyForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = dialog.querySelector("#payNow");
      button.disabled = true;
      button.textContent = "Processing…";
      try {
        const data = await postJson(`/accommodation/bookings/${booking.id}/pay/confirm`, {
          payment_id: ctx.paymentId,
          account: ctx.account,
          otp: dialog.querySelector("#otp").value.trim(),
          pin: dialog.querySelector("#pin")?.value || "",
        });
        ctx.paid = data.booking;
        stepDone(data.booking, data.payment);
      } catch (err) {
        if (err.status === 402) {
          // The gateway declined: this attempt is finished, the booking is not.
          stepFailed(err.message);
          return;
        }
        if (err.status === 429 || err.status === 409) {
          stepMethod(err.message);
          return;
        }
        button.disabled = false;
        button.textContent = `Pay ${taka(booking.total)}`;
        const box = dialog.querySelector("#verifyError");
        box.textContent = err.message;
        box.hidden = false;
      }
    });
    dialog.querySelector("#otp").focus();
  }

  function stepFailed(reason) {
    dialog.innerHTML = `
      ${head("Payment failed")}
      <div class="modal-body">
        <div class="pay-result is-fail">
          <div class="pay-badge">${icon("alert")}</div>
          <h3 style="margin:0 0 var(--space-2)">${escapeHtml(reason)}</h3>
          <p class="text-soft" style="margin:0">Nothing was charged. Your beds are still held — try another account or method.</p>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:var(--space-3);margin-top:var(--space-4)">
          <button class="btn btn-ghost" type="button" data-close>Pay later</button>
          <button class="btn btn-primary" type="button" id="tryAgain">Try again</button>
        </div>
      </div>`;
    bind();
    dialog.querySelector("#tryAgain").addEventListener("click", () => stepMethod());
  }

  function stepDone(paid, payment) {
    clearInterval(timer);
    dialog.innerHTML = `
      ${head("Booking confirmed")}
      <div class="modal-body">
        <div class="pay-result">
          <div class="pay-badge">${icon("check")}</div>
          <h3 style="margin:0 0 var(--space-1)">${taka(paid.total)} paid</h3>
          <p class="text-soft" style="margin:0">${escapeHtml(paid.ward.name)} at ${escapeHtml(paid.clinic.name)} is reserved for ${escapeHtml(paid.patient_name)}.</p>
          <dl>
            <dt>Reference</dt><dd>${escapeHtml(paid.reference)}</dd>
            <dt>Transaction</dt><dd>${escapeHtml(payment.trx_id)}</dd>
            <dt>Paid with</dt><dd>${escapeHtml(spec().label)} ${escapeHtml(payment.account)}</dd>
            <dt>Stay</dt><dd>${escapeHtml(shortDate(paid.check_in))} → ${escapeHtml(shortDate(paid.check_out))}</dd>
          </dl>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:var(--space-3);margin-top:var(--space-4)">
          <button class="btn btn-ghost" type="button" data-close>Done</button>
          <a class="btn btn-primary" href="my-bookings.html">View my bookings</a>
        </div>
      </div>`;
    bind();
  }

  stepMethod();
  openModal(backdrop);

  timer = setInterval(() => {
    secondsLeft -= 1;
    const node = dialog.querySelector("#holdTimer");
    if (node) {
      node.textContent = mmss(secondsLeft);
      node.classList.toggle("is-low", secondsLeft < 120);
    }
    if (secondsLeft <= 0 && !ctx.paid) {
      clearInterval(timer);
      dialog.innerHTML = `
        ${head("Hold expired")}
        <div class="modal-body">
          <div class="pay-result is-fail"><div class="pay-badge">${icon("clock")}</div>
          <h3 style="margin:0 0 var(--space-2)">Your bed hold ran out</h3>
          <p class="text-soft" style="margin:0">Beds are only held for ${meta.rules.hold_minutes} minutes. Please search and book again.</p></div>
          <div style="display:flex;justify-content:flex-end;margin-top:var(--space-4)"><button class="btn btn-primary" type="button" data-close>OK</button></div>
        </div>`;
      bind();
    }
  }, 1000);
}
