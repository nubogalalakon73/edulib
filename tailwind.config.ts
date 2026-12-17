import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#151515",
        charcoal: "#222222",
        orange: {
          DEFAULT: "#F47721",
          hover: "#DD6415",
          tint: "#FFF6EE",
        },
        paper: "#FFFFFF",
        soft: "#F5F5F5",
        line: "#E5E5E5",
        muted: "#666666",
      },
      fontFamily: {
        heading: [
          '"Manrope Variable"',
          "Manrope",
          '"Inter Variable"',
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        sans: [
          '"Inter Variable"',
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(21, 21, 21, 0.04), 0 8px 24px rgba(21, 21, 21, 0.04)",
        lift: "0 2px 4px rgba(21, 21, 21, 0.06), 0 14px 34px rgba(21, 21, 21, 0.08)",
      },
      letterSpacing: {
        tightest: "-0.055em",
      },
      maxWidth: {
        page: "1240px",
      },
    },
  },
  plugins: [],
};

export default config;
