document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-sidebar]");
  if (toggle && nav) toggle.addEventListener("click", () => nav.classList.toggle("hidden"));

  const collapse = document.querySelector("[data-sidebar-collapse]");
  const labels = document.querySelectorAll("[data-sidebar-label]");
  const mark = document.querySelector("[data-sidebar-mark]");
  const setSidebarCollapsed = collapsed => {
    if (!nav || !collapse) return;
    nav.classList.toggle("md:w-64", !collapsed);
    nav.classList.toggle("md:w-16", collapsed);
    labels.forEach(label => label.classList.toggle("hidden", collapsed));
    if (mark) mark.classList.toggle("hidden", !collapsed);
    collapse.setAttribute("aria-expanded", String(!collapsed));
    collapse.setAttribute("aria-label", collapsed ? "Expand navigation" : "Collapse navigation");
    collapse.textContent = collapsed ? "›" : "‹";
    localStorage.setItem("luminaw-sidebar-collapsed", String(collapsed));
  };
  if (collapse && nav) {
    setSidebarCollapsed(localStorage.getItem("luminaw-sidebar-collapsed") === "true");
    collapse.addEventListener("click", () => setSidebarCollapsed(collapse.getAttribute("aria-expanded") === "true"));
  }

  document.querySelectorAll("[data-password-toggle]").forEach(button => button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.passwordTarget);
    if (!input) return;
    const visible = input.type === "text";
    input.type = visible ? "password" : "text";
    button.textContent = visible ? "Show password" : "Hide password";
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

  document.querySelectorAll("[data-demo-form]").forEach(form => form.addEventListener("submit", event => {
    event.preventDefault();
    let valid = true;
    form.querySelectorAll("[required]").forEach(field => {
      const error = document.querySelector(`[data-error-for="${field.name}"]`);
      const invalid = !field.value.trim();
      field.setAttribute("aria-invalid", invalid); field.classList.toggle("ui-input-error", invalid);
      if (error) error.hidden = !invalid;
      if (invalid) valid = false;
    });
    const result = form.querySelector("[data-form-result]");
    if (result) { result.hidden = !valid; if (valid) { result.textContent = "Opportunity validated. No record was saved in this demo."; result.focus(); } }
  }));
});
