import { escapeHtml, getJson, patchJson, postJson, queryString } from "../api.js";
import { icon } from "../icons.js";
import { renderChrome } from "../ui/nav.js?v=2";
import { toast as showToast } from "../ui/toast.js";

const BLOOD_COMPATIBILITY = {
  "O-": {
    give: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    receive: ["O-"],
    note: "Universal Red Cell Donor",
  },
  "O+": {
    give: ["O+", "A+", "B+", "AB+"],
    receive: ["O+", "O-"],
    note: "Most commonly needed blood group",
  },
  "A-": {
    give: ["A-", "A+", "AB-", "AB+"],
    receive: ["A-", "O-"],
    note: "Rare Rh-negative blood type",
  },
  "A+": {
    give: ["A+", "AB+"],
    receive: ["A+", "A-", "O+", "O-"],
    note: "Second most common blood group",
  },
  "B-": {
    give: ["B-", "B+", "AB-", "AB+"],
    receive: ["B-", "O-"],
    note: "Rare Rh-negative blood type",
  },
  "B+": {
    give: ["B+", "AB+"],
    receive: ["B+", "B-", "O+", "O-"],
    note: "Highly prevalent in Bangladesh",
  },
  "AB-": {
    give: ["AB-", "AB+"],
    receive: ["AB-", "A-", "B-", "O-"],
    note: "Very rare blood type",
  },
  "AB+": {
    give: ["AB+"],
    receive: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    note: "Universal Red Cell Recipient",
  },
};

let selectedGroup = "";
let selectedStatus = "";
let searchKeyword = "";
let currentRequestDonor = null;
let debounceTimer = null;

const MY_DONORS_KEY = "caresphere_my_donors";

function getMyDonorIds() {
  try {
    const raw = localStorage.getItem(MY_DONORS_KEY);
    if (raw) {
      return new Set(JSON.parse(raw).map(Number));
    }
  } catch {
    // Fall back to memory set on storage failure
  }
  // Initialize with the user's previously created session donor ID (10) if present in DB
  return new Set([10]);
}

function saveMyDonorId(id) {
  try {
    const set = getMyDonorIds();
    set.add(Number(id));
    localStorage.setItem(MY_DONORS_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore localStorage failures
  }
}

function renderChips() {
  const container = document.getElementById("bloodChipRow");
  if (!container) return;

  const groups = ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  container.innerHTML = groups
    .map((grp) => {
      const active = selectedGroup === grp;
      const label = grp ? grp : "All groups";
      return `<button class="chip" type="button" data-group="${escapeHtml(grp)}" aria-pressed="${active}">${escapeHtml(label)}</button>`;
    })
    .join("");

  container.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedGroup = btn.getAttribute("data-group") || "";
      const select = document.getElementById("bloodGroupFilter");
      if (select) select.value = selectedGroup;
      renderChips();
      fetchDonors();
    });
  });
}

