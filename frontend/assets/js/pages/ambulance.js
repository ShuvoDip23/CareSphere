import { escapeHtml, formatFee } from "../api.js";
import { AMBULANCES, AMBULANCE_TYPES } from "../data/ambulances.js";
import { icon } from "../icons.js";
import { renderChrome } from "../ui/nav.js?v=2";
import { toast } from "../ui/toast.js";

const state = {
  q: "",
  type: "",
  area: "",
  availability: "",
  sort: "recommended",
};

const callbackTickets = [];
let selectedAmbulanceForCallback = null;
let debounceTimer = null;

function ambulanceSvg() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 10H6" />
    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
    <path d="M19 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.578-.502l-1.539-3.076A1 1 0 0 0 16.382 8H14" />
    <path d="M8 8v4" />
    <circle cx="17" cy="18" r="2" />
    <circle cx="7" cy="18" r="2" />
  </svg>`;
}

function availabilityBadgeClass(status) {
  if (status === "available") return "badge-ok";
  if (status === "on_duty") return "badge-info";
  return "badge-warn";
}

function typeBadgeClass(type) {
  if (type === "ICU / Critical Care") return "badge-danger";
  if (type === "Neonatal") return "badge-info";
  if (type === "Basic Life Support") return "badge-accent";
  return "badge-neutral";
}

function avatarToneClass(type) {
  if (type === "ICU / Critical Care") return "is-icu";
  if (type === "Neonatal") return "is-neonatal";
  return "";
}

function renderGuide() {
  const container = document.getElementById("ambulanceGuideGrid");
  if (!container) return;

  container.innerHTML = AMBULANCE_TYPES.map(
    (item) => `
      <div class="ambulance-guide-item">
        <div>
          <span class="badge ${typeBadgeClass(item.id)}">${escapeHtml(item.label)}</span>
        </div>
        <p>${escapeHtml(item.description)}</p>
      </div>`
  ).join("");
}

function populateAreaFilter() {
  const select = document.getElementById("areaFilter");
  if (!select) return;

  const areas = [...new Set(AMBULANCES.map((item) => item.areaKey))].sort();
  select.innerHTML =
    '<option value="">All Rajshahi areas</option>' +
    areas
      .map((area) => `<option value="${escapeHtml(area)}">${escapeHtml(area)}</option>`)
      .join("");
}

function renderChips() {
  const container = document.getElementById("typeChipRow");
  if (!container) return;

  const chips = [
    { id: "", label: "All types" },
    ...AMBULANCE_TYPES.map((item) => ({ id: item.id, label: item.shortLabel })),
  ];

  container.innerHTML = chips
    .map(
      (chip) =>
        `<button class="chip" type="button" data-type="${escapeHtml(chip.id)}" aria-pressed="${
          state.type === chip.id
        }">${escapeHtml(chip.label)}</button>`
    )
    .join("");

  container.querySelectorAll("[data-type]").forEach((button) => {
    button.addEventListener("click", () => {
      state.type = button.dataset.type || "";
      const select = document.getElementById("typeFilter");
      if (select) select.value = state.type;
      renderChips();
      renderDirectory();
    });
  });
}

function availabilityRank(status) {
  if (status === "available") return 0;
  if (status === "on_duty") return 1;
  return 2;
}

