import { escapeHtml, getJson, patchJson, postJson, queryString } from "../api.js";
import { icon } from "../icons.js";
import { renderChrome } from "../ui/nav.js";
import { toast } from "../ui/toast.js";
import {
  closeModal,
  costLines,
  openModal,
  plural,
  shortDate,
  taka,
} from "../ui/accommodation-common.js";
import { openCheckout } from "../ui/payment-modal.js";

const $ = (id) => document.getElementById(id);

const state = { meta: null, user: null, data: null, booking: null };

/* ------------------------------------------------------------ filters */

function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function currentFilters() {
  const checkIn = $("fCheckIn").value || state.meta.today;
  const nights = Math.min(30, Math.max(1, Number($("fNights").value) || 1));
  return {
    check_in: checkIn,
    check_out: addDays(checkIn, nights),
    beds: Math.max(1, Number($("fBeds").value) || 1),
    category: $("fCategory").value,
    area: $("fArea").value,
    max_price: $("fMaxPrice").value,
    q: $("fSearch").value.trim(),
    sort: $("fSort").value,
    available: $("fAvailable").checked ? "1" : "",
    open_24h: $("fOpen24").checked ? "1" : "",
  };
}

function skeletons() {
  $("clinicList").innerHTML = Array.from(
    { length: 3 },
    () => `<div class="clinic-card" aria-hidden="true" style="padding:var(--space-6)">
      <div class="skeleton skeleton-line" style="width:40%"></div>
      <div class="skeleton skeleton-line" style="width:70%"></div>
      <div class="skeleton skeleton-line" style="width:55%"></div></div>`
  ).join("");
}

let loadToken = 0;
async function load() {
  const token = ++loadToken;
  skeletons();
  try {
    const data = await getJson(`/accommodation/clinics${queryString(currentFilters())}`);
    if (token !== loadToken) return; // a newer search already replaced this one
    state.data = data;
    render();
  } catch (err) {
    if (token !== loadToken) return;
    $("resultsLine").textContent = "";
    $("clinicList").innerHTML =
      `<div class="alert alert-error" role="alert">${escapeHtml(err.message)}</div>`;
  }
}

/* ------------------------------------------------------------- render */

function estimate(ward, nights, beds, clinic) {
  const bed = ward.price_per_night * beds * nights;
  const service = bed * (state.meta.rules.service_charge_percent / 100);
  return bed + service + clinic.admission_fee;
}

function wardRow(clinic, ward, data, beds) {
  const pct = ward.total_beds ? Math.round((100 * ward.available_beds) / ward.total_beds) : 0;
  const stateText = { available: "Available", limited: "Few left", full: "Full" }[ward.state];
  const badge = { available: "badge-ok", limited: "badge-warn", full: "badge-danger" }[ward.state];
  const canBook = ward.available_beds >= beds;
  const label =
    ward.available_beds === 0 ? "Full" : canBook ? "Book" : `Only ${ward.available_beds}`;
  return `
    <div class="ward-row">
      <div>
        <div class="ward-name">${escapeHtml(ward.name)}
          ${
            ward.name === ward.category_label
              ? ""
              : `<span class="badge badge-muted" style="margin-left:var(--space-2)">${escapeHtml(ward.category_label)}</span>`
          }</div>
        ${ward.amenities.length ? `<div class="ward-amenities">${escapeHtml(ward.amenities.join(" · "))}</div>` : ""}
      </div>
      <div>
        <div class="seat-meter" data-state="${ward.state}" role="img"
             aria-label="${ward.available_beds} of ${ward.total_beds} beds free"><i style="width:${pct}%"></i></div>
        <div class="seat-text"><span><b>${ward.available_beds}</b> of ${ward.total_beds} beds free</span>
          <span class="badge ${badge}">${stateText}</span></div>
      </div>
      <div class="ward-price">
        <b>${taka(ward.price_per_night)}</b><small>per night</small>
        <small style="display:block">≈ ${taka(estimate(ward, data.nights, beds, clinic))} for ${plural(data.nights, "night", "nights")}</small>
      </div>
      <button class="btn ${canBook ? "btn-primary" : "btn-secondary"} btn-sm" type="button"
              data-book="${ward.id}" data-clinic="${clinic.id}" ${canBook ? "" : "disabled"}>${label}</button>
    </div>`;
}

