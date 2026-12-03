/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./os_ui/templates/**/*.html"],
  theme: {
    extend: {
      colors: {
        "brand-blue": "#407bff", "ink": "#1b1f28", "tint": "#dee9ff",
        "action": "#f5a623", "action-hover": "#d9881a", "amber-ink": "#8a5a06"
      },
      borderRadius: { "ui-sm": "0.375rem", "ui-md": "0.625rem", "ui-lg": "0.875rem" },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] }
    }
  },
  plugins: []
}
