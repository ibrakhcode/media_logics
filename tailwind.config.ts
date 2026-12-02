import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        navy: "#10243A",
        teal: "#008B8B",
        green: "#16A085",
        bg: "#FAF8F5",
        border: "#EAE4DC",
        warning: "#F4B942",
        danger: "#E5484D",
      },
    },
  },
  plugins: [],
} satisfies Config;
