// Bulk-adds every picture in ../product-images to the three product sections through the real API.
// Run it yourself so your admin password stays in your own terminal:
//   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=secret node scripts/bulkAddProducts.js
// Add DRY_RUN=1 to only list what would be created.
import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const API = process.env.API_URL || "http://localhost:5000/api";
const DIR = resolve(import.meta.dirname, "../../product-images");

// EDIT THESE: old / new rate per section (new must be lower than old)
const SECTIONS = [
  { section: "top", label: "Top Selling Products", oldRate: 999, newRate: 499 },
  { section: "nameVibe", label: "Your Name, Your Vibe", oldRate: 999, newRate: 549 },
  { section: "deal", label: "Exclusive Deal Of The Week", oldRate: 1299, newRate: 399 },
];

// All .jpg / .jpeg / .png / .webp files in the folders under product-images
const files = readdirSync(DIR, { recursive: true })
  .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
  .sort();
console.log(`${files.length} pictures x ${SECTIONS.length} sections = ${files.length * SECTIONS.length} products`);
if (process.env.DRY_RUN) process.exit(0);

async function login() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Login failed");
  return data.token;
}

const token = await login();
let ok = 0;
let failed = 0;
for (const s of SECTIONS) {
  for (const [i, file] of files.entries()) {
    const type = /\.png$/i.test(file) ? "image/png" : /\.webp$/i.test(file) ? "image/webp" : "image/jpeg";
    const fd = new FormData();
    fd.append("description", `Phone Case ${i + 1}`);
    fd.append("stock", "10");
    fd.append("status", "active");
    fd.append("device", "Universal");
    fd.append("section", s.section);
    fd.append("oldRate", String(s.oldRate));
    fd.append("newRate", String(s.newRate));
    fd.append("image", new Blob([await readFile(join(DIR, file))], { type }), file.split(/[\\/]/).pop());
    const res = await fetch(`${API}/products`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
    if (res.ok) ok++;
    else {
      failed++;
      console.error(`FAILED ${s.label} / ${file}: ${(await res.json().catch(() => ({}))).message}`);
    }
  }
  console.log(`${s.label}: done`);
}
console.log(`Created ${ok}, failed ${failed}`);