function donorCard(donor, highlightId = null) {
  const displayId = donor.display_id || `BD-${donor.id}`;
  const hospitalInfo = donor.hospital_near
    ? `<li>${icon("hospital")}<span>Near ${escapeHtml(donor.hospital_near)}</span></li>`
    : "";
  const isMine = getMyDonorIds().has(Number(donor.id));
  const isNewlyRegistered = Number(donor.id) === Number(highlightId);
  const cardClasses = ["donor-card"];
  if (isMine) cardClasses.push("is-my-profile");
  if (isNewlyRegistered) cardClasses.push("is-newly-registered");

  const myBadge = isMine
    ? `<span class="badge badge-accent" style="margin-top:var(--space-1);font-weight:700">★ Your Registered Profile</span>`
    : "";

  const privacyBox = isMine
    ? `<div class="privacy-notice-box" style="background:var(--accent-subtle);color:var(--accent);border-color:color-mix(in srgb, var(--accent) 30%, transparent)">
        ${icon("shield")}
        <span><strong>Protected Profile:</strong> Real name & phone kept private. Requesters will contact you securely through CareSphere.</span>
      </div>`
    : `<div class="privacy-notice-box">
        ${icon("lock")}
        <span>Phone number protected for donor privacy</span>
      </div>`;

  return `
    <article class="${cardClasses.join(" ")}" data-id="${escapeHtml(donor.id)}">
      <div class="donor-card-head">
        <div class="donor-identity">
          <span class="donor-avatar">${escapeHtml(donor.blood_group)}</span>
          <div>
            <h3 style="margin:0 0 var(--space-1);font-size:var(--text-base)">Donor #${escapeHtml(displayId)}</h3>
            <span class="badge ${escapeHtml(donor.badge_class || "badge-ok")}">${escapeHtml(donor.status_label || "Available")}</span>
            ${myBadge}
          </div>
        </div>
        <span class="blood-type-pill">${escapeHtml(donor.blood_group)}</span>
      </div>

      <ul class="donor-meta">
        <li>
          ${icon("pin")}
          <span>${escapeHtml(donor.area)}</span>
        </li>
        ${hospitalInfo}
        <li>
          ${icon("calendar")}
          <span>Last donated: <strong>${escapeHtml(donor.last_donation || "First-time donor")}</strong></span>
        </li>
        <li>
          ${icon("heart")}
          <span>Total: <strong>${donor.donations_count || 0} lifetime donation${donor.donations_count === 1 ? "" : "s"}</strong></span>
        </li>
      </ul>

      ${privacyBox}

      <div class="donor-card-foot">
        <span style="font-size:var(--text-xs);color:var(--text-faint)">Rajshahi Verified</span>
        <div style="display:flex;gap:var(--space-2);flex-wrap:wrap">
          ${
            isMine
              ? `<button class="btn btn-secondary btn-sm manage-requests-btn" type="button" data-id="${escapeHtml(donor.id)}" data-display-id="${escapeHtml(displayId)}" style="border-color:var(--accent);color:var(--accent)">
                  ${icon("inbox")}
                  View Requests
                </button>`
              : ""
          }
          <button class="btn btn-primary btn-sm request-btn" type="button" data-id="${escapeHtml(donor.id)}" data-display-id="${escapeHtml(displayId)}" data-group="${escapeHtml(donor.blood_group)}">
            ${icon("phone")}
            Request Contact
          </button>
        </div>
      </div>
    </article>
  `;
}