function filteredAmbulances() {
  const query = state.q.trim().toLowerCase();

  const matches = AMBULANCES.filter((item) => {
    if (state.type && item.type !== state.type) return false;
    if (state.area && item.areaKey !== state.area) return false;
    if (state.availability && item.availability !== state.availability) return false;
    if (!query) return true;

    const haystack = [
      item.id,
      item.name,
      item.provider,
      item.type,
      item.coverageArea,
      item.station,
      item.summary,
      ...item.equipment,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });

  return [...matches].sort((a, b) => {
    if (state.sort === "eta") {
      return a.etaMinutes - b.etaMinutes;
    }
    if (state.sort === "fare_low") {
      return a.baseFare - b.baseFare;
    }
    const rankDiff = availabilityRank(a.availability) - availabilityRank(b.availability);
    return rankDiff !== 0 ? rankDiff : a.etaMinutes - b.etaMinutes;
  });
}

function ambulanceCard(item) {
  const equipmentTags = item.equipment
    .map((eq) => `<span class="equipment-tag">${escapeHtml(eq)}</span>`)
    .join("");

  return `
    <article class="ambulance-card" data-id="${escapeHtml(item.id)}">
      <div class="ambulance-card-head">
        <div class="ambulance-identity">
          <span class="ambulance-avatar ${avatarToneClass(item.type)}">
            ${ambulanceSvg()}
          </span>
          <div class="ambulance-title-wrap">
            <h3>${escapeHtml(item.name)}</h3>
            <div class="ambulance-provider">${escapeHtml(item.provider)}</div>
            <div class="ambulance-badge-row">
              <span class="badge ${typeBadgeClass(item.type)}">${escapeHtml(item.type)}</span>
              <span class="badge ${availabilityBadgeClass(item.availability)}">${escapeHtml(
                item.availabilityLabel
              )}</span>
            </div>
          </div>
        </div>
        <span class="ambulance-unit-id">${escapeHtml(item.id)}</span>
      </div>

      <p class="ambulance-summary">${escapeHtml(item.summary)}</p>

      <ul class="ambulance-meta">
        <li>
          ${icon("pin")}
          <span><strong>Coverage:</strong> ${escapeHtml(item.coverageArea)}</span>
        </li>
        <li>
          ${icon("hospital")}
          <span><strong>Station:</strong> ${escapeHtml(item.station)}</span>
        </li>
        <li>
          ${icon("clock")}
          <span><strong>Dispatch ETA:</strong> ${escapeHtml(item.etaLabel)} · <strong>${formatFee(
            item.baseFare
          )}</strong> (${escapeHtml(item.fareNote)})</span>
        </li>
      </ul>

      <div class="equipment-block">
        <span class="equipment-label">Onboard Equipment &amp; Crew</span>
        <div class="equipment-tags">${equipmentTags}</div>
      </div>

      <div class="ambulance-card-foot">
        <div class="ambulance-contact-row">
          <a class="ambulance-phone-display" href="tel:${escapeHtml(item.phoneHref)}" aria-label="Call ${escapeHtml(
            item.name
          )} at ${escapeHtml(item.phoneDisplay)}">
            ${icon("phone")}
            <span>${escapeHtml(item.phoneDisplay)}</span>
          </a>
          <button
            class="btn btn-ghost btn-sm copy-phone-btn"
            type="button"
            data-phone="${escapeHtml(item.phoneDisplay)}"
            data-name="${escapeHtml(item.name)}"
          >
            ${icon("copy")}
            Copy
          </button>
        </div>

        <div class="ambulance-actions-row">
          <a class="btn btn-primary btn-sm btn-call" href="tel:${escapeHtml(item.phoneHref)}">
            ${icon("phone")}
            Call Now
          </a>
          <button
            class="btn btn-secondary btn-sm callback-btn"
            type="button"
            data-id="${escapeHtml(item.id)}"
          >
            Instant Callback
          </button>
        </div>
      </div>
    </article>`;
}

function clearFilters() {
  state.q = "";
  state.type = "";
  state.area = "";
  state.availability = "";

  const searchInput = document.getElementById("ambulanceSearchInput");
  const typeSelect = document.getElementById("typeFilter");
  const areaSelect = document.getElementById("areaFilter");
  const availSelect = document.getElementById("availabilityFilter");

  if (searchInput) searchInput.value = "";
  if (typeSelect) typeSelect.value = "";
  if (areaSelect) areaSelect.value = "";
  if (availSelect) availSelect.value = "";

  renderChips();
  renderDirectory();
}

async function copyPhoneNumber(phone, serviceName) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(phone);
      toast(`Copied ${phone} (${serviceName})`, "success");
      return;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = phone;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    if (copied) {
      toast(`Copied ${phone} (${serviceName})`, "success");
      return;
    }
  } catch {
    // Fall through to info toast
  }

  toast(`Phone number: ${phone}`, "info");
}

