import JSZip from "jszip";
import { AppError } from "./errors";
export const starterCatalog = [
  {
    id: "static",
    name: "Static business site",
    stack: "HTML · CSS · tanpa build",
    description:
      "Fondasi ringan untuk company profile, landing page, atau portfolio.",
  },
  {
    id: "react",
    name: "React web app",
    stack: "React · TypeScript · Vite",
    description:
      "Struktur frontend responsif dengan komponen dan form berstate lokal.",
  },
];
const css = `:root{font-family:system-ui,sans-serif;color:#203239;background:#f7faf9;line-height:1.65}*{box-sizing:border-box}body{margin:0}a{color:inherit}nav,main,footer{max-width:1100px;margin:auto;padding:24px}nav{display:flex;justify-content:space-between;border-bottom:1px solid #dce6e2}nav a{text-decoration:none}h1{font-size:clamp(38px,7vw,80px);line-height:1.08;letter-spacing:-3px;max-width:850px}h2{font-size:28px;letter-spacing:-1px}.hero{padding:80px 0}.eyebrow{text-transform:uppercase;letter-spacing:2px;color:#548877;font-size:12px}.hero p{max-width:540px;color:#648078}.button,button{background:#286b54;color:white;padding:13px 22px;border:0;border-radius:8px;text-decoration:none;display:inline-block;font-size:16px;cursor:pointer}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}article{padding:26px;background:white;border:1px solid #dce7e2;border-radius:14px}article p{color:#6b827a}#contact{margin:70px 0;padding:35px;background:#e8f1eb;border-radius:14px}label{display:flex;flex-direction:column;gap:8px;margin:16px 0;max-width:500px}input,textarea{font:inherit;padding:12px;border:1px solid #c7d9cc;border-radius:7px}footer{border-top:1px solid #dce6e2;font-size:13px;color:#6b827a}a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #81b79d;outline-offset:4px}.notice{font-size:13px;color:#638074}@media(max-width:650px){.cards{grid-template-columns:1fr}.hero{padding:45px 0}h1{letter-spacing:-2px}nav,main,footer{padding:20px}}`;
const sections = `<section class="hero"><span class="eyebrow">Your project, thoughtfully built</span><h1>Good things begin with a clear idea.</h1><p>Replace this demo copy with the client's real offer, audience, and value proposition. Keep the primary action clear.</p><a class="button" href="#contact">Let's talk</a></section><section id="services"><h2>What we can help with</h2><div class="cards"><article><h3>Service one</h3><p>Describe the outcome your customer gets, with concrete, verified information.</p></article><article><h3>Service two</h3><p>Use original or licensed content supplied by the client. This is demo copy.</p></article><article><h3>Service three</h3><p>Keep scope focused and avoid invented testimonials, prices, and guarantees.</p></article></div></section>`;
export async function starterZip(id: string) {
  if (!starterCatalog.some((s) => s.id === id))
    throw new AppError(404, "Starter tidak ditemukan.");
  const zip = new JSZip();
  if (id === "static") {
    zip.file(
      "index.html",
      `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Replace with client description"><title>Your project — demo starter</title><link rel="stylesheet" href="styles.css"><body><nav aria-label="Main"><strong>Your brand</strong><a href="#services">Services</a><a href="#contact">Contact</a></nav><main>${sections}<section id="contact"><h2>Start a conversation</h2><p>Replace this section with the client's real, verified contact details.</p><p class="notice">Demo starter. No backend, inquiry delivery, or live integration is included.</p></section></main><footer>Original starter from Rakit. Customize content and review accessibility before delivery.</footer></body></html>`,
    );
    zip.file("styles.css", css);
    zip.file(
      "README.md",
      "# Static starter\n\nOpen index.html, or run `python -m http.server 8080` in this directory. Replace demo content, configure contact details, add licensed assets, verify mobile/keyboard behavior and deploy static files to the host you choose. No backend or live form integration is included.\n",
    );
  } else {
    zip.file(
      "package.json",
      JSON.stringify(
        {
          name: "rakit-react-starter",
          version: "0.1.0",
          private: true,
          type: "module",
          scripts: {
            dev: "vite",
            build: "tsc --noEmit && vite build",
            preview: "vite preview",
          },
          dependencies: { react: "19.3.1", "react-dom": "19.3.1" },
          devDependencies: {
            "@vitejs/plugin-react": "^6.3.0",
            vite: "^8.3.8",
            typescript: "^5.9.3",
            "@types/react": "^19.2.14",
            "@types/react-dom": "^19.2.3",
          },
          engines: { node: ">=22.13.0" },
        },
        null,
        2,
      ),
    );
    zip.file(
      "index.html",
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your project — React starter</title><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
    );
    zip.file(
      "vite.config.ts",
      "import {defineConfig} from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({plugins:[react()]});\n",
    );
    zip.file(
      "tsconfig.json",
      JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            lib: ["ES2022", "DOM", "DOM.Iterable"],
            module: "ESNext",
            moduleResolution: "bundler",
            jsx: "react-jsx",
            strict: true,
            noEmit: true,
            skipLibCheck: true,
          },
          include: ["src"],
        },
        null,
        2,
      ),
    );
    zip.file(
      "src/main.tsx",
      `import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';
function App(){
 const [message,setMessage]=useState('');
 return <><nav aria-label="Main"><strong>Your brand</strong><a href="#services">Services</a><a href="#contact">Contact</a></nav><main><div dangerouslySetInnerHTML={{__html:${JSON.stringify(sections)}}}/><section id="contact"><h2>Start a conversation</h2><p className="notice">Local form demo. No request is sent and no inquiry is stored.</p><form onSubmit={e=>{e.preventDefault();setMessage('Demo submitted locally. Connect a validated backend before using this with clients.');}}><label>Name<input name="name" required maxLength={100}/></label><label>Email<input name="email" type="email" required/></label><label>Message<textarea name="message" required rows={4}/></label><button>Try the local form</button><p role="status">{message}</p></form></section></main><footer>Original Rakit starter. Replace demo content and verify before delivery.</footer></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
`,
    );
    zip.file("src/styles.css", css);
    zip.file(
      "README.md",
      "# React starter\n\nRequires Node 22.13+ (24 LTS recommended). Run `npm install`, then `npm run dev`. Verify with `npm run build`. The form is a local demo: implement and verify your backend, storage, authorization and deployment as needed.\n",
    );
  }
  zip.file(".gitignore", "node_modules/\ndist/\n.env\n.env.*\n!.env.example\n");
  zip.file(
    "AGENTS.md",
    "# Project handoff\n\nRead the PRD supplied by the user, inspect this starter, replace all demo copy, implement only the agreed scope, and verify real behavior before delivery. Preserve user decisions and never claim the demo contact form is a live integration.\n",
  );
  zip.file(
    "LICENSE",
    "MIT License\n\nCopyright (c) 2026 Rakit contributors\n\nPermission is hereby granted, free of charge, to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of this software, subject to retaining this notice. THE SOFTWARE IS PROVIDED AS IS, WITHOUT WARRANTY OF ANY KIND.\n",
  );
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
