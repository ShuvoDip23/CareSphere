import { getJson, escapeHtml } from "../api.js";
import { icon, specialtyIcon } from "../icons.js";
import { renderChrome } from "../ui/nav.js?v=2";

function tile(specialty) {
  return `
    <a class="specialty-tile" href="doctors.html?specialty=${encodeURIComponent(specialty.slug)}">
      <span class="tile-icon">${specialtyIcon(specialty.slug)}</span>
      <strong>${escapeHtml(specialty.name)}</strong>
      <span>${specialty.doctor_count} doctor${specialty.doctor_count === 1 ? "" : "s"} available</span>
    </a>`;
}

async function loadSpecialties() {
  const target = document.getElementById("specialtyGrid");
  if (!target) return;
  try {
    const specialties = await getJson("/specialties");
    if (!specialties.length) {
      target.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          ${icon("inbox")}
          <h3>No specialties yet</h3>
          <p>Run <code>flask --app wsgi seed</code> in the backend folder to load demo data.</p>
        </div>`;
      return;
    }
    target.innerHTML = specialties.map(tile).join("");
  } catch {
    const isFile = window.location.protocol === "file:";
    target.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        ${icon("shield")}
        <h3>Cannot reach the API</h3>
        <p>${
          isFile
            ? "You are opening this page directly as a file. Start a local server with <code>python3 -m http.server 5500 --directory frontend</code> and open <code>http://127.0.0.1:5500</code>."
            : "Start the backend with <code>flask --app wsgi run --port 5000</code> and reload."
        }</p>
      </div>`;
  }
}

// Pointer parallax on the hero heart. Pointer-only: on a touch screen there is
// no hover position to follow, and the CSS float animation carries it alone.
// The handler never touches layout - it only writes four custom properties,
// and one rAF frame is in flight at a time so a fast mouse cannot queue up.
function heroParallax() {
  const stage = document.getElementById("heroVisual");
  const heart = document.getElementById("heroHeart");
  if (!stage || !heart) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let frame = 0;
  let nx = 0;
  let ny = 0;

  function write() {
    frame = 0;
    // The rotation is the larger effect; the translation is a tenth of it, just
    // enough that the mass feels like it has somewhere to be.
    heart.style.setProperty("--px", `${(nx * 13).toFixed(2)}deg`);
    heart.style.setProperty("--py", `${(-ny * 9).toFixed(2)}deg`);
    heart.style.setProperty("--tx", `${(nx * 16).toFixed(1)}px`);
    heart.style.setProperty("--ty", `${(ny * 12).toFixed(1)}px`);
  }

  stage.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const box = stage.getBoundingClientRect();
    nx = (event.clientX - box.left) / box.width - 0.5;
    ny = (event.clientY - box.top) / box.height - 0.5;
    if (!frame) frame = requestAnimationFrame(write);
  });

  stage.addEventListener("pointerleave", () => {
    nx = 0;
    ny = 0;
    if (!frame) frame = requestAnimationFrame(write);
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await renderChrome();
  loadSpecialties();
  heroParallax();
});