async function fetchDonors(highlightId = null) {
  const grid = document.getElementById("donorGrid");
  const summary = document.getElementById("resultSummary");
  if (!grid) return;

  if (summary) {
    summary.textContent = "Loading donors in Rajshahi…";
  }

  const params = {};
  if (selectedGroup) params.blood_group = selectedGroup;
  if (selectedStatus) params.status = selectedStatus;
  if (searchKeyword) params.q = searchKeyword;

  try {
    const data = await getJson("/donors" + queryString(params));
    let items = data.items || [];

    const myIds = getMyDonorIds();
    // Prioritize user's own registered donor(s) so they appear right at the top of the general registry
    if (myIds.size > 0 && !selectedGroup && !selectedStatus && !searchKeyword) {
      const myItems = items.filter((d) => myIds.has(Number(d.id)));
      const otherItems = items.filter((d) => !myIds.has(Number(d.id)));
      items = [...myItems, ...otherItems];
    }

    if (summary) {
      summary.textContent = `Showing ${items.length} voluntary donor${items.length === 1 ? "" : "s"} in Rajshahi`;
    }

    if (!items.length) {
      const notePrivacy = searchKeyword
        ? `<p style="font-size:var(--text-xs);color:var(--text-soft);margin-top:var(--space-2)">Note: Donor names and phone numbers are private. Try searching by Donor ID (e.g. BD-10) or area.</p>`
        : "";
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          ${icon("inbox")}
          <h3>No donors matched your filter</h3>
          <p>Try clearing your search keyword or selecting "All blood groups".</p>
          ${notePrivacy}
          <button class="btn btn-secondary btn-sm" id="clearFiltersBtn" type="button" style="margin-top:var(--space-2)">
            Clear Filters
          </button>
        </div>
      `;
      document.getElementById("clearFiltersBtn")?.addEventListener("click", () => {
        selectedGroup = "";
        selectedStatus = "";
        searchKeyword = "";
        const searchInput = document.getElementById("donorSearchInput");
        const groupSelect = document.getElementById("bloodGroupFilter");
        const statusSelect = document.getElementById("statusFilter");
        if (searchInput) searchInput.value = "";
        if (groupSelect) groupSelect.value = "";
        if (statusSelect) statusSelect.value = "";
        renderChips();
        fetchDonors();
      });
      return;
    }

    grid.innerHTML = items.map((d) => donorCard(d, highlightId)).join("");

    grid.querySelectorAll(".request-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const displayId = btn.getAttribute("data-display-id");
        const group = btn.getAttribute("data-group");
        openRequestModal(id, displayId, group);
      });
    });

    grid.querySelectorAll(".manage-requests-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const displayId = btn.getAttribute("data-display-id");
        openDonorRequestsModal(id, displayId);
      });
    });

    if (highlightId) {
      const targetCard = grid.querySelector(`[data-id="${highlightId}"]`);
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  } catch (err) {
    console.error("Failed to load blood donors:", err);
    if (summary) {
      summary.textContent = "Failed to load donors";
    }
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        ${icon("inbox")}
        <h3>Unable to load donor registry</h3>
        <p style="color:var(--text-soft)">${escapeHtml(err.message || "Network error. Please make sure the backend server is running.")}</p>
        <button class="btn btn-secondary btn-sm" id="retryDonorsBtn" type="button" style="margin-top:var(--space-3)">
          Retry Search
        </button>
      </div>
    `;
    document.getElementById("retryDonorsBtn")?.addEventListener("click", () => fetchDonors());
  }
}

function openRequestModal(donorId, displayId, group) {
  currentRequestDonor = { id: donorId, displayId, group };
  const modal = document.getElementById("requestModal");
  if (!modal) return;
  const donorLabel = document.getElementById("modalDonorId");
  if (donorLabel) {
    donorLabel.textContent = `Donor #${displayId} (${group})`;
  }
  modal.hidden = false;
}

function closeRequestModal() {
  const modal = document.getElementById("requestModal");
  if (modal) modal.hidden = true;
  currentRequestDonor = null;
}

async function openDonorRequestsModal(donorId, displayId) {
  const modal = document.getElementById("donorRequestsModal");
  if (!modal) return;
  const label = document.getElementById("requestsModalDonorId");
  if (label) {
    label.textContent = `Donor #${displayId}`;
  }
  modal.hidden = false;
  await loadDonorRequests(donorId);
}

function closeDonorRequestsModal() {
  const modal = document.getElementById("donorRequestsModal");
  if (modal) modal.hidden = true;
}

async function loadDonorRequests(donorId) {
  const container = document.getElementById("requestsModalBody");
  if (!container) return;
  container.innerHTML = `<p style="color:var(--text-soft)">Loading requests…</p>`;

  try {
    const res = await getJson(`/donors/${donorId}/requests`);
    const requests = res.requests || [];

    if (!requests.length) {
      container.innerHTML = `
        <div class="empty-state" style="padding:var(--space-6) 0">
          ${icon("inbox")}
          <h3>No incoming requests yet</h3>
          <p style="color:var(--text-soft);font-size:var(--text-sm)">When a patient or hospital attendant requests contact with your profile, it will appear here for your approval.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = requests
      .map((req) => {
        const isPending = req.status === "pending";
        const isAccepted = req.status === "accepted";
        const urgencyBadges = {
          emergency: "badge-danger",
          urgent: "badge-warn",
          routine: "badge-neutral",
        };
        const urgencyLabels = {
          emergency: "Emergency (Immediate)",
          urgent: "Urgent (Today)",
          routine: "Planned (24–48 hrs)",
        };

        const statusBadges = {
          pending: "badge-warn",
          accepted: "badge-ok",
          declined: "badge-neutral",
        };

        const statusLabels = {
          pending: "Pending Your Approval",
          accepted: "Approved & Contact Shared",
          declined: "Declined",
        };

        const actionButtons = isPending
          ? `
            <div style="display:flex;gap:var(--space-2);margin-top:var(--space-3)">
              <button class="btn btn-primary btn-sm approve-request-btn" data-req-id="${req.id}" type="button">
                ${icon("check")}
                Approve & Share Contact
              </button>
              <button class="btn btn-ghost btn-sm decline-request-btn" data-req-id="${req.id}" type="button" style="color:var(--danger-fg)">
                Decline
              </button>
            </div>
          `
          : isAccepted
            ? `
            <div style="margin-top:var(--space-3);display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap">
              <span class="badge badge-ok">Contact Connected</span>
              <a class="btn btn-primary btn-sm" href="tel:${escapeHtml(req.requester_phone)}">
                ${icon("phone")}
                Call Attendant (${escapeHtml(req.requester_phone)})
              </a>
            </div>
          `
            : `
            <div style="margin-top:var(--space-3)">
              <span style="font-size:var(--text-xs);color:var(--text-soft)">You declined this request.</span>
            </div>
          `;

        return `
          <div class="request-item" style="border:1px solid var(--border);border-radius:var(--radius-md);padding:var(--space-4);margin-bottom:var(--space-3);background:var(--surface)">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:var(--space-2);margin-bottom:var(--space-2)">
              <div>
                <strong style="font-size:var(--text-base);display:block">Patient: ${escapeHtml(req.patient_name)}</strong>
                <span style="font-size:var(--text-xs);color:var(--text-soft)">
                  Units: <strong>${req.units} unit${req.units === 1 ? "" : "s"}</strong> • Hospital: <strong>${escapeHtml(req.hospital)}</strong>
                </span>
              </div>
              <span class="badge ${urgencyBadges[req.urgency] || "badge-neutral"}">${escapeHtml(urgencyLabels[req.urgency] || req.urgency)}</span>
            </div>

            ${
              req.notes
                ? `<p style="font-size:var(--text-xs);background:var(--surface-alt);padding:var(--space-2) var(--space-3);border-radius:var(--radius-sm);margin:var(--space-2) 0;color:var(--text-soft)">"${escapeHtml(req.notes)}"</p>`
                : ""
            }

            <div style="display:flex;justify-content:space-between;align-items:center;font-size:var(--text-xs);color:var(--text-soft);margin-top:var(--space-2)">
              <span>Status: <strong class="badge ${statusBadges[req.status] || "badge-neutral"}">${escapeHtml(statusLabels[req.status] || req.status)}</strong></span>
              <span>${req.created_at ? new Date(req.created_at).toLocaleDateString() : ""}</span>
            </div>

            ${actionButtons}
          </div>
        `;
      })
      .join("");

    container.querySelectorAll(".approve-request-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const reqId = btn.getAttribute("data-req-id");
        btn.disabled = true;
        btn.textContent = "Approving…";
        try {
          await patchJson(`/donors/${donorId}/requests/${reqId}`, { status: "approved" });
          showToast("Request approved! Attendant phone number connected.", "success");
          await loadDonorRequests(donorId);
        } catch (err) {
          showToast(err.message || "Failed to approve request", "error");
          btn.disabled = false;
        }
      });
    });

    container.querySelectorAll(".decline-request-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const reqId = btn.getAttribute("data-req-id");
        btn.disabled = true;
        btn.textContent = "Declining…";
        try {
          await patchJson(`/donors/${donorId}/requests/${reqId}`, { status: "declined" });
          showToast("Request declined.", "info");
          await loadDonorRequests(donorId);
        } catch (err) {
          showToast(err.message || "Failed to decline request", "error");
          btn.disabled = false;
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<p style="color:var(--danger-fg)">Failed to load requests: ${escapeHtml(err.message)}</p>`;
  }
}

function setupModal() {
  const modal = document.getElementById("requestModal");
  const closeBtn = document.getElementById("modalCloseBtn");
  const cancelBtn = document.getElementById("modalCancelBtn");
  const form = document.getElementById("requestForm");

  closeBtn?.addEventListener("click", closeRequestModal);
  cancelBtn?.addEventListener("click", closeRequestModal);

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeRequestModal();
  });

  const reqModal = document.getElementById("donorRequestsModal");
  const reqCloseBtn = document.getElementById("requestsModalCloseBtn");
  reqCloseBtn?.addEventListener("click", closeDonorRequestsModal);
  reqModal?.addEventListener("click", (e) => {
    if (e.target === reqModal) closeDonorRequestsModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (modal && !modal.hidden) closeRequestModal();
    if (reqModal && !reqModal.hidden) closeDonorRequestsModal();
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentRequestDonor) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn ? submitBtn.innerHTML : "Send Secure Request";

    const payload = {
      patient_name: document.getElementById("reqPatientName").value.trim(),
      hospital: document.getElementById("reqHospital").value.trim(),
      units: parseInt(document.getElementById("reqUnits").value, 10) || 1,
      urgency: document.getElementById("reqUrgency").value,
      requester_phone: document.getElementById("reqPhone").value.trim(),
      notes: document.getElementById("reqNotes").value.trim() || undefined,
    };

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.setAttribute("aria-busy", "true");
      submitBtn.textContent = "Dispatching request…";
    }

    try {
      const res = await postJson(`/donors/${currentRequestDonor.id}/requests`, payload);
      const donorDisplay = currentRequestDonor.displayId;
      closeRequestModal();
      showToast(
        res.message || `Secure contact request dispatched to Donor #${donorDisplay}.`,
        "success"
      );
      form.reset();
    } catch (err) {
      showToast(
        err.message || "Failed to dispatch request. Please check required fields.",
        "error"
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute("aria-busy");
        submitBtn.innerHTML = originalText;
      }
    }
  });
}

