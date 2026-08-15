import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#132238",
        paper: "#f7f7f3",
        mint: "#d8f3e7",
        coral: "#f36f56",
        electric: "#2267f2",
        line: "#dce2e8",
      },
      boxShadow: {
        soft: "0 18px 50px rgba(19, 34, 56, 0.09)",
      },
    },
  },
  plugins: [],
};

export default config;
