import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { defineConfig, fontProviders } from "astro/config";
import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import { gameWorker } from "./cloudflare.game.config.ts";

/** Reads fonts only from the pinned Fontsource packages in node_modules: remote fetching is off. */
const fontsource = fontProviders.npm({ remote: false });

export default defineConfig({
  // Fonts API with the npm provider (https://docs.astro.build/en/reference/font-provider-reference/#npm).
  // Latin subset and woff2 only; two weights each for the Barlow families, Lora variable and normal style.
  fonts: [
    {
      provider: fontsource,
      name: "Barlow Condensed",
      cssVariable: "--font-barlow-condensed",
      options: { package: "@fontsource/barlow-condensed" },
      weights: [600, 700],
      styles: ["normal"],
      subsets: ["latin"],
      formats: ["woff2"],
      fallbacks: ["Arial Narrow", "sans-serif"],
    },
    {
      provider: fontsource,
      name: "Barlow",
      cssVariable: "--font-barlow",
      options: { package: "@fontsource/barlow" },
      weights: [400, 600],
      styles: ["normal"],
      subsets: ["latin"],
      formats: ["woff2"],
      fallbacks: ["system-ui", "sans-serif"],
    },
    {
      provider: fontsource,
      name: "Lora Variable",
      cssVariable: "--font-lora",
      options: { package: "@fontsource-variable/lora" },
      weights: ["400 700"],
      styles: ["normal"],
      subsets: ["latin"],
      formats: ["woff2"],
      fallbacks: ["Georgia", "serif"],
    },
  ],
  // CSS is built for the browsers in package.json's "browserslist" (the one place the support query lives).
  vite: {
    css: {
      transformer: "lightningcss",
      lightningcss: { targets: browserslistToTargets(browserslist()) },
    },
  },
  // No image pipeline or Astro sessions yet: avoids provisioning the Images
  // binding and a KV namespace, keeping the free-plan footprint minimal.
  adapter: cloudflare({ imageService: "passthrough", auxiliaryWorkers: [{ config: gameWorker }] }),
  session: false,
  markdown: { syntaxHighlight: false },
  integrations: [react()],
  security: {
    csp: {
      directives: [
        "default-src 'none'",
        "connect-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ],
    },
  },
});
