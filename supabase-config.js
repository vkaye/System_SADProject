/* ==========================================================
   supabase-config.js
   Load this on every page after the Supabase CDN
   and before app.js:

   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
   <script src="supabase-config.js"></script>
   <script src="app.js"></script>
   ========================================================== */

const SUPABASE_URL      = "https://zkzyqyqogkwikmmfsfaq.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprenlxeXFvZ2t3aWttbWZzZmFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxNDgwNjEsImV4cCI6MjEwNzcyNDA2MX0.hbYcbXBBezVWFt80HJY-8FY-HlgX2xCIBa5l3NCiFn0";
// Use only the public anon key here. Never expose the service_role key.

// Usernames are mapped to email addresses in the format username@sehh.local.
// Keep this value in sync with EMAIL_DOMAIN in the Edge Function.
const EMAIL_DOMAIN = "sehh.local";

if (!window.supabase) {
  throw new Error("Supabase library failed to load. Check your internet connection.");
}

// Storage key used by Supabase to persist the browser session.
const SUPABASE_AUTH_KEY = "sb-" + new URL(SUPABASE_URL).hostname.split(".")[0] + "-auth-token";

// The "sb" prefix avoids a naming conflict with the Supabase CDN global.
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Returns the email as username@sehh.local for Supabase Auth.
function usernameToEmail(username) {
  return String(username).trim().toLowerCase() + "@" + EMAIL_DOMAIN;
}

/* Cache profile details for quick display.
   This is not a security boundary; access is protected by the Supabase
   session and database RLS policies. */
function cacheProfile(p) {
  sessionStorage.setItem("inventoryUser", JSON.stringify({
    id:       p.id,
    username: p.username,
    name:     p.full_name || p.username,
    role:     p.role
  }));
}

/* LOGOUT — clear the local session immediately, revoke the token in the
   background, then redirect to the login page. */
async function appLogout() {
  if (typeof SEHH_LEAVING !== "undefined") SEHH_LEAVING = true;   // pigilan ang ibang redirect habang nag-lologout

  // Show immediate feedback while the login page loads.
  try {
    if (!document.getElementById("logoutOverlay")) {
      const o = document.createElement("div");
      o.id = "logoutOverlay";
      o.style.cssText = "position:fixed;inset:0;z-index:100000;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-family:Poppins,Arial,sans-serif;color:#087a3d;font-size:15px;font-weight:500;";
      o.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="font-size:26px;"></i><span>Logging out...</span>';
      (document.body || document.documentElement).appendChild(o);
    }
  } catch (_) {}

  let token = null;
  try {
    const raw = localStorage.getItem(SUPABASE_AUTH_KEY);
    if (raw) token = JSON.parse(raw).access_token || null;
  } catch (_) {}

  try { localStorage.removeItem(SUPABASE_AUTH_KEY); } catch (_) {}
  sessionStorage.removeItem("inventoryUser");

  if (token) {
    try {
      fetch(SUPABASE_URL + "/auth/v1/logout", {
        method: "POST",
        keepalive: true,
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": "Bearer " + token,
          "Content-Type": "application/json"
        }
      }).catch(function () {});
    } catch (_) {}
  }

  window.location.replace("login.html");
  // Fallback in case the browser does not complete the redirect.
  setTimeout(function () { window.location.href = "login.html"; }, 2000);
}

/* Shared logout confirmation dialog used on every page.
   Confirming logs the user out and redirects to the login page. */
function showLogoutDialog() {
  if (document.getElementById("logoutDialog")) return;

  const overlay = document.createElement("div");
  overlay.id = "logoutDialog";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(15,23,20,.5);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .15s ease;";
  overlay.innerHTML =
    '<div id="logoutDialogCard" style="background:#fff;border-radius:14px;width:min(380px,calc(100% - 32px));padding:26px 24px 20px;box-shadow:0 18px 50px rgba(0,0,0,.28);transform:translateY(8px) scale(.98);transition:transform .15s ease;font-family:Poppins,Arial,sans-serif;text-align:center;">' +
      '<div style="width:52px;height:52px;margin:0 auto 14px;border-radius:50%;background:#e9f6ee;color:#087a3d;display:flex;align-items:center;justify-content:center;font-size:20px;"><i class="fa-solid fa-right-from-bracket"></i></div>' +
      '<h3 style="margin:0 0 6px;font-size:17px;color:#1d2327;font-weight:600;">Log out?</h3>' +
      '<p style="margin:0 0 20px;font-size:13.5px;color:#666;">Are you sure you want to log out of your account?</p>' +
      '<div style="display:flex;gap:10px;">' +
        '<button id="logoutCancelBtn" type="button" style="flex:1;height:42px;border:0;border-radius:8px;background:#eef1ef;color:#444;font-family:inherit;font-size:14px;cursor:pointer;">Cancel</button>' +
        '<button id="logoutOkBtn" type="button" style="flex:1;height:42px;border:0;border-radius:8px;background:#087a3d;color:#fff;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;">Log out</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  const card = overlay.querySelector("#logoutDialogCard");
  const okBtn = overlay.querySelector("#logoutOkBtn");
  const cancelBtn = overlay.querySelector("#logoutCancelBtn");
  let busy = false;

  requestAnimationFrame(function () {
    overlay.style.opacity = "1";
    card.style.transform = "none";
  });
  okBtn.focus();

  function close() {
    document.removeEventListener("keydown", onKey);
    overlay.style.opacity = "0";
    setTimeout(function () { overlay.remove(); }, 150);
  }
  function confirmLogout() {
    if (busy) return;
    busy = true;
    document.removeEventListener("keydown", onKey);
    appLogout();                       // diretso sa login page
  }
  function onKey(e) {
    if (e.key === "Escape") close();
    else if (e.key === "Enter") confirmLogout();
  }

  okBtn.addEventListener("click", confirmLogout);
  cancelBtn.addEventListener("click", close);
  overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
  document.addEventListener("keydown", onKey);
}

