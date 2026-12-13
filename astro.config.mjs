import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";

export default defineConfig({
  // No image pipeline or Astro sessions yet: avoids provisioning the Images
  // binding and a KV namespace, keeping the free-plan footprint minimal.
  adapter: cloudflare({ imageService: "passthrough" }),
  session: false,
  markdown: { syntaxHighlight: false },
  integrations: [react()],
  security: {
    csp: {
      directives: [
        "default-src 'none'",
        "connect-src 'self'",
        "img-src 'self' data:",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ],
    },
  },
});
