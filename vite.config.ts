import { defineConfig } from "vite";
import vinext from "vinext";
import path from "node:path";
export default defineConfig({
  plugins: [vinext()],
  resolve: { alias: { "@": path.resolve(".") } },
  ssr: { external: ["jszip", "pdf-lib", "mammoth", "pdf-parse", "ignore"] },
  environments: {
    rsc: {
      resolve: {
        external: ["jszip", "pdf-lib", "mammoth", "pdf-parse", "ignore"],
      },
    },
    ssr: {
      resolve: {
        external: ["jszip", "pdf-lib", "mammoth", "pdf-parse", "ignore"],
      },
    },
  },
  server: { host: "127.0.0.1", port: 3000, strictPort: true },
});