function clinicCard(clinic, data, beds) {
  return `
    <article class="clinic-card">
      <div class="clinic-head">
        <div style="min-width:0;flex:1 1 20rem">
          <h3>${escapeHtml(clinic.name)}</h3>
          <div class="clinic-meta">
            <span>${icon("pin")}${escapeHtml(clinic.area)}</span>
            <span>${icon("phone")}${escapeHtml(clinic.phone)}</span>
            <span>${icon("star")}${clinic.rating.toFixed(1)} (${clinic.review_count})</span>
            ${clinic.open_24h ? `<span class="badge badge-info">Open 24h</span>` : ""}
          </div>
          <p class="text-soft" style="margin:var(--space-3) 0 0;font-size:var(--text-sm)">${escapeHtml(clinic.description)}</p>
        </div>
        <div class="clinic-side">
          <b>${clinic.from_price != null ? `from ${taka(clinic.from_price)}` : "—"}</b>per night<br />
          <span>${clinic.total_available} of ${clinic.total_beds} beds free</span><br />
          <span>Admission fee ${taka(clinic.admission_fee)}</span>
        </div>
      </div>
      ${
        clinic.facilities.length
          ? `<div class="facility-row">${clinic.facilities
              .map((f) => `<span class="badge badge-accent">${escapeHtml(f)}</span>`)
              .join("")}</div>`
          : ""
      }
      <div class="ward-list">${clinic.wards.map((w) => wardRow(clinic, w, data, beds)).join("")}</div>
    </article>`;
}

function render() {
  const { data } = state;
  const beds = currentFilters().beds;
  const s = data.summary;

  $("heroStats").innerHTML = `
    <div class="acc-stat"><b>${s.clinics}</b><span>clinics</span></div>
    <div class="acc-stat"><b>${s.beds_free}</b><span>beds free for your dates</span></div>
    <div class="acc-stat"><b>${s.cheapest != null ? taka(s.cheapest) : "—"}</b><span>lowest price / night</span></div>`;

  $("resultsLine").innerHTML =
    `<span>${plural(s.clinics, "clinic", "clinics")} · ${escapeHtml(shortDate(data.check_in))} → ${escapeHtml(shortDate(data.check_out))} (${plural(data.nights, "night", "nights")})</span>`;

  $("clinicList").innerHTML = data.clinics.length
    ? data.clinics.map((c) => clinicCard(c, data, beds)).join("")
    : `<div class="empty-state"><h3>No clinics match</h3><p>Try other dates, a higher price limit, or clear a filter.</p></div>`;
}

/* ------------------------------------------------------------ booking */

function findWard(wardId) {
  for (const clinic of state.data.clinics) {
    const ward = clinic.wards.find((w) => w.id === wardId);
    if (ward) return { clinic, ward };
  }
  return null;
}

function bookingError(message) {
  const box = $("bookingError");
  box.textContent = message || "";
  box.hidden = !message;
}

async function refreshQuote() {
  const b = state.booking;
  if (!b) return;
  const params = {
    ward_id: b.ward.id,
    check_in: $("bCheckIn").value,
    nights: $("bNights").value,
    beds: $("bBeds").value,
  };
  params.check_out = addDays(params.check_in, Number(params.nights) || 1);
  try {
    const q = await getJson(`/accommodation/quote${queryString(params)}`);
    bookingError(
      q.bookable
        ? ""
        : `Only ${q.available_beds} bed(s) are free for those dates — change the dates or number of beds.`
    );
    $("bookingCost").innerHTML = costLines(q.cost);
    $("bookingSubmit").disabled = !q.bookable;
  } catch (err) {
    $("bookingCost").innerHTML = "";
    bookingError(err.message);
    $("bookingSubmit").disabled = true;
  }
}

function openBooking(wardId) {
  const found = findWard(wardId);
  if (!found) return;
  if (!state.user) {
    window.location.href = "login.html?next=accommodation.html";
    return;
  }
  state.booking = found;
  const f = currentFilters();
  $("bookingWard").textContent = `${found.ward.name} · ${found.clinic.name}`;
  $("bCheckIn").min = state.meta.today;
  $("bCheckIn").value = f.check_in;
  $("bNights").value = state.data.nights;
  $("bBeds").max = found.ward.max_beds_per_booking;
  $("bBeds").value = Math.min(f.beds, found.ward.max_beds_per_booking);
  if (!$("bName").value) $("bName").value = state.user.name || "";
  bookingError("");
  openModal($("bookingModal"));
  refreshQuote();
}

function closeBooking() {
  closeModal($("bookingModal"));
  state.booking = null;
}