/* Preload login-page assets to make the post-logout redirect faster. */
(function () {
  if (/(login|index)\.html$|\/$/.test(location.pathname)) return;
  window.addEventListener("load", function () {
    ["login.html", "style.css", "images/hospital-bg.png", "images/hospital-logo.png"].forEach(function (href) {
      const l = document.createElement("link");
      l.rel = "prefetch";
      l.href = href;
      document.head.appendChild(l);
    });
  });
})();

// Prevent the browser Back button from restoring a protected page after logout.
window.addEventListener("pageshow", function (e) {
  const onPublicPage = /(login|index)\.html$|\/$/.test(location.pathname);
  if (e.persisted && !onPublicPage && !sessionStorage.getItem("inventoryUser")) {
    location.replace("login.html");
  }
});

// Keep pages with their own logout() handler compatible with appLogout().
function logout() { return appLogout(); }

/* For page-specific logout handlers that only remove inventoryUser,
   also clear the Supabase token so the next login does not restore the
   previous session. Avoid calling signOut here to prevent a redirect loop. */
(function () {
  const authKey = SUPABASE_AUTH_KEY;
  const nativeRemove = Storage.prototype.removeItem;
  Storage.prototype.removeItem = function (key) {
    if (this === window.sessionStorage && key === "inventoryUser") {
      try { nativeRemove.call(window.localStorage, authKey); } catch (_) {}
    }
    return nativeRemove.apply(this, arguments);
  };
})();

/* Apply the signed-in user's profile photo without sharing it across accounts. */
function applyAvatar(profile) {
  const src = profile && profile.avatar;
  document.querySelectorAll(".profile-picture").forEach(function (el) {
    const img = el.querySelector("img.avatar-img");
    if (src) {
      let pic = img;
      if (!pic) {
        el.innerHTML = "";
        pic = document.createElement("img");
        pic.className = "avatar-img";
        pic.alt = "";
        pic.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;";
        el.appendChild(pic);
      }
      pic.src = src;
      el.style.overflow = "hidden";
    } else if (img) {
      el.innerHTML = '<i class="fa-solid fa-user"></i>';
    }
  });
}

/* Call on every protected page.
   Redirects missing sessions and inactive accounts to login, and redirects
   users outside allowedRoles when that optional argument is provided.
   Returns the profile when authorized, or null after a redirect. */
// All roles use the dashboard as their post-login landing page.
function homePageFor(role) {
  return "dashboard.html";
}

async function ensureAuth(allowedRoles) {
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { await appLogout(); return null; }

    const { data: profile, error } = await sb
      .from("profiles").select("*").eq("id", session.user.id).single();

    if (error || !profile || profile.status !== "Active") {
      await appLogout();
      return null;
    }

    cacheProfile(profile);
    applyAvatar(profile);
    await loadAppSettings();

    if (allowedRoles && !allowedRoles.includes(profile.role)) {
      window.location.href = homePageFor(profile.role);
      return null;
    }
    return profile;
  } catch (err) {
    console.error("Auth check failed:", err);
    await appLogout();
    return null;
  }
}

// Redirect this tab to login when the user signs out in another tab.
// The guard prevents duplicate redirects and does not call signOut.
let SEHH_LEAVING = false;
function leaveToLogin() {
  if (SEHH_LEAVING) return;
  SEHH_LEAVING = true;
  window.location.replace("login.html");
}
sb.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT" && !/login\.html$/.test(location.pathname)) {
    leaveToLogin();
  }
});


/* ==========================================================
   SHARED HELPERS (inventory pages)
   ========================================================== */
