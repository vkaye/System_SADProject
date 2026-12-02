/**
 * access-control.js
 * Runs on every authenticated page (loaded in <head>).
 * This provides UI-level access control only. Real security is enforced by
 * the Supabase session and database RLS policies (see ensureAuth() in
 * supabase-config.js).
 *
 * Responsibilities:
 *  1. Redirect unauthenticated visitors to login.html
 *  2. Redirect non-admin users away from admin-only pages
 *  3. Hide the Users sidebar link for inventory_manager on every page
 *
 * Role rules:
 *  admin             → all pages visible; Users link shown
 *  inventory_manager → user.html blocked; Users link hidden on every page
 */

(function () {
  "use strict";

  // Public pages — skip all checks
  var PUBLIC_PAGES = ["login.html", "index.html", "index (1).html"];

  // Pages only admin may open
  var ADMIN_ONLY_PAGES = ["user.html"];

  function currentPage() {
    var parts = window.location.pathname.split("/");
    return decodeURIComponent(parts[parts.length - 1]) || "index.html";
  }

  function getSession() {
    try {
      var raw = sessionStorage.getItem("inventoryUser");
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  var page    = currentPage();
  var session = getSession();

  /* ---- 1. Allow public pages through ---- */
  for (var i = 0; i < PUBLIC_PAGES.length; i++) {
    if (page === PUBLIC_PAGES[i]) return;
  }

  /* ---- 2. Not logged in → login ---- */
  if (!session) {
    window.location.replace("login.html");
    return;
  }

  /* ---- 3. Redirect non-admin users from admin-only pages ---- */
  if (session.role !== "admin") {
    for (var j = 0; j < ADMIN_ONLY_PAGES.length; j++) {
      if (page === ADMIN_ONLY_PAGES[j]) {
        window.location.replace("dashboard.html");
        return;
      }
    }
  }

  /* ---- 4. Hide the Users link from non-admin users ----
     Hide it before the page renders, then remove it from the document. */
  if (session.role !== "admin") {
    var hide = document.createElement("style");
    hide.textContent = ".admin-users-link{display:none !important;}";
    document.head.appendChild(hide);

    document.addEventListener("DOMContentLoaded", function () {
      document.querySelectorAll(".admin-users-link").forEach(function (el) {
        el.remove();
      });
    });
  }

})();
