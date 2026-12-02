/* Shared site chrome. Rendered from one module so the header and footer
   cannot drift between pages, which is what happened in the prototype. */

import { apiFetch, getJson, escapeHtml } from "../api.js";
import { icon } from "../icons.js";

/* Navigation is described as sections rather than a flat list, so the header
   stays small as modules land. Each section also has an owner on the team,
   which is why these groupings hold together: Consult is the core platform,
   My Health is the prescription and medication work, Emergency is blood
   donation and ambulance.

   Home is not listed - the brand mark links there, which frees a slot. */

const SECTIONS = [
  {
    label: "Consult",
    children: [
      { href: "assistant.html", label: "Assistant" },
      { href: "doctors.html", label: "Doctors" },
      {
        href: "appointments.html",
        label: "Appointments",
        roles: ["patient", "doctor", "provider", "admin"],
      },
    ],
  },
  {
    label: "My Health",
    children: [
      { href: "ocr.html", label: "Prescription", roles: ["patient"] },
      { href: "medications.html", label: "Medications", roles: ["patient"] },
      {
        href: "notifications.html",
        label: "Notifications",
        roles: ["patient", "doctor", "provider", "admin"],
      },
    ],
  },
  {
    label: "Emergency",
    children: [
      { href: "blood-donors.html", label: "Blood donors" },
      // ambulance.html joins here and the section starts showing a sub-nav.
    ],
  },
];

/* These belong to who you are, not to a topic, so they sit beside the
   sections instead of being forced into one. */
const STANDALONE = [
  { href: "doctor-dashboard.html", label: "Practice", roles: ["doctor"] },
  { href: "admin.html", label: "Admin", roles: ["admin"] },
];

/** Where a user belongs immediately after signing in. */
export function homeFor(user) {
  if (user?.role === "admin") return "admin.html";
  if (user?.role === "doctor") return "doctor-dashboard.html";
  return "doctors.html";
}

function allows(item, user) {
  return !item.roles || item.roles.includes(user?.role);
}

/* A section earns its own heading only when more than one of its pages can
   actually be reached. Exactly one reachable page renders as a plain link;
   none disappears entirely.

   That single rule covers two different situations without special-casing
   either: a module nobody has built yet (Emergency holds only blood donors
   until ambulance.html exists) and a role that can see none of a section's
   pages (a doctor has no business in My Health, so it is not shown empty). */
function navigationFor(user) {
  const items = [];

  for (const section of SECTIONS) {
    const children = section.children.filter((child) => allows(child, user));
    if (children.length === 0) continue;
    if (children.length === 1) {
      items.push({ ...children[0], children: [] });
    } else {
      items.push({ label: section.label, href: children[0].href, children });
    }
  }

  for (const item of STANDALONE) {
    if (allows(item, user)) items.push({ ...item, children: [] });
  }

  return items;
}

let cachedUser;

/** Resolve the signed-in user once per page load. */
export async function loadCurrentUser() {
  if (cachedUser !== undefined) return cachedUser;
  try {
    const data = await getJson("/me");
    cachedUser = data.authenticated ? data.user : null;
  } catch {
    cachedUser = null;
  }
  return cachedUser;
}

export async function logout() {
  try {
    await apiFetch("/logout", { method: "POST" });
  } finally {
    window.location.href = "index.html";
  }
}

const HONORIFICS = /^(?:(?:Dr|Prof|Mr|Mrs|Ms|Md)\.?\s+)+/i;

