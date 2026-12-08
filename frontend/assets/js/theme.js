/* The light/dark choice, applied before the first paint.
 *
 * This is a blocking classic script in <head>, not a module, and that is the
 * whole point: modules are deferred, so a module would let the page paint in
 * the default theme and then flip it - a visible flash on every navigation.
 * Keep this file small, because it blocks rendering.
 *
 * tokens.css already defines the dark palette three ways: under
 * prefers-color-scheme, guarded with :root:not([data-theme="light"]), and
 * again under [data-theme="dark"]. Those last two exist so a manual choice can
 * override the operating system in either direction, so all this has to do is
 * set the attribute.
 *
 * Dark is the brand, so no attribute means DARK - not "whatever the operating
 * system prefers". A neutral app follows the OS; a product with a dark identity
 * does not, or half its visitors never see the design that was made for them.
 * Only the header control moves away from it, by setting data-theme="light".
 */
(function () {
  "use strict";

  var KEY = "caresphere-theme";
  var root = document.documentElement;

  function stored() {
    try {
      var value = window.localStorage.getItem(KEY);
      return value === "dark" || value === "light" ? value : null;
    } catch {
      // A private window, or site data blocked. Fall back to the OS.
      return null;
    }
  }

  function apply(choice) {
    // Only "light" needs an attribute; dark is what the stylesheet already is.
    if (choice === "light") root.setAttribute("data-theme", "light");
    else root.removeAttribute("data-theme");
  }

  apply(stored());

  /* A global, because a blocking classic script cannot export to the modules
     that need it. One namespace, two functions. */
  window.CareSphereTheme = {
    /** The theme actually on screen. Dark unless light was chosen. */
    isDark: function () {
      return root.getAttribute("data-theme") !== "light";
    },

    /** Flips away from whatever is on screen, and remembers it. */
    toggle: function () {
      var next = this.isDark() ? "light" : "dark";
      apply(next);
      try {
        window.localStorage.setItem(KEY, next);
      } catch {
        // The choice still holds for this page load; it just will not persist.
      }
      return next;
    },
  };
})();
