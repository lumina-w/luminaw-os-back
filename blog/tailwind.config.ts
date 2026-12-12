import type { Config } from 'tailwindcss';

// Tokens de color y tipografía viven en src/styles/globals.css (@theme).
// No agregues paleta aquí: ver CLAUDE.md.
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
};

export default config;
