
/*
 * Responsive sidebar navigation for mobile, tablet, and desktop layouts.
 */

(function () {
    "use strict";

    const BREAKPOINT = 900;

    function initResponsiveSidebar() {

        const header = document.querySelector(".hospital-header");
        const sidebar = document.querySelector(".sidebar");

        
        if (!header || !sidebar) {
            console.warn("Responsive sidebar: Missing header or sidebar.");
            return;
        }

        // Prevent duplicate initialization
        if (document.querySelector("#mobileMenuToggle")) {
            return;
        }

        
/* ==========================================
   AUTOMATIC HEADER HEIGHT DETECTION
   ========================================== */

function updateHeaderPosition() {

    if (!header) return;

    const headerBottom =
        header.getBoundingClientRect().bottom;

    document.documentElement.style.setProperty(
        "--actual-header-height",
        `${Math.max(0, headerBottom)}px`
    );

}

// Run after page loads
updateHeaderPosition();

// Update when screen changes
window.addEventListener(
    "resize",
    updateHeaderPosition
);

// Update when tablet rotates
window.addEventListener(
    "orientationchange",
    updateHeaderPosition
);

// Watch for header height changes
if ("ResizeObserver" in window) {

    const headerObserver = new ResizeObserver(
        updateHeaderPosition
    );

    headerObserver.observe(header);
}


        // Create hamburger button
        const menuButton = document.createElement("button");

        menuButton.id = "mobileMenuToggle";
        menuButton.className = "mobile-menu-button";
        menuButton.type = "button";

        menuButton.setAttribute("aria-label", "Open menu");
        menuButton.setAttribute("aria-expanded", "false");

        if (!sidebar.id) {
            sidebar.id = "mobileSidebar";
        }

        menuButton.setAttribute("aria-controls", sidebar.id);

        menuButton.innerHTML =
            '<i class="fa-solid fa-bars" aria-hidden="true"></i>';

        // Insert button into header (right side)
        header.appendChild(menuButton);

        // Create overlay
        let overlay = document.querySelector(".mobile-sidebar-overlay");

        if (!overlay) {
            overlay = document.createElement("div");
            overlay.className = "mobile-sidebar-overlay";
            overlay.setAttribute("aria-hidden", "true");
            document.body.appendChild(overlay);
        }

        const mediaQuery = window.matchMedia(
            `(max-width: ${BREAKPOINT}px)`
        );

        function closeMenu() {
            document.body.classList.remove("mobile-nav-open");

            menuButton.setAttribute("aria-expanded", "false");
            menuButton.setAttribute("aria-label", "Open menu");

            menuButton.innerHTML =
                '<i class="fa-solid fa-bars" aria-hidden="true"></i>';

            overlay.setAttribute("aria-hidden", "true");
        }

        function openMenu() {
            if (!mediaQuery.matches) return;

            document.body.classList.add("mobile-nav-open");

            menuButton.setAttribute("aria-expanded", "true");
            menuButton.setAttribute("aria-label", "Close menu");

            menuButton.innerHTML =
                '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

            overlay.setAttribute("aria-hidden", "false");
        }

        // Hamburger button click
        menuButton.addEventListener("click", function (event) {

            event.preventDefault();
            event.stopPropagation();

            if (document.body.classList.contains("mobile-nav-open")) {
                closeMenu();
            } else {
                openMenu();
            }

        });

        // Close when overlay is clicked
        overlay.addEventListener("click", function () {
            closeMenu();
        });

        // Close when a sidebar link is clicked
        sidebar.querySelectorAll("a").forEach(function (link) {

            link.addEventListener("click", function () {
                closeMenu();
            });

        });

        // Close using Escape key
        document.addEventListener("keydown", function (event) {

            if (event.key === "Escape") {
                closeMenu();
            }

        });

        // Handle tablet rotation and screen changes
        function handleResize() {
            closeMenu();
        }

        if (mediaQuery.addEventListener) {
            mediaQuery.addEventListener("change", handleResize);
        } else {
            mediaQuery.addListener(handleResize);
        }

        closeMenu();

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initResponsiveSidebar
        );

    } else {

        initResponsiveSidebar();

    }

})();
