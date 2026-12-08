/* Helpers shared by the clinic-beds page, My Bookings and the checkout. */

import { escapeHtml } from "../api.js";
import { icon } from "../icons.js";
import { localizeNumber } from "../i18n.js";

/** ৳1,500 - or ৳1,527.50 when there are paisa. */
export function taka(amount) {
  const value = Number(amount || 0);
  const text = value.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return localizeNumber(`৳${text}`);
}

export function shortDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

export function mmss(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export const STATUS = {
  pending_payment: { text: "Payment due", badge: "badge-warn" },
  confirmed: { text: "Confirmed", badge: "badge-ok" },
  cancelled: { text: "Cancelled", badge: "badge-neutral" },
  expired: { text: "Hold expired", badge: "badge-neutral" },
};

export const PAYMENT = {
  unpaid: { text: "Unpaid", badge: "badge-warn" },
  paid: { text: "Paid", badge: "badge-ok" },
  refunded: { text: "Refunded", badge: "badge-info" },
};

export const METHOD_LABEL = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
  bank: "Bank transfer",
};

/** Itemised cost, from either a quote's `cost` or a booking. */
export function costLines(cost) {
  const percent = cost.service_charge_percent ?? 5;
  return `
    <div class="cost-box" aria-live="polite">
      <div class="cost-line"><span>${taka(cost.price_per_night)} × ${plural(cost.beds, "bed", "beds")} × ${plural(cost.nights, "night", "nights")}</span><span>${taka(cost.bed_charge)}</span></div>
      <div class="cost-line"><span>Service charge (${percent}%)</span><span>${taka(cost.service_charge)}</span></div>
      <div class="cost-line"><span>Admission fee (one-off)</span><span>${taka(cost.admission_fee)}</span></div>
      <div class="cost-line is-total"><span>Total</span><span>${taka(cost.total)}</span></div>
    </div>`;
}

export function openModal(node) {
  node.hidden = false;
  document.body.style.overflow = "hidden";
  node.querySelector("input, select, button.btn-primary")?.focus();
}

export function closeModal(node) {
  node.hidden = true;
  document.body.style.overflow = "";
}

/** A backdrop + dialog the caller fills in. Closes on Escape and backdrop click. */
export function makeModal(id, { small = false, label = "Dialog" } = {}) {
  document.getElementById(id)?.remove();
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.id = id;
  backdrop.hidden = true;
  backdrop.innerHTML = `<div class="modal${small ? " modal-sm" : ""}" role="dialog" aria-modal="true" aria-label="${escapeHtml(label)}"></div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener("mousedown", (event) => {
    if (event.target === backdrop) backdrop.dispatchEvent(new Event("dismiss"));
  });
  backdrop.addEventListener("keydown", (event) => {
    if (event.key === "Escape") backdrop.dispatchEvent(new Event("dismiss"));
  });
  return { backdrop, dialog: backdrop.firstElementChild };
}

export function closeButton(label = "Close") {
  return `<button class="icon-btn" type="button" data-close aria-label="${escapeHtml(label)}">&times;</button>`;
}

/** Printable receipt for a confirmed (or refunded) booking. */
export function showReceipt(booking) {
  const { backdrop, dialog } = makeModal("receiptModal", { small: true, label: "Receipt" });
  const payment = (booking.payments || []).find((p) => p.status === "paid");
  const refunded = booking.payment_status === "refunded";
  dialog.innerHTML = `
    <div class="modal-head">
      <h2>${icon("receipt")} Booking receipt</h2>
      ${closeButton()}
    </div>
    <div class="modal-body receipt">
      <h3>${escapeHtml(booking.clinic.name)}</h3>
      <div class="text-soft">${escapeHtml(booking.clinic.address)} · ${escapeHtml(booking.clinic.phone)}</div>
      <hr />
      <dl class="receipt-grid">
        <dt>Reference</dt><dd>${escapeHtml(booking.reference)}</dd>
        <dt>Patient</dt><dd>${escapeHtml(booking.patient_name)} (${escapeHtml(booking.patient_age)})</dd>
        <dt>Room</dt><dd>${escapeHtml(booking.ward.name)}</dd>
        <dt>Check-in</dt><dd>${escapeHtml(shortDate(booking.check_in))}</dd>
        <dt>Check-out</dt><dd>${escapeHtml(shortDate(booking.check_out))}</dd>
        <dt>Contact</dt><dd>${escapeHtml(booking.contact_phone)}</dd>
      </dl>
      <hr />
      ${costLines({ ...booking, service_charge_percent: 5 })}
      <hr />
      <dl class="receipt-grid">
        <dt>Status</dt><dd>${refunded ? "Refunded" : booking.payment_status === "paid" ? "Paid" : "Unpaid"}</dd>
        <dt>Method</dt><dd>${escapeHtml(METHOD_LABEL[booking.payment_method] || "—")}${payment ? ` (${escapeHtml(payment.account)})` : ""}</dd>
        <dt>Transaction</dt><dd>${escapeHtml(booking.transaction_id || "—")}</dd>
      </dl>
      <p class="receipt-demo">DEMONSTRATION RECEIPT — no real payment was made.</p>
    </div>
    <div class="modal-foot no-print">
      <button class="btn btn-secondary" type="button" data-close>Close</button>
      <button class="btn btn-primary" type="button" id="printReceipt">Print / save as PDF</button>
    </div>`;
  const close = () => {
    document.body.classList.remove("printing-receipt");
    closeModal(backdrop);
  };
  backdrop.addEventListener("dismiss", close);
  dialog.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  dialog.querySelector("#printReceipt").addEventListener("click", () => {
    document.body.classList.add("printing-receipt");
    window.print();
    document.body.classList.remove("printing-receipt");
  });
  openModal(backdrop);
}