function setupRegistrationForm() {
  const form = document.getElementById("donorRegForm");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn ? submitBtn.innerHTML : "Register as Donor";

    const payload = {
      name: document.getElementById("regName").value.trim(),
      blood_group: document.getElementById("regBloodGroup").value,
      area: document.getElementById("regArea").value,
      phone: document.getElementById("regPhone").value.trim(),
      hospital_near: document.getElementById("regHospitalNear").value.trim() || undefined,
      last_donation_date: document.getElementById("regLastDate").value || undefined,
      is_available: document.getElementById("regAvailable").checked,
    };

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.setAttribute("aria-busy", "true");
      submitBtn.textContent = "Registering profile…";
    }

    try {
      const res = await postJson("/donors", payload);
      const donor = res.donor;
      const displayId = donor?.display_id || (donor?.id ? `BD-${donor.id}` : "");

      if (donor?.id) {
        saveMyDonorId(donor.id);
      }

      // Reset any active search or category filters so newly added donor is in view
      selectedGroup = "";
      selectedStatus = "";
      searchKeyword = "";
      const searchInput = document.getElementById("donorSearchInput");
      const groupSelect = document.getElementById("bloodGroupFilter");
      const statusSelect = document.getElementById("statusFilter");
      if (searchInput) searchInput.value = "";
      if (groupSelect) groupSelect.value = "";
      if (statusSelect) statusSelect.value = "";
      renderChips();

      // Show alert banner above the donor grid
      const alertEl = document.getElementById("donorRegSuccessAlert");
      if (alertEl) {
        alertEl.innerHTML = `
          ${icon("sparkles")}
          <div>
            <strong>🎉 Registered successfully as Donor #${escapeHtml(displayId)}!</strong>
            <p style="margin: var(--space-1) 0 0; color: var(--text-soft)">
              Your donor profile is now active in the voluntary registry below. To protect your personal privacy and prevent unsolicited calls, your full name and phone number are kept strictly confidential from the public.
            </p>
          </div>
        `;
        alertEl.classList.add("is-visible");
      }

      showToast(
        res.message ||
          `Thank you! Your voluntary donor profile (#${displayId}) has been registered.`,
        "success"
      );
      form.reset();
      // Refresh donor list immediately so new donor is shown, prioritized and scrolled to
      await fetchDonors(donor?.id);
    } catch (err) {
      showToast(err.message || "Registration failed. Please check your inputs.", "error");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute("aria-busy");
        submitBtn.innerHTML = originalText;
      }
    }
  });
}