function renderDirectory() {
  const grid = document.getElementById("ambulanceGrid");
  const summary = document.getElementById("resultSummary");
  if (!grid) return;

  const items = filteredAmbulances();

  if (summary) {
    summary.textContent = `Showing ${items.length} ambulance service${
      items.length === 1 ? "" : "s"
    } in Rajshahi`;
  }

  if (!items.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        ${icon("search")}
        <h3>No ambulance services matched your filter</h3>
        <p>Try clearing your search keyword or switching to all ambulance types and areas.</p>
        <button class="btn btn-secondary btn-sm" id="clearFiltersBtn" type="button" style="margin-top:var(--space-2)">
          Clear Filters
        </button>
      </div>`;
    document.getElementById("clearFiltersBtn")?.addEventListener("click", clearFilters);
    return;
  }

  grid.innerHTML = items.map(ambulanceCard).join("");

  grid.querySelectorAll(".copy-phone-btn").forEach((button) => {
    button.addEventListener("click", () => {
      copyPhoneNumber(button.dataset.phone || "", button.dataset.name || "Dispatch");
    });
  });

  grid.querySelectorAll(".callback-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const target = AMBULANCES.find((item) => item.id === button.dataset.id) || null;
      openCallbackModal(target);
    });
  });
}

function openCallbackModal(ambulance = null) {
  selectedAmbulanceForCallback = ambulance;
  const modal = document.getElementById("callbackModal");
  const targetLabel = document.getElementById("callbackTargetLabel");
  const typeSelect = document.getElementById("cbAmbulanceType");
  if (!modal) return;

  if (targetLabel) {
    targetLabel.textContent = ambulance
      ? `${ambulance.name} (${ambulance.id}) · ${ambulance.phoneDisplay}`
      : "Fastest Available Nearest Dispatch Unit";
  }

  if (typeSelect && ambulance) {
    typeSelect.value = ambulance.type;
  }

  modal.hidden = false;
  document.getElementById("cbCallerName")?.focus();
}

function closeCallbackModal() {
  const modal = document.getElementById("callbackModal");
  if (modal) modal.hidden = true;
  selectedAmbulanceForCallback = null;
}

function renderCallbackHistory() {
  const panel = document.getElementById("callbackHistoryPanel");
  const list = document.getElementById("callbackTicketList");
  if (!panel || !list) return;

  if (!callbackTickets.length) {
    panel.hidden = true;
    list.innerHTML = "";
    return;
  }

  panel.hidden = false;
  list.innerHTML = callbackTickets
    .map(
      (ticket) => `
        <div class="callback-ticket">
          <div>
            <strong>${escapeHtml(ticket.ref)} · ${escapeHtml(ticket.serviceName)}</strong>
            <span>
              Pickup: ${escapeHtml(ticket.pickupArea)} · Type: ${escapeHtml(
                ticket.ambulanceType
              )} · Callback to ${escapeHtml(ticket.phone)}
            </span>
          </div>
          <span class="badge badge-accent">Expected call in 2–3 mins</span>
        </div>`
    )
    .join("");
}

function setupModalEvents() {
  const modal = document.getElementById("callbackModal");
  const form = document.getElementById("callbackForm");

  document.getElementById("heroCallbackBtn")?.addEventListener("click", () => openCallbackModal());
  document.getElementById("callbackCloseBtn")?.addEventListener("click", closeCallbackModal);
  document.getElementById("callbackCancelBtn")?.addEventListener("click", closeCallbackModal);

  modal?.addEventListener("click", (event) => {
    if (event.target === modal) closeCallbackModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal && !modal.hidden) {
      closeCallbackModal();
    }
  });

  document.getElementById("clearCallbackHistoryBtn")?.addEventListener("click", () => {
    callbackTickets.length = 0;
    renderCallbackHistory();
  });

  form?.addEventListener("submit", (event) => {
    event.preventDefault();

    const callerName = document.getElementById("cbCallerName")?.value.trim() || "";
    const phone = document.getElementById("cbPhone")?.value.trim() || "";
    const pickupArea = document.getElementById("cbPickupArea")?.value.trim() || "";
    const ambulanceType = document.getElementById("cbAmbulanceType")?.value || "Basic Life Support";

    if (!callerName || !phone || !pickupArea) {
      toast("Please fill in your name, phone number, and pickup location.", "error");
      return;
    }

    const ref = `CS-AMB-${String(1000 + callbackTickets.length + 1)}`;
    const serviceName = selectedAmbulanceForCallback
      ? selectedAmbulanceForCallback.name
      : "Nearest Available Dispatch";

    callbackTickets.unshift({
      ref,
      callerName,
      phone,
      pickupArea,
      ambulanceType,
      serviceName,
    });

    form.reset();
    closeCallbackModal();
    renderCallbackHistory();
    toast(
      `Callback request ${ref} received. Dispatch will call ${phone} shortly.`,
      "success",
      5200
    );
  });
}

function setupFilterEvents() {
  const searchInput = document.getElementById("ambulanceSearchInput");
  const typeSelect = document.getElementById("typeFilter");
  const areaSelect = document.getElementById("areaFilter");
  const availSelect = document.getElementById("availabilityFilter");
  const sortSelect = document.getElementById("sortSelect");

  searchInput?.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.q = searchInput.value;
      renderDirectory();
    }, 180);
  });

  typeSelect?.addEventListener("change", () => {
    state.type = typeSelect.value;
    renderChips();
    renderDirectory();
  });

  areaSelect?.addEventListener("change", () => {
    state.area = areaSelect.value;
    renderDirectory();
  });

  availSelect?.addEventListener("change", () => {
    state.availability = availSelect.value;
    renderDirectory();
  });

  sortSelect?.addEventListener("change", () => {
    state.sort = sortSelect.value;
    renderDirectory();
  });

  document.getElementById("filterIcuQuickBtn")?.addEventListener("click", () => {
    state.type = "ICU / Critical Care";
    if (typeSelect) typeSelect.value = state.type;
    renderChips();
    renderDirectory();
    document.getElementById("directorySection")?.scrollIntoView({ behavior: "smooth" });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await renderChrome();
  renderGuide();
  populateAreaFilter();
  renderChips();
  setupFilterEvents();
  setupModalEvents();
  renderDirectory();
});
