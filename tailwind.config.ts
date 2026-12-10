import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // The landing page's palette (taste skill: candy-on-black), shared by the editor screens.
      colors: {
        rs: {
          bg: "#000000",
          surface: "#0d0d0d",
          surface2: "#151515",
          raised: "#1c1c1c",
          line: "#262626",
          ink: "#ffffff",
          muted: "#a3a3a3",
          accent: "#93f1f7",
          "accent-ink": "#000000",
          new: "#b5f2a8",
          old: "#ff9e94",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
