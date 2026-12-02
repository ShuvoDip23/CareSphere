/* Language switching for the shared chrome and the home page.
 *
 * Only Bangla is stored as data; English is the fallback, so there is exactly
 * one copy of it and an untranslated key degrades to English rather than to an
 * empty element.
 *
 * Known limitation: text is translated after the module loads, so a page shown
 * in Bangla paints in English for a moment first. The theme avoids this with a
 * blocking script, but text cannot - the dictionary has to arrive before
 * anything can be replaced. Rendering each language at build time is the real
 * fix, and would help the payload besides.
 */

import { bn } from "./i18n/bn.js";

const KEY = "caresphere-lang";
const DICTIONARIES = { bn };

export function currentLanguage() {
  try {
    return window.localStorage.getItem(KEY) === "bn" ? "bn" : "en";
  } catch {
    return "en";
  }
}

/** Bangla for `key` when Bangla is on, and `english` in every other case. */
export function t(key, english) {
  const dictionary = DICTIONARIES[currentLanguage()];
  return (dictionary && dictionary[key]) || english;
}

let fontRequested = false;

/* Inter carries no Bengali glyphs at all. The face is fetched the first time
   Bangla is actually shown, so a visitor who stays in English never pays the
   download - which matters on the connections this project is aimed at. */
function loadBengaliFont() {
  if (fontRequested) return;
  fontRequested = true;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap";
  document.head.appendChild(link);
}

/** Replaces the text of every [data-i18n] element in the document. */
export function applyLanguage() {
  const language = currentLanguage();
  document.documentElement.setAttribute("lang", language);
  if (language === "bn") loadBengaliFont();

  for (const element of document.querySelectorAll("[data-i18n]")) {
    /* The element's own text IS the English source, captured once before it is
       first overwritten, so switching back needs no second dictionary. */
    if (!element.dataset.i18nEn) {
      element.dataset.i18nEn = element.textContent.trim();
    }
    element.textContent = t(element.getAttribute("data-i18n"), element.dataset.i18nEn);
  }
}

/* Switching reloads rather than re-rendering. Every page builds its own
   content from the API after load - doctor cards, schedules, donor lists - and
   none of that is translated yet. A reload keeps one code path and avoids
   requiring each page module to re-run a translation pass, which would be a
   coordination problem across three people's modules. */
export function setLanguage(language) {
  try {
    window.localStorage.setItem(KEY, language);
  } catch {
    /* Nothing to do: without storage the choice cannot survive the reload. */
  }
  window.location.reload();
}
