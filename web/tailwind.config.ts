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
          DEFAULT: "rgb(var(--c-brand) / <alpha-value>)",
          hover: "rgb(var(--c-brand-hover) / <alpha-value>)",
          fg: "rgb(var(--c-brand-fg) / <alpha-value>)",
          soft: "rgb(var(--c-brand-soft) / <alpha-value>)",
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
        ok: {
          DEFAULT: "rgb(var(--c-ok) / <alpha-value>)",
          solid: "rgb(var(--c-ok-solid) / <alpha-value>)",
        },
        warn: {
          DEFAULT: "rgb(var(--c-warn) / <alpha-value>)",
          solid: "rgb(var(--c-warn-solid) / <alpha-value>)",
        },
        err: {
          DEFAULT: "rgb(var(--c-err) / <alpha-value>)",
          solid: "rgb(var(--c-err-solid) / <alpha-value>)",
        },
        info: {
          DEFAULT: "rgb(var(--c-info) / <alpha-value>)",
          solid: "rgb(var(--c-info-solid) / <alpha-value>)",
        },
        focus: "rgb(var(--c-focus) / <alpha-value>)",
        canvas: "color-mix(in srgb, var(--bg-canvas) calc(<alpha-value> * 100%), transparent)",
        app: "color-mix(in srgb, var(--bg-app) calc(<alpha-value> * 100%), transparent)",
        surface: {
          1: "color-mix(in srgb, var(--surface-1) calc(<alpha-value> * 100%), transparent)",
          2: "color-mix(in srgb, var(--surface-2) calc(<alpha-value> * 100%), transparent)",
        },
        line: {
          DEFAULT: "color-mix(in srgb, var(--border) calc(<alpha-value> * 100%), transparent)",
          strong: "color-mix(in srgb, var(--border-strong) calc(<alpha-value> * 100%), transparent)",
        },
        ink: {
          1: "color-mix(in srgb, var(--text-1) calc(<alpha-value> * 100%), transparent)",
          2: "color-mix(in srgb, var(--text-2) calc(<alpha-value> * 100%), transparent)",
          3: "color-mix(in srgb, var(--text-3) calc(<alpha-value> * 100%), transparent)",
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
        grotesk: [
          "var(--font-grotesk)",
          "var(--font-display)",
          "var(--font-bengali)",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        "serif-accent": [
          "var(--font-serif-accent)",
          "var(--font-bengali)",
          "Georgia",
          "Times New Roman",
          "serif",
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