function initials(name) {
  const parts = String(name || "")
    .replace(HONORIFICS, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "CS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function actionsMarkup(user) {
  if (!user) {
    return `
      <a class="btn btn-ghost btn-sm" href="login.html">Sign in</a>
      <a class="btn btn-primary btn-sm" href="register.html">Create account</a>`;
  }
  /* The bell is shown to everyone signed in. Booking only requires a login,
     so a doctor or an administrator can book, pay, and be sent the
     confirmation - and until now had no way to reach it. The inbox itself is
     scoped to the signed-in user by the API, which is the part that matters. */
  return `
    <a class="btn btn-ghost btn-sm" href="notifications.html" aria-label="Notifications">
      ${icon("bell")} <span id="navNotificationCount" aria-live="polite"></span>
    </a>
    <span class="user-chip">
      <span class="avatar">${escapeHtml(initials(user.name))}</span>
      <span>${escapeHtml(user.name)}</span>
    </span>
    <button class="btn btn-ghost btn-sm" type="button" id="navLogout">Sign out</button>`;
}

/* The theme control is rendered here rather than inside actionsMarkup,
   because that returns early for a signed-out visitor and the theme is
   everybody's. Only the glyph for the CURRENT theme is drawn, so no CSS is
   needed to hide the other one. */
function paintThemeButton() {
  const button = document.getElementById("themeToggle");
  if (!button || !window.CareSphereTheme) return;

  const dark = window.CareSphereTheme.isDark();
  const label = dark ? "Switch to the light theme" : "Switch to the dark theme";

  button.innerHTML = `${icon(dark ? "moon" : "sun")}<span class="visually-hidden">${label}</span>`;
  button.setAttribute("aria-label", label);
}

export async function renderChrome() {
  const header = document.getElementById("siteHeader");
  const footer = document.getElementById("siteFooter");
  const current = window.location.pathname.split("/").pop() || "index.html";

  if (header) {
    header.className = "site-header";
    header.innerHTML = `
      <div class="container nav">
        <a class="brand" href="index.html">
          <span class="brand-mark">${icon("logo")}</span>
          CareSphere
        </a>
        <button class="nav-toggle" type="button" id="navToggle"
                aria-expanded="false" aria-controls="navDrawer" aria-label="Toggle navigation">
          ${icon("menu")}
        </button>
        <div class="nav-drawer" id="navDrawer">
          <ul class="nav-links" id="navLinkList"></ul>
          <div class="nav-actions" id="navActions"></div>
        </div>
      </div>
      <div class="nav-sub" id="navSub" hidden></div>`;

    const toggle = document.getElementById("navToggle");
    const links = document.getElementById("navDrawer");
    toggle?.addEventListener("click", () => {
      const open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  if (footer) {
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a class="brand" href="index.html">
              <span class="brand-mark">${icon("logo")}</span> CareSphere
            </a>
            <p style="margin-top:var(--space-3);max-width:36ch">
              Smart healthcare through AI. Find the right specialist, book with
              confidence, and keep your health information in one place.
            </p>
          </div>
        </div>
        <p class="footer-note">
          CareSphere does not provide medical diagnosis. In an emergency, contact
          local emergency services or go to the nearest emergency department.
          Doctor records shown here are placeholder data for academic demonstration.
        </p>
      </div>`;
  }

  const user = await loadCurrentUser();

  const linkList = document.getElementById("navLinkList");
  const subRow = document.getElementById("navSub");

  if (linkList) {
    const items = navigationFor(user);

    /* The open section is the one holding the current page. Only the page
       itself gets aria-current; the section heading is not a page, so it is
       marked with a class instead of claiming to be one. */
    const openSection = items.find((item) => item.children.some((child) => child.href === current));

    linkList.innerHTML = items
      .map((item) => {
        let attrs = "";
        if (item.children.length === 0 && item.href === current) {
          attrs = ' aria-current="page"';
        } else if (item === openSection) {
          attrs = ' class="is-open"';
        }
        return `<li><a href="${item.href}"${attrs}>${item.label}</a></li>`;
      })
      .join("");

    if (subRow) {
      subRow.hidden = !openSection;
      subRow.innerHTML = openSection
        ? `<div class="container">
            <ul class="nav-sub-links">
              ${openSection.children
                .map(
                  (child) =>
                    `<li><a href="${child.href}"${
                      child.href === current ? ' aria-current="page"' : ""
                    }>${child.label}</a></li>`
                )
                .join("")}
            </ul>
          </div>`
        : "";
    }
  }

  const actions = document.getElementById("navActions");
  if (actions) {
    actions.innerHTML =
      `<button class="btn btn-ghost btn-sm" type="button" id="themeToggle"></button>` +
      actionsMarkup(user);

    paintThemeButton();
    document.getElementById("themeToggle")?.addEventListener("click", () => {
      window.CareSphereTheme?.toggle();
      paintThemeButton();
    });

    /* While nobody has picked a side, the OS decides - so the glyph has to
       follow it changing underneath us. */
    window
      .matchMedia?.("(prefers-color-scheme: dark)")
      .addEventListener("change", paintThemeButton);

    document.getElementById("navLogout")?.addEventListener("click", logout);
    if (user) {
      getJson("/notifications")
        .then((data) => {
          const count = document.getElementById("navNotificationCount");
          if (count) count.textContent = data.unread_count ? String(data.unread_count) : "";
        })
        .catch(() => {});
    }
  }
  return user;
}
