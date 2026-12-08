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

const BENGALI_DIGITS = [
  "\u09e6",
  "\u09e7",
  "\u09e8",
  "\u09e9",
  "\u09ea",
  "\u09eb",
  "\u09ec",
  "\u09ed",
  "\u09ee",
  "\u09ef",
];

/* Latin digits read as half-translated inside Bangla text. This rewrites the
   characters rather than reformatting, so an already-formatted string survives
   intact: "\u09f31,500" becomes "\u09f3\u09e7,\u09eb\u09e6\u09e6" with its currency mark and comma in place. */
export function localizeNumber(value) {
  const text = String(value);
  if (currentLanguage() !== "bn") return text;
  return text.replace(/[0-9]/g, (digit) => BENGALI_DIGITS[Number(digit)]);
}

/* The locale for Intl / toLocaleDateString, taken from the language BUTTON
   rather than the browser. Passing undefined means "the browser's own", which
   would give someone on an English Windows install English weekday names in
   the middle of an otherwise Bangla page. */
export function locale() {
  return currentLanguage() === "bn" ? "bn-BD" : undefined;
}

/** Bangla for `key` when Bangla is on, and `english` in every other case.
 *
 * `vars` fills {name} placeholders, and every value goes through
 * localizeNumber on the way in. Counts are given as separate singular and
 * plural KEYS rather than built with a ternary, because "doctor"/"doctors"
 * has no equivalent in Bengali - the noun does not change - and a language
 * that pluralises differently cannot be served by splicing an "s". */
export function t(key, english, vars) {
  const dictionary = DICTIONARIES[currentLanguage()];
  let text = (dictionary && dictionary[key]) || english;

  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(localizeNumber(value));
    }
  }
  return text;
}

/* A specialty as the patient should read it. The English name stored in the
   database is the fallback, so an unmapped specialty degrades rather than
   disappearing. Takes either a {slug, name} object or a bare slug. */
export function specialtyName(specialty, fallback) {
  if (!specialty) return fallback || "";
  const slug = typeof specialty === "string" ? specialty : specialty.slug;
  const english = typeof specialty === "string" ? fallback : specialty.name;
  return t(`specialty.${slug}`, english || fallback || "");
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
    "https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;500;600;700&display=swap";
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

  /* Placeholders are an attribute, not text, so they need their own pass. */
  for (const element of document.querySelectorAll("[data-i18n-placeholder]")) {
    if (!element.dataset.i18nPlaceholderEn) {
      element.dataset.i18nPlaceholderEn = element.getAttribute("placeholder") || "";
    }
    element.setAttribute(
      "placeholder",
      t(element.getAttribute("data-i18n-placeholder"), element.dataset.i18nPlaceholderEn)
    );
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