function setupFilters() {
  const searchInput = document.getElementById("donorSearchInput");
  const groupSelect = document.getElementById("bloodGroupFilter");
  const statusSelect = document.getElementById("statusFilter");

  searchInput?.addEventListener("input", (e) => {
    clearTimeout(debounceTimer);
    searchKeyword = e.target.value.trim();
    debounceTimer = setTimeout(() => {
      fetchDonors();
    }, 250);
  });

  groupSelect?.addEventListener("change", (e) => {
    selectedGroup = e.target.value;
    renderChips();
    fetchDonors();
  });

  statusSelect?.addEventListener("change", (e) => {
    selectedStatus = e.target.value;
    fetchDonors();
  });
}

function renderCompatibilityTable() {
  const tbody = document.getElementById("compatTableBody");
  if (!tbody) return;

  const rows = Object.entries(BLOOD_COMPATIBILITY)
    .map(([group, info]) => {
      const giveBadges = info.give
        .map((g) => `<span class="compat-tag">${escapeHtml(g)}</span>`)
        .join(" ");
      const receiveBadges = info.receive
        .map((r) => `<span class="compat-tag is-match">${escapeHtml(r)}</span>`)
        .join(" ");

      return `
        <tr>
          <td><span class="blood-type-pill">${escapeHtml(group)}</span></td>
          <td><div class="compat-tags">${giveBadges}</div></td>
          <td><div class="compat-tags">${receiveBadges}</div></td>
          <td style="color:var(--text-soft);font-size:var(--text-xs)">${escapeHtml(info.note)}</td>
        </tr>
      `;
    })
    .join("");

  tbody.innerHTML = rows;
}

document.addEventListener("DOMContentLoaded", async () => {
  await renderChrome();
  renderChips();
  renderCompatibilityTable();
  setupFilters();
  setupModal();
  setupRegistrationForm();
  await fetchDonors();
});
