import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        brand: {
          50: "#f1f6ec",
          100: "#d2e3aa",
          400: "#41b784",
          500: "#41b784",
          600: "#165144",
          700: "#103d33",
          800: "#0c2e26",
          900: "#08201a",
        },
        forest: {
          DEFAULT: "#165144",
          hover: "#103d33",
          soft: "#d2e3aa",
        },
        sage: {
          DEFAULT: "#d2e3aa",
        },
        status: {
          ok: "#41b784",
          warn: "#efc352",
          err: "#dd5555",
        },
        canvas: "var(--bg-canvas)",
        app: "var(--bg-app)",
        surface: {
          1: "var(--surface-1)",
          2: "var(--surface-2)",
        },
        line: {
          DEFAULT: "var(--border)",
          strong: "var(--border-strong)",
        },
        ink: {
          1: "var(--text-1)",
          2: "var(--text-2)",
          3: "var(--text-3)",
        },
      },
      fontFamily: {
        display: [
          "var(--font-display)",
          "var(--font-bengali)",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        sans: [
          "var(--font-sans)",
          "var(--font-bengali)",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
        bengali: [
          "var(--font-bengali)",
          "var(--font-sans)",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
} satisfies Config;
