import { escapeHtml, getJson, postJson } from "../api.js";
import { renderChrome } from "../ui/nav.js";
import { toast } from "../ui/toast.js";
import {
  METHOD_LABEL,
  PAYMENT,
  STATUS,
  mmss,
  plural,
  shortDate,
  showReceipt,
  taka,
} from "../ui/accommodation-common.js";
import { openCheckout } from "../ui/payment-modal.js";

const root = document.getElementById("bookingsRoot");
let meta = null;
let bookings = [];
let ticker = null;

function card(b) {
  const status = STATUS[b.status] || { text: b.status, badge: "badge-neutral" };
  const pay = PAYMENT[b.payment_status] || { text: b.payment_status, badge: "badge-neutral" };
  const inactive = b.status === "cancelled" || b.status === "expired";
  const actions = [];
  if (b.status === "pending_payment") {
    actions.push(
      `<button class="btn btn-primary btn-sm" type="button" data-pay="${b.id}">Pay now</button>`
    );
  }
  if (b.payment_status === "paid" || b.payment_status === "refunded") {
    actions.push(
      `<button class="btn btn-secondary btn-sm" type="button" data-receipt="${b.id}">Receipt</button>`
    );
  }
  if (b.can_cancel) {
    actions.push(
      `<button class="btn btn-ghost btn-sm" type="button" data-cancel="${b.id}">Cancel</button>`
    );
  }
  return `
    <article class="booking-card${inactive ? " is-inactive" : ""}">
      <div>
        <div class="booking-ref">${escapeHtml(b.reference)}</div>
        <h3>${escapeHtml(b.ward.name)} · ${escapeHtml(b.clinic.name)}</h3>
        <div class="text-soft" style="font-size:var(--text-sm)">
          ${escapeHtml(shortDate(b.check_in))} → ${escapeHtml(shortDate(b.check_out))}
          · ${plural(b.nights, "night", "nights")} · ${plural(b.beds, "bed", "beds")}<br />
          Patient: ${escapeHtml(b.patient_name)} (${escapeHtml(b.patient_age)}) · ${escapeHtml(b.clinic.area)}
          ${b.payment_method ? `<br />Paid with ${escapeHtml(METHOD_LABEL[b.payment_method] || b.payment_method)} · ${escapeHtml(b.transaction_id)}` : ""}
          ${b.status === "pending_payment" ? `<br />Bed held for <span class="hold-timer" data-hold="${b.hold_seconds_left}">${mmss(b.hold_seconds_left)}</span>` : ""}
        </div>
      </div>
      <div class="booking-side">
        <b>${taka(b.total)}</b>
        <div><span class="badge ${status.badge}">${escapeHtml(status.text)}</span>
             <span class="badge ${pay.badge}">${escapeHtml(pay.text)}</span></div>
        <div class="row-actions">${actions.join("")}</div>
      </div>
    </article>`;
}

function render() {
  root.innerHTML = bookings.length
    ? bookings.map(card).join("")
    : `<div class="empty-state"><h3>No bookings yet</h3><p>Find a clinic with a free bed and reserve it in a minute.</p>
       <a class="btn btn-primary" href="accommodation.html">Find a clinic bed</a></div>`;
}

async function load() {
  try {
    bookings = (await getJson("/accommodation/bookings")).bookings;
    render();
  } catch (err) {
    root.innerHTML = `<div class="alert alert-error" role="alert">${escapeHtml(err.message)}</div>`;
  }
}

function startTicker() {
  clearInterval(ticker);
  const started = Date.now();
  ticker = setInterval(() => {
    document.querySelectorAll("[data-hold]").forEach((node) => {
      const left = Number(node.dataset.hold) - Math.round((Date.now() - started) / 1000);
      node.textContent = mmss(left);
      node.classList.toggle("is-low", left < 120);
      if (left <= 0) load().then(startTicker); // the hold ran out: refresh status
    });
  }, 1000);
}

root.addEventListener("click", async (event) => {
  const pay = event.target.closest("[data-pay]");
  const cancel = event.target.closest("[data-cancel]");
  const receipt = event.target.closest("[data-receipt]");

  if (pay) {
    const booking = bookings.find((b) => b.id === Number(pay.dataset.pay));
    openCheckout({
      booking,
      meta,
      onClose: async (paid) => {
        if (paid) toast(`Booking ${paid.reference} confirmed.`, "success");
        await load();
        startTicker();
      },
    });
  }

  if (receipt) {
    try {
      const data = await getJson(`/accommodation/bookings/${receipt.dataset.receipt}`);
      showReceipt(data.booking);
    } catch (err) {
      toast(err.message, "error");
    }
  }

  if (cancel) {
    const booking = bookings.find((b) => b.id === Number(cancel.dataset.cancel));
    const refund =
      booking.payment_status === "paid" ? " Your payment will be refunded (demo)." : "";
    if (!window.confirm(`Cancel booking ${booking.reference}?${refund}`)) return;
    try {
      await postJson(`/accommodation/bookings/${booking.id}/cancel`, {});
      toast("Booking cancelled.", "success");
      await load();
      startTicker();
    } catch (err) {
      toast(err.message, "error");
    }
  }
});

async function init() {
  const user = await renderChrome();
  if (!user) {
    root.innerHTML = `<div class="empty-state"><h3>Sign in to see your bookings</h3>
      <a class="btn btn-primary" href="login.html?next=my-bookings.html">Sign in</a></div>`;
    return;
  }
  meta = await getJson("/accommodation/meta");
  await load();
  startTicker();
}

init();