async function submitBooking(event) {
  event.preventDefault();
  const b = state.booking;
  if (!b) return;
  const button = $("bookingSubmit");
  button.disabled = true;
  bookingError("");
  try {
    const nights = Number($("bNights").value) || 1;
    const checkIn = $("bCheckIn").value;
    const data = await postJson("/accommodation/bookings", {
      ward_id: b.ward.id,
      check_in: checkIn,
      check_out: addDays(checkIn, nights),
      beds: Number($("bBeds").value),
      patient_name: $("bName").value,
      patient_age: $("bAge").value,
      contact_phone: $("bPhone").value,
      note: $("bNote").value,
    });
    closeBooking();
    openCheckout({
      booking: data.booking,
      meta: state.meta,
      onClose: (paid) => {
        toast(
          paid
            ? `Booking ${paid.reference} confirmed.`
            : `Beds held for ${state.meta.rules.hold_minutes} minutes — pay from My bookings.`,
          paid ? "success" : "info"
        );
        load();
      },
    });
  } catch (err) {
    button.disabled = false;
    bookingError(err.message);
    if (err.status === 409) refreshQuote();
  }
}

/* --------------------------------------------------------------- admin */

async function loadAdmin() {
  const panel = $("adminPanel");
  try {
    const data = await getJson("/accommodation/admin/overview");
    const rows = data.clinics.flatMap((c) =>
      c.wards.map(
        (w) => `<tr>
          <td>${escapeHtml(c.name)}</td><td>${escapeHtml(w.name)}</td>
          <td>${w.occupied_today} / ${w.total_beds} <span class="text-soft">(${w.occupancy_percent}%)</span></td>
          <td><input class="input" type="number" min="0" max="500" value="${w.total_beds}" data-beds="${w.id}" aria-label="Total beds" /></td>
          <td><input class="input" type="number" min="0" step="50" value="${w.price_per_night}" data-price="${w.id}" aria-label="Price per night" /></td>
          <td><button class="btn btn-secondary btn-sm" type="button" data-save="${w.id}">Save</button></td></tr>`
      )
    );
    $("adminTable").innerHTML =
      `<thead><tr><th>Clinic</th><th>Room</th><th>Occupied today</th><th>Total beds</th><th>৳ / night</th><th></th></tr></thead><tbody>${rows.join("")}</tbody>`;
    $("adminRevenue").textContent =
      `${data.confirmed_bookings} confirmed bookings · demo revenue ${taka(data.demo_revenue)}`;
    panel.hidden = false;
  } catch {
    panel.hidden = true;
  }
}

async function saveWard(id) {
  try {
    await patchJson(`/accommodation/admin/wards/${id}`, {
      total_beds: Number(document.querySelector(`[data-beds="${id}"]`).value),
      price_per_night: Number(document.querySelector(`[data-price="${id}"]`).value),
    });
    toast("Room updated.", "success");
    load();
    loadAdmin();
  } catch (err) {
    toast(err.message, "error");
  }
}

/* ---------------------------------------------------------------- init */

function debounce(fn, ms = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

async function init() {
  state.user = await renderChrome();
  state.meta = await getJson("/accommodation/meta");

  $("fCheckIn").min = state.meta.today;
  $("fCheckIn").value = state.meta.today;
  $("fCategory").insertAdjacentHTML(
    "beforeend",
    state.meta.categories
      .map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`)
      .join("")
  );
  $("fArea").insertAdjacentHTML(
    "beforeend",
    state.meta.areas.map((a) => `<option>${escapeHtml(a)}</option>`).join("")
  );

  const reload = debounce(load);
  ["fCheckIn", "fNights", "fBeds", "fMaxPrice", "fSearch"].forEach((id) =>
    $(id).addEventListener("input", reload)
  );
  ["fCategory", "fArea", "fSort", "fAvailable", "fOpen24"].forEach((id) =>
    $(id).addEventListener("change", load)
  );

  $("clinicList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-book]");
    if (button && !button.disabled) openBooking(Number(button.dataset.book));
  });
  $("bookingForm").addEventListener("submit", submitBooking);
  $("bookingClose").addEventListener("click", closeBooking);
  $("bookingCancel").addEventListener("click", closeBooking);
  $("bookingModal").addEventListener(
    "mousedown",
    (e) => e.target === $("bookingModal") && closeBooking()
  );
  document.addEventListener(
    "keydown",
    (e) => e.key === "Escape" && !$("bookingModal").hidden && closeBooking()
  );
  const requote = debounce(refreshQuote, 250);
  ["bCheckIn", "bNights", "bBeds"].forEach((id) => $(id).addEventListener("input", requote));

  $("adminTable").addEventListener("click", (event) => {
    const button = event.target.closest("[data-save]");
    if (button) saveWard(button.dataset.save);
  });

  await load();
  if (state.user?.role === "admin") loadAdmin();
}

init();
