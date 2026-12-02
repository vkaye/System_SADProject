/* ==================================================
   settings.js — Shared Settings (Supabase: app_settings)

   Requires supabase-config.js to be loaded first.
   Administrators and inventory managers can save changes.
   Only Inventory Managers can modify inventory.
================================================== */

const SETTING_FIELDS = {
    // Field ID                 : "checkbox" | "value"
    minimumStockFast:        "value",
    minimumStockSlow:        "value",
    movementDays:            "value",
    lowStockAlert:           "checkbox",
    criticalDays:            "value",
    expirationDays:          "value",
    blockExpired:            "checkbox",
    expirationNotification:  "checkbox",
    barcodeEnabled:          "checkbox",
    scanSound:               "checkbox",
    scanVibration:           "checkbox",
    autoUpdate:              "checkbox",
    barcodeType:             "value",
    notifyLowStock:          "checkbox",
    notifyOutStock:          "checkbox",
    notifyExpiration:        "checkbox",
};

const NUMBER_FIELDS = ["minimumStockFast", "minimumStockSlow", "movementDays", "criticalDays", "expirationDays"];

// Until the new fields are saved, show the old single minimum stock in both
function effectiveSettings() {
    const s = Object.assign({}, APP_SETTINGS);
    if (s.minimumStockFast === undefined) s.minimumStockFast = s.minimumStock;
    if (s.minimumStockSlow === undefined) s.minimumStockSlow = s.minimumStock;
    if (s.movementDays === undefined) s.movementDays = 90;
    return s;
}

let canEditSettings = false;


/* ==================================================
   CURRENT DATE
================================================== */

function updateDate() {
    const el = document.getElementById("currentDate");
    if (!el) return;
    el.textContent = (typeof fmtDate === "function")
        ? fmtDate(new Date(), true)
        : new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "2-digit" });
}

updateDate();


/* ==================================================
   SETTINGS TAB NAVIGATION
================================================== */

function showSection(sectionId, clickedButton) {

    document.querySelectorAll(".settings-section").forEach(function(section) {
        section.classList.remove("active-section");
    });

    document.querySelectorAll(".settings-tab").forEach(function(tab) {
        tab.classList.remove("active");
    });

    const selectedSection = document.getElementById(sectionId);
    if (selectedSection) selectedSection.classList.add("active-section");
    if (clickedButton) clickedButton.classList.add("active");
}


/* ==================================================
   FORM <-> SETTINGS OBJECT
================================================== */

function fillForm(settings) {
    Object.keys(SETTING_FIELDS).forEach(function(id) {
        const el = document.getElementById(id);
        if (!el || settings[id] === undefined) return;

        if (SETTING_FIELDS[id] === "checkbox") el.checked = !!settings[id];
        else el.value = settings[id];
    });
}

function readForm() {
    const settings = {};

    Object.keys(SETTING_FIELDS).forEach(function(id) {
        const el = document.getElementById(id);
        if (!el) return;
        if (el.closest("[data-only][hidden]")) return;   // not shown to this role: leave its saved value alone

        if (SETTING_FIELDS[id] === "checkbox") {
            settings[id] = el.checked;
        } else if (NUMBER_FIELDS.indexOf(id) !== -1) {
            settings[id] = Math.max(0, Math.floor(Number(el.value) || 0));
        } else {
            settings[id] = el.value.trim();
        }
    });

    return settings;
}


/* ==================================================
   SAVE SETTINGS (shared across users)
================================================== */

async function saveSettings() {

    if (!canEditSettings) {
        showSaveMessage("You don't have permission to change settings.", true);
        return;
    }

    // Settings this role does not see (e.g. the scanner, for the Admin) keep their saved values
    let saved = {};
    try {
        const { data: cur } = await sb.from("app_settings").select("data").eq("id", 1).single();
        saved = (cur && cur.data) || {};
    } catch (e) { saved = {}; }
    const settings = Object.assign({}, APP_SETTINGS, saved, readForm());

    if (settings.criticalDays > settings.expirationDays) {
        showSaveMessage("Critical days should not be more than the expiring-soon days.", true);
        return;
    }

    if (!settings.movementDays) settings.movementDays = 90;      // at least 1 day
    settings.minimumStock = settings.minimumStockSlow;           // keeps older pages working

    const saveBtn = document.querySelector(".btn-save");
    if (saveBtn) saveBtn.disabled = true;

    try {
        const { data, error } = await sb
            .from("app_settings")
            .update({ data: settings })
            .eq("id", 1)
            .select();

        if (error) throw error;
        if (!data || !data.length) throw new Error("You don't have permission to change settings.");

        applySettingsObject(settings);
        sessionStorage.setItem("sehhSettings", JSON.stringify(settings));
        applyBranding();

        showSaveMessage("Settings saved successfully.", false);

    } catch (err) {
        console.error(err);
        showSaveMessage(err.message || "Failed to save settings.", true);
    } finally {
        if (saveBtn) saveBtn.disabled = false;
    }
}

