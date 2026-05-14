import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#0a1f44",
          50: "#eef2f8",
          100: "#dbe3ee",
          200: "#b4c2d9",
          300: "#8198b9",
          400: "#506e96",
          500: "#2d4d77",
          600: "#1c3760",
          700: "#132a4d",
          800: "#0a1f44",
          900: "#06163a"
        },
        gold: {
          DEFAULT: "#b8985a",
          50: "#faf6ec",
          100: "#f3ebd2",
          200: "#e6d3a3",
          300: "#d4b874",
          400: "#c4a263",
          500: "#b8985a",
          600: "#9a7c44",
          700: "#76603a",
          800: "#5a4a30",
          900: "#3c3122"
        },
        sand: {
          DEFAULT: "#fafaf7",
          50: "#fdfdfb",
          100: "#fafaf7",
          200: "#f3f3ee",
          300: "#e8e8e0",
          400: "#d4d4c8"
        }
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-cormorant)", "Georgia", "Times New Roman", "serif"]
      },
      boxShadow: {
        soft: "0 1px 2px rgba(10,31,68,0.04), 0 4px 12px rgba(10,31,68,0.04)",
        card: "0 1px 2px rgba(10,31,68,0.05), 0 8px 24px -8px rgba(10,31,68,0.08)",
        glow: "0 0 0 1px rgba(184,152,90,0.3), 0 8px 32px -8px rgba(184,152,90,0.25)"
      },
      backgroundImage: {
        "ink-grad": "linear-gradient(135deg, #0a1f44 0%, #06163a 60%, #1c3760 100%)",
        "subtle-grid": "linear-gradient(rgba(10,31,68,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(10,31,68,0.025) 1px, transparent 1px)"
      },
      animation: {
        "fade-up": "fadeUp 0.5s ease-out",
        "fade-in": "fadeIn 0.4s ease-out"
      },
      keyframes: {
        fadeUp: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } }
      }
    }
  },
  plugins: []
};

export default config;