// Load the shared mobile styles on protected pages.
(function () {
  if (document.querySelector && document.querySelector('link[href="Mobile.css"], link[href="mobile.css"]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "Mobile.css";
  const attach = function () {
    const host = document.head || document.documentElement;
    if (host) host.appendChild(link);
    else document.addEventListener("DOMContentLoaded", attach, { once: true });
  };
  attach();
})();

/* ==========================================================
   APP SETTINGS (shared across users; loaded from the app_settings table)
   ========================================================== */
const DEFAULT_SETTINGS = {
  minimumStock: 100, lowStockAlert: true,
  criticalDays: 7, expirationDays: 30, blockExpired: true, expirationNotification: true,
  barcodeEnabled: true, scanSound: true, scanVibration: true, autoUpdate: true, barcodeType: "CODE128",
  notifyLowStock: true, notifyOutStock: true, notifyExpiration: true, notifyDelivery: true,
  hospitalName: "Sta. Elena District Hospital",
  systemName: "Digital Inventory Management System",
  department: "Supply / Inventory",
  paperSize: "A4", dateFormat: "long"
};
let APP_SETTINGS = Object.assign({}, DEFAULT_SETTINGS);

function applySettingsObject(data) {
  APP_SETTINGS = Object.assign({}, DEFAULT_SETTINGS, data || {});
}

// Use cached settings immediately while fresh data is loading.
try {
  const cached = sessionStorage.getItem("sehhSettings");
  if (cached) applySettingsObject(JSON.parse(cached));
} catch (_) {}

const expiringDays = () => Number(APP_SETTINGS.expirationDays) || 30;
const criticalDays = () => Number(APP_SETTINGS.criticalDays) || 7;

// Hospital name displayed in the header on every page.
function applyBranding() {
  document.querySelectorAll(".hospital-title h1").forEach(el => { el.textContent = APP_SETTINGS.hospitalName; });
  document.querySelectorAll(".hospital-title p").forEach(el => { el.textContent = APP_SETTINGS.systemName; });
  if (document.title.includes(DEFAULT_SETTINGS.hospitalName)) {
    document.title = document.title.replace(DEFAULT_SETTINGS.hospitalName, APP_SETTINGS.hospitalName);
  }
}

async function loadAppSettings() {
  try {
    const { data, error } = await sb.from("app_settings").select("data").eq("id", 1).maybeSingle();
    if (!error && data) {
      applySettingsObject(data.data);
      sessionStorage.setItem("sehhSettings", JSON.stringify(data.data || {}));
    }
  } catch (err) { console.warn("Settings not loaded, using defaults.", err); }
  applyBranding();
  return APP_SETTINGS;
}


function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[ch]));
}

// Returns days from today for YYYY-MM-DD; negative means expired, and null means no date.
function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const exp = new Date(dateStr + "T00:00:00");
  return Math.round((exp - today) / 86400000);
}

function pad2(n) { return String(n).padStart(2, "0"); }

// Format the date according to the long, numeric, or ISO setting.
function fmtDate(d, long) {
  const f = APP_SETTINGS.dateFormat;
  if (f === "numeric") return pad2(d.getMonth() + 1) + "/" + pad2(d.getDate()) + "/" + d.getFullYear();
  if (f === "iso")     return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  return d.toLocaleDateString("en-US",
    { month: long ? "long" : "short", day: long ? "numeric" : "2-digit", year: "numeric" });
}

function formatDate(dateStr, long) {
  if (!dateStr) return "—";
  return fmtDate(new Date(dateStr + "T00:00:00"), long);
}

function formatDateTime(iso) {
  const d = new Date(iso);
  return {
    date: fmtDate(d, false),
    time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
  };
}

/* Shared inventory status logic for every page.
   tone: green | yellow | red; css: class used by inventory.html. */
function itemStatus(it) {
  const qty  = Number(it.quantity) || 0;
  const days = daysUntil(it.expiration_date);
  if (qty === 0)                  return { label: "Out of Stock", tone: "red", css: "out-stock" };
  if (days !== null && days < 0)  return { label: "Expired",      tone: "red", css: "out-stock" };
  if (days !== null && days <= expiringDays()) {
    const critical = days <= criticalDays();   // "Critical Expiration Alert" setting
    return { label: "Expiring Soon", tone: critical ? "red" : "yellow", css: "expiring", critical };
  }
  if (qty < (Number(it.reorder_level) || 0)) return { label: "Low Stock", tone: "yellow", css: "low-stock" };
  return { label: "In Stock", tone: "green", css: "in-stock" };
}

async function fetchInventory() {
  const { data, error } = await sb.from("inventory_items")
    .select("*").order("item_name", { ascending: true });
  if (error) throw error;
  return data || [];
}

// Match the database RLS policy: only inventory managers can edit inventory.
function canWriteInventory(profile) {
  return profile && profile.role === "inventory_manager";
}