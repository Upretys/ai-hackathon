import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Avenir Next", "Nunito Sans", "Segoe UI", "ui-sans-serif", "system-ui"],
        body: ["Avenir", "Trebuchet MS", "Segoe UI", "ui-sans-serif", "system-ui"]
      },
      colors: {
        surface: {
          900: "#10221e",
          800: "#18312d",
          700: "#244641"
        },
        accent: {
          500: "#e66f2f",
          600: "#cc5c21"
        }
      }
    }
  },
  plugins: []
};

export default config;
