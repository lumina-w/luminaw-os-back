document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-sidebar]");
  if (toggle && nav) toggle.addEventListener("click", () => nav.classList.toggle("hidden"));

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
