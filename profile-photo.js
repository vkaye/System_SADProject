/* ==================================================
   profile-photo.js — Profile photo for the signed-in user

   The photo is stored in the account's Supabase profile, not in the browser.
   This means:
   - It appears in the header on every page for that account.
   - It is not shared with other accounts.

   Requires supabase-config.js and update-v3.sql.
================================================== */

(function () {
    "use strict";

    var SIZE = 256;                      // pixels (square)
    var MAX_FILE_BYTES = 8 * 1024 * 1024;

    /* ---------- toast notification ---------- */
    function showPhotoToast(message, type) {
        var el = document.getElementById("profilePhotoToast");

        if (!el) {
            el = document.createElement("div");
            el.id = "profilePhotoToast";
            el.style.cssText =
                "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0.85);" +
                "z-index:99999;padding:16px 28px;border-radius:10px;" +
                "box-shadow:0 8px 32px rgba(0,0,0,.28);font-size:14px;text-align:center;" +
                "opacity:0;pointer-events:none;min-width:260px;max-width:400px;" +
                "display:flex;align-items:center;gap:10px;justify-content:center;" +
                "transition:opacity .25s ease,transform .25s ease;";
            document.body.appendChild(el);
        }

        if (type === "success") {
            el.style.background = "#087a3d";
            el.style.color = "#fff";
            el.innerHTML =
                '<i class="fa-solid fa-circle-check" style="font-size:18px;flex-shrink:0;"></i>' +
                '<span>' + message + '</span>';
        } else if (type === "remove") {
            el.style.background = "#c52e26";
            el.style.color = "#fff";
            el.innerHTML =
                '<i class="fa-solid fa-circle-xmark" style="font-size:18px;flex-shrink:0;"></i>' +
                '<span>' + message + '</span>';
        } else {
            el.style.background = "#252a2d";
            el.style.color = "#fff";
            el.innerHTML = '<span>' + message + '</span>';
        }

        el.style.opacity = "1";
        el.style.transform = "translate(-50%,-50%) scale(1)";

        clearTimeout(window.__photoToastTimer);
        window.__photoToastTimer = setTimeout(function () {
            el.style.opacity = "0";
            el.style.transform = "translate(-50%,-50%) scale(0.85)";
        }, 2800);
    }

    function say(message, type) {
        showPhotoToast(message, type || "default");
    }

    /* ---------- confirmation dialog (Yes / No) ---------- */
    function showConfirm(opts) {
        // opts: { icon, iconColor, title, message, yesLabel, noLabel, yesColor, onYes }

        var existing = document.getElementById("photoConfirmModal");
        if (existing) existing.remove();

        var modal = document.createElement("div");
        modal.id = "photoConfirmModal";
        modal.style.cssText =
            "display:flex;position:fixed;inset:0;z-index:99999;" +
            "background:rgba(0,0,0,.45);align-items:center;justify-content:center;";

        var iconColor  = opts.iconColor  || "#087a3d";
        var yesColor   = opts.yesColor   || "#087a3d";
        var yesLabel   = opts.yesLabel   || "Yes";
        var noLabel    = opts.noLabel    || "No";

        modal.innerHTML =
            '<div style="background:#fff;border-radius:14px;width:min(380px,90%);' +
                'box-shadow:0 15px 45px rgba(0,0,0,.25);overflow:hidden;">' +

                /* icon strip */
                '<div style="padding:28px 28px 0;display:flex;flex-direction:column;align-items:center;gap:10px;">' +
                    '<div style="width:52px;height:52px;border-radius:50%;background:' + iconColor + '1a;' +
                        'display:flex;align-items:center;justify-content:center;">' +
                        '<i class="fa-solid ' + opts.icon + '" style="font-size:22px;color:' + iconColor + ';"></i>' +
                    '</div>' +
                    '<h3 style="margin:0;font-size:16px;color:#1a1a1a;text-align:center;">' + opts.title + '</h3>' +
                    '<p style="margin:0;font-size:13px;color:#555;text-align:center;line-height:1.5;">' + opts.message + '</p>' +
                '</div>' +

                /* buttons */
                '<div style="display:flex;gap:10px;padding:20px 28px 24px;">' +
                    '<button id="photoConfirmNo" ' +
                        'style="flex:1;background:#eef1ef;border:0;border-radius:8px;padding:11px;' +
                        'cursor:pointer;font-size:13px;font-weight:600;color:#444;">' +
                        noLabel +
                    '</button>' +
                    '<button id="photoConfirmYes" ' +
                        'style="flex:1;background:' + yesColor + ';border:0;border-radius:8px;padding:11px;' +
                        'cursor:pointer;font-size:13px;font-weight:600;color:#fff;">' +
                        yesLabel +
                    '</button>' +
                '</div>' +
            '</div>';

        document.body.appendChild(modal);

        function close() { modal.remove(); }

        modal.querySelector("#photoConfirmNo").addEventListener("click", close);
        modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
        modal.querySelector("#photoConfirmYes").addEventListener("click", function () {
            close();
            if (typeof opts.onYes === "function") opts.onYes();
        });
    }

    /* ---------- show photo in the big avatar ---------- */
    function renderBig(src) {
        var box = document.getElementById("profileAvatar");
        if (!box) return;

        var icon = document.getElementById("profileAvatarIcon");
        var img = box.querySelector("img.avatar-img");

        if (src) {
            if (!img) {
                img = document.createElement("img");
                img.className = "avatar-img";
                img.alt = "Profile photo";
                img.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;";
                box.insertBefore(img, box.firstChild);
            }
            img.src = src;
            if (icon) icon.style.display = "none";
            box.style.overflow = "hidden";
        } else {
            if (img) img.remove();
            if (icon) icon.style.display = "";
        }

        // Update action buttons so users clearly see how to add or remove a photo
        var removeBtn = document.getElementById("removePhotoBtn");
        if (removeBtn) {
            removeBtn.style.display = src ? "inline-flex" : "none";
        }
        var label = document.getElementById("addChangePhotoLabel");
        if (label) {
            label.textContent = src ? "Change Photo" : "Add Photo";
        }
    }

    // Called by myprofile.html after the profile has loaded.
    window.setProfileAvatar = function (src) {
        renderBig(src || null);
        if (typeof applyAvatar === "function") applyAvatar({ avatar: src || null });
    };

    /* ---------- resize to a small square JPEG ---------- */
    function toSmallSquare(file) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = function () { reject(new Error("Could not read the image.")); };
            reader.onload = function () {
                var img = new Image();
                img.onerror = function () { reject(new Error("This file is not a valid image.")); };
                img.onload = function () {
                    var side = Math.min(img.naturalWidth, img.naturalHeight);
                    var sx = (img.naturalWidth - side) / 2;
                    var sy = (img.naturalHeight - side) / 2;

                    var canvas = document.createElement("canvas");
                    canvas.width = SIZE;
                    canvas.height = SIZE;
                    var ctx = canvas.getContext("2d");
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(0, 0, SIZE, SIZE);
                    ctx.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);

                    resolve(canvas.toDataURL("image/jpeg", 0.85));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    async function saveAvatar(dataUrl) {
        var res = await sb.rpc("update_my_avatar", { p_avatar: dataUrl });
        if (res.error) throw res.error;
    }

    /* ---------- wire up ---------- */
    document.addEventListener("DOMContentLoaded", function () {
        var box = document.getElementById("profileAvatar");
        var input = document.getElementById("profilePhotoInput");
        if (!box || !input) return;

        function openFilePicker() {
            input.click();
        }

        function removePhoto() {
            showConfirm({
                icon: "fa-trash-can",
                iconColor: "#c52e26",
                title: "Remove Profile Photo",
                message: "Are you sure you want to remove your profile photo?",
                yesLabel: "Yes, Remove",
                noLabel: "No",
                yesColor: "#c52e26",
                onYes: async function () {
                    try {
                        await saveAvatar(null);
                        window.setProfileAvatar(null);
                        say("Profile photo removed.", "remove");
                    } catch (err) {
                        console.error(err);
                        say("Could not remove the photo. Please try again.");
                    }
                }
            });
        }

        // Clear buttons: Add / Change Photo and Remove Photo
        var addBtn = document.getElementById("addChangePhotoBtn");
        if (addBtn) {
            addBtn.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                openFilePicker();
            });
        }

        var removeBtn = document.getElementById("removePhotoBtn");
        if (removeBtn) {
            removeBtn.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                removePhoto();
            });
        }

        // Clicking the avatar still opens the file picker
        box.addEventListener("click", function (e) {
            if (e.target === input) return;
            openFilePicker();
        });

        input.addEventListener("change", async function () {
            var file = input.files && input.files[0];
            input.value = "";
            if (!file) return;

            if (!/^image\//.test(file.type)) return say("Please choose an image file.");
            if (file.size > MAX_FILE_BYTES) return say("The image is too large (max 8 MB).");

            showConfirm({
                icon: "fa-camera",
                iconColor: "#087a3d",
                title: "Change Profile Photo",
                message: "Are you sure you want to use this photo as your profile picture?",
                yesLabel: "Yes, Update",
                noLabel: "No",
                yesColor: "#087a3d",
                onYes: async function () {
                    try {
                        var dataUrl = await toSmallSquare(file);
                        await saveAvatar(dataUrl);
                        window.setProfileAvatar(dataUrl);
                        say("Profile photo updated successfully.", "success");
                    } catch (err) {
                        console.error(err);
                        say(err.message || "Could not update the photo. Please try again.");
                    }
                }
            });
        });
    });
})();