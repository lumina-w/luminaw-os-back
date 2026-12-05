document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-sidebar]");
  if (toggle && nav) toggle.addEventListener("click", () => nav.classList.toggle("hidden"));

  const collapse = document.querySelector("[data-sidebar-collapse]");
  const labels = document.querySelectorAll("[data-sidebar-label]");
  const mark = document.querySelector("[data-sidebar-mark]");
  const setSidebarCollapsed = collapsed => {
    if (!nav || !collapse) return;
    nav.classList.toggle("md:w-60", !collapsed);
    nav.classList.toggle("md:w-16", collapsed);
    labels.forEach(label => label.classList.toggle("hidden", collapsed));
    if (mark) mark.classList.toggle("hidden", !collapsed);
    collapse.setAttribute("aria-expanded", String(!collapsed));
    const expandLabel = collapse.dataset.labelExpand || "Expand navigation";
    const collapseLabel = collapse.dataset.labelCollapse || "Collapse navigation";
    collapse.setAttribute("aria-label", collapsed ? expandLabel : collapseLabel);
    collapse.textContent = collapsed ? "›" : "‹";
    try { localStorage.setItem("luminaw-sidebar-collapsed", String(collapsed)); } catch (_) {}
  };
  if (collapse && nav) {
    let savedCollapsed = false;
    try { savedCollapsed = localStorage.getItem("luminaw-sidebar-collapsed") === "true"; } catch (_) {}
    setSidebarCollapsed(savedCollapsed);
    collapse.addEventListener("click", () => setSidebarCollapsed(collapse.getAttribute("aria-expanded") === "true"));
  }

  const root = document.documentElement;
  const syncThemeButtons = () => {
    const isDark = root.classList.contains("dark");
    document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
      btn.setAttribute("aria-pressed", String(isDark));
      const lightLabel = btn.dataset.labelLight || "Switch to light mode";
      const darkLabel = btn.dataset.labelDark || "Switch to dark mode";
      btn.setAttribute("aria-label", isDark ? lightLabel : darkLabel);
      btn.setAttribute("title", isDark ? lightLabel : darkLabel);
      const sun = btn.querySelector("[data-theme-icon-sun]");
      const moon = btn.querySelector("[data-theme-icon-moon]");
      if (sun) sun.classList.toggle("hidden", !isDark);
      if (moon) moon.classList.toggle("hidden", isDark);
    });
  };
  syncThemeButtons();
  document.querySelectorAll("[data-theme-toggle]").forEach(btn => btn.addEventListener("click", () => {
    const nextDark = !root.classList.contains("dark");
    root.classList.toggle("dark", nextDark);
    try { localStorage.setItem("luminaw-theme", nextDark ? "dark" : "light"); } catch (_) {}
    syncThemeButtons();
  }));

  const profileToggle = document.querySelector("[data-profile-toggle]");
  const profileMenu = document.querySelector("[data-profile-menu]");
  if (profileToggle && profileMenu) {
    const closeProfileMenu = () => {
      profileMenu.classList.add("hidden");
      profileToggle.setAttribute("aria-expanded", "false");
    };
    profileToggle.addEventListener("click", event => {
      event.stopPropagation();
      const willOpen = profileMenu.classList.contains("hidden");
      profileMenu.classList.toggle("hidden", !willOpen);
      profileToggle.setAttribute("aria-expanded", String(willOpen));
    });
    document.addEventListener("click", event => {
      if (!profileMenu.contains(event.target) && !profileToggle.contains(event.target)) {
        closeProfileMenu();
      }
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeProfileMenu();
    });
  }

  document.querySelectorAll("[data-password-toggle]").forEach(button => button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.passwordTarget);
    if (!input) return;
    const visible = input.type === "text";
    input.type = visible ? "password" : "text";
    const showLabel = button.dataset.labelShow || "Show password";
    const hideLabel = button.dataset.labelHide || "Hide password";
    button.textContent = visible ? showLabel : hideLabel;
    button.setAttribute("aria-pressed", String(!visible));
  }));

  document.querySelectorAll("[data-filter-input]").forEach(input => input.addEventListener("input", () => {
    const query = input.value.toLowerCase().trim();
    const rows = document.querySelectorAll("[data-filterable]");
    let count = 0;
    rows.forEach(row => { const visible = row.textContent.toLowerCase().includes(query); row.hidden = !visible; if (visible) count++; });
    const empty = document.querySelector("[data-no-results]");
    if (empty) empty.hidden = count !== 0;
  }));
});