function showSaveMessage(text, isError) {
    const modal = document.getElementById("settingsResultModal");

    if (!modal) {                                   // old inline message as a fallback
        const message = document.getElementById("saveMessage");
        if (!message) return;
        (message.querySelector("span") || message).textContent = text;
        message.style.background = isError ? "#c52e26" : "";
        message.classList.add("show");
        clearTimeout(window.__saveMsgTimer);
        window.__saveMsgTimer = setTimeout(function() { message.classList.remove("show"); }, 3000);
        return;
    }

    const icon = document.getElementById("settingsResultIcon");
    icon.className = "sr-icon " + (isError ? "fail" : "ok");
    icon.innerHTML = isError ? '<i class="fa-solid fa-circle-xmark"></i>' : '<i class="fa-solid fa-circle-check"></i>';
    document.getElementById("settingsResultTitle").textContent = isError ? "Could Not Save Settings" : "Settings Saved Successfully";
    document.getElementById("settingsResultMsg").textContent  = isError ? text : "Your changes were saved and are now in effect.";

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    document.getElementById("settingsResultOk").focus();
}

function closeSettingsResult() {
    const modal = document.getElementById("settingsResultModal");
    if (!modal) return;
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
}

document.addEventListener("click", function(e) {
    const modal = document.getElementById("settingsResultModal");
    if (!modal) return;
    if (e.target === modal || e.target.closest("#settingsResultOk")) closeSettingsResult();
});

document.addEventListener("keydown", function(e) {
    if (e.key === "Escape") closeSettingsResult();
});


/* ==================================================
   RESET (restore the last saved values)
================================================== */

function resetSettings() {

    showSettingsConfirm(
        "Discard your unsaved changes?",
        function() {
            fillForm(effectiveSettings());
        }
    );

}


/* ==================================================
   LOGOUT
================================================== */

function logout() {

    if (typeof showLogoutDialog === "function") {
        showLogoutDialog();             // Use the shared dialog available on every page.
        return;
    }

    showSettingsConfirm(
        "Are you sure you want to logout?",
        function() {
            sessionStorage.removeItem("inventoryUser");
            window.location.href = "login.html";
        }
    );

}


/* ==================================================
   CUSTOM CENTERED CONFIRM
================================================== */

function showSettingsConfirm(message, onConfirm) {
    const modal = document.getElementById("settingsConfirmModal");
    if (!modal) return;
    document.getElementById("settingsConfirmMsg").textContent = message;
    modal.style.display = "flex";
    document.getElementById("settingsConfirmOk").onclick = () => {
        modal.style.display = "none";
        onConfirm();
    };
    document.getElementById("settingsConfirmCancel").onclick = () => {
        modal.style.display = "none";
    };
    modal.onclick = (e) => {
        if (e.target === modal) modal.style.display = "none";
    };
}


/* ==================================================
   PAGE START: session guard + load shared settings
================================================== */

document.addEventListener("DOMContentLoaded", async function() {

    if (typeof ensureAuth !== "function") return;

    const me = await ensureAuth();       // Also loads the shared settings.
    if (!me) return;

    const roles = {
        admin: "Administrator",
        inventory_manager: "Inventory Manager",

    };

    const name = document.getElementById("profileName");
    const role = document.getElementById("profileRole");
    if (name) name.textContent = me.full_name || me.username;

    if (me.role !== "admin") {
        document.querySelectorAll(".admin-users-link").forEach(function(el) { el.remove(); });
    }

    // Different settings for each role: items marked data-only are hidden from the other roles
    document.querySelectorAll("[data-only]").forEach(function(el) {
        const allowed = el.getAttribute("data-only").split(",").map(function(r) { return r.trim(); });
        if (allowed.indexOf(me.role) === -1) el.setAttribute("hidden", "hidden");
    });

    fillForm(effectiveSettings());

    // Only administrators and inventory managers can edit settings.
    canEditSettings = me.role === "admin" || me.role === "inventory_manager";

    if (!canEditSettings) {
        document.querySelectorAll(
            ".settings-section input, .settings-section select, .settings-section textarea"
        ).forEach(function(el) { el.disabled = true; });

        const area = document.querySelector(".save-area");
        if (area) area.style.display = "none";
    }
});