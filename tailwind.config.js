/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#101828",
        paper: "#F7F8FA",
        brand: {
          50: "#EEF4FF",
          100: "#D9E7FF",
          400: "#4C7DFF",
          500: "#2F5CFF",
          600: "#1E3FDB",
          700: "#182FB0",
        },
        ok: "#12805C",
        warn: "#B5590C",
        danger: "#C2281E",
        line: "#E3E6EC",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "Segoe UI", "Tahoma", "Arial", "sans-serif"],
      },
      borderRadius: {
        xl2: "1.1rem",
      },
    },
  },
  plugins: [],
};
