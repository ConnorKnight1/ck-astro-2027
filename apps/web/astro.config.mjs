import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const site = process.env.URL || "http://localhost:4321";

// Static site. Netlify needs no adapter for this output.
// https://docs.astro.build/en/guides/deploy/netlify/
export default defineConfig({
  site,
  integrations: [
    sitemap({
      filter: (page) => !page.includes("/404"),
    }),
  ],
  vite: {
    ssr: {
      noExternal: [
        "@repo/ui",
        "@fontsource-variable/source-sans-3",
        "@fontsource/syne",
        "@fontsource/ibm-plex-mono",
      ],
    },
  },
});
