import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        modam: ["ModamFaNum", "Tahoma", "sans-serif"],
      },
      colors: {
        ink: {
          950: "#070b16",
          900: "#0a0f1e",
          850: "#0d1426",
          800: "#111a2e",
          700: "#1a2440",
          600: "#26335a",
        },
        accent: {
          green: "#10b981",
          gold: "#f59e0b",
          indigo: "#6366f1",
          pink: "#ec4899",
          red: "#f43f5e",
        },
      },
    },
  },
  plugins: [],
};

export default config;
