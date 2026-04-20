import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#020617", // deep slate void
          900: "#080e1a", 
          800: "#0f172a", 
          700: "#1e293b", 
        },
        steel: {
          100: "#f8fafc",
          200: "#f1f5f9",
          300: "#cbd5e1", // muted text
          400: "#94a3b8",
          500: "#0ea5e9", // vibrant neon cyan/blue
          600: "#0284c7",
          700: "#28244f", // purple integration for pills
          800: "#1e1b4b",
          900: "#0f172a",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      animation: {
        float: "float 6s ease-in-out infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
