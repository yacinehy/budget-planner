// Génère les captures d'écran du README (docs/screenshots/*.png) à partir du compte de démo local.
// Pilote le Chrome installé (profil temporaire, rien à télécharger) via le protocole DevTools.
//
// Prérequis : Supabase local démarré, `npm run seed:demo`, `npm run dev` sur http://localhost:3000.
// Usage : npm run screenshots        (CHROME_PATH=… si Chrome n'est pas au chemin macOS habituel)
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const SITE = process.env.SITE_URL ?? "http://localhost:3000";
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = new URL("../docs/screenshots/", import.meta.url).pathname;
const DEMO = { email: "demo@budget.test", password: process.env.DEMO_PASSWORD ?? "demo-local-only" };
const PORT = 9333;

const isLocal = (u) => /localhost|127\.0\.0\.1/.test(u ?? "");
if (!isLocal(SITE) || !isLocal(process.env.NEXT_PUBLIC_SUPABASE_URL)) throw new Error("Ces captures se font sur le site et le Supabase locaux, avec le compte de démo.");
mkdirSync(OUT, { recursive: true });

// Un Chrome resté ouvert d'une exécution précédente fausserait tout (session déjà connectée) : on s'arrête.
if (await fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => true, () => false)) {
  throw new Error(`Le port ${PORT} est déjà utilisé : ferme le Chrome de la précédente exécution (pkill -f remote-debugging-port=${PORT}).`);
}

const profile = mkdtempSync(join(tmpdir(), "reste-a-vivre-chrome-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "about:blank"], {
  stdio: "ignore",
});
let cleaned = false;
const cleanup = () => {
  if (cleaned) return;
  cleaned = true;
  chrome.kill();
  try {
    // Chrome peut encore écrire dans son profil une seconde : le dossier temporaire n'est pas critique.
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
};
process.on("exit", cleanup);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" });
      const { webSocketDebuggerUrl } = await res.json();
      const ws = new WebSocket(webSocketDebuggerUrl);
      await new Promise((resolve, reject) => {
        ws.onopen = resolve;
        ws.onerror = reject;
      });
      return ws;
    } catch {
      await sleep(200);
    }
  }
  throw new Error("Chrome ne répond pas.");
}

const ws = await connect();
let nextId = 1;
const pending = new Map();
ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
};
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "erreur dans la page");
  return r.result.value;
};
const waitFor = async (expression, label, timeout = 15000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(150);
  }
  throw new Error(`Délai dépassé : ${label} (page : ${await evaluate("location.href + ' — ' + document.body.innerText.slice(0, 160).replace(/\\n/g, ' ')")})`);
};

// Remplir un champ React (valeur native + évènement), cliquer un bouton d'après son texte.
const helpers = `
  window.__set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  window.__click = (text, root = document) => { const b = [...root.querySelectorAll('button, a, label, span')].find((n) => n.textContent.trim() === text); if (!b) throw new Error('introuvable : ' + text); b.click(); };
`;

async function goto(path) {
  await send("Page.navigate", { url: SITE + path });
  await waitFor("document.readyState === 'complete'", `chargement ${path}`);
  await evaluate(helpers);
}

async function viewport(width, height, mobile = false) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile });
}

async function shoot(name, { full = true } = {}) {
  await sleep(1400); // les montants et les graphiques s'animent
  if (full) {
    const height = await evaluate("Math.ceil(document.documentElement.scrollHeight)");
    await viewport(1280, Math.min(height, 1500));
    await sleep(300);
  }
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, "base64"));
  console.log("✓", name);
}

async function signIn({ email, password }) {
  await goto("/connexion");
  // On attend que React ait « réveillé » le formulaire, sinon le clic part avant que l'appli l'écoute.
  await waitFor("(() => { const el = document.querySelector('#email'); return el && Object.keys(el).some((k) => k.startsWith('__reactProps')); })()", "formulaire de connexion");
  await evaluate(`__set(document.querySelector('#email'), ${JSON.stringify(email)}); __set(document.querySelector('#password'), ${JSON.stringify(password)}); document.querySelector('form button[type=submit]').click();`);
  await waitFor("location.pathname === '/'", "connexion");
}

const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
let tempCreated = false;
// Le compte jetable de l'installation guidée disparaît avec ses données, même si le script échoue.
async function deleteTempAccount() {
  if (!tempCreated) return;
  tempCreated = false;
  await anon.rpc("delete_my_account");
}

try {
  await send("Page.enable");

  // ── Installation guidée : un compte jetable, supprimé à la fin ──
  const temp = { email: `captures-${Date.now()}@budget.test`, password: "Captures-2026-ok" };
  const created = await anon.auth.signUp(temp);
  if (created.error) throw created.error;
  tempCreated = true;
  await viewport(1280, 800);
  await signIn(temp);
  await waitFor("document.querySelector('#etape-titre')", "installation guidée");
  await shoot("installation-1-paie", { full: false });
  await evaluate("__click('En fin de mois'); __click('Continuer')");
  await waitFor("document.querySelector('#etape-titre')?.textContent.includes('reçois chaque')", "étape revenus");
  await evaluate(`__set(document.querySelector("input[inputmode=decimal]"), '1650'); __click('+ CAF')`);
  await sleep(300);
  await evaluate(`__set([...document.querySelectorAll("input[inputmode=decimal]")].at(-1), '210'); __click('Continuer')`);
  await waitFor("document.querySelector('#etape-titre')?.textContent.includes('part tout seul')", "étape dépenses fixes");
  await evaluate(`__click('+ Loyer')`);
  await sleep(300);
  await evaluate(`__set([...document.querySelectorAll("input[inputmode=decimal]")].at(-1), '690'); __click('+ Électricité')`);
  await sleep(300);
  await evaluate(`__set([...document.querySelectorAll("input[inputmode=decimal]")].at(-1), '62'); __click('Continuer')`);
  await waitFor("document.querySelector('#etape-titre')?.textContent.includes('où en es-tu')", "dernière étape");
  await evaluate(`__set(document.querySelector("input[inputmode=decimal]"), '1180'); __click('Loyer')`);
  await shoot("installation-2-aujourdhui", { full: false });
  await deleteTempAccount();
  await send("Network.clearBrowserCookies");

  // ── Compte de démo, bureau ──
  await viewport(1280, 800);
  await signIn(DEMO);
  await waitFor("document.querySelector('#hero-titre')", "accueil");
  await shoot("accueil");
  for (const [name, path, ready] of [
    ["depenses", "/depenses", "document.querySelector('main h1')"],
    ["budget", "/budget", "document.querySelector('main h1')"],
    ["epargne", "/epargne", "document.querySelector('main h1')"],
    ["envies", "/envies", "document.querySelector('main h1')"],
  ]) {
    await goto(path);
    await waitFor(ready, name);
    await shoot(name);
  }

  // Prévoir un achat : le panneau ouvert, avec son aperçu.
  await goto("/envies");
  await waitFor("document.querySelector('main h1')", "envies");
  await evaluate("__click('Prévoir l\\'achat')");
  await waitFor("document.querySelector('[id$=-plan]')", "panneau d'achat");
  await shoot("envies-prevoir");

  // ── Compte de démo, téléphone ──
  await viewport(390, 844, true);
  await goto("/");
  await waitFor("document.querySelector('#hero-titre')", "accueil mobile");
  await shoot("mobile-accueil", { full: false });
  await evaluate("__click('Ce n\\'est pas le bon montant ? Mets-le à jour')");
  await waitFor("document.querySelector('dialog[open] #recalage-titre')", "fenêtre du montant");
  await evaluate("__set(document.querySelector('dialog[open] input[inputmode=decimal]'), '420')");
  await sleep(600);
  await shoot("mobile-montant", { full: false });

  // ── Image de partage du dépôt (1280×640, à téléverser dans Settings › Social preview) ──
  const img = (file) => `data:image/png;base64,${readFileSync(join(OUT, file)).toString("base64")}`;
  const card = `<!doctype html><meta charset="utf-8">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Instrument+Sans:wght@400;500;600&display=swap">
    <style>
      * { box-sizing: border-box; margin: 0; }
      body { width: 1280px; height: 640px; overflow: hidden; position: relative; background: #eef2f8; color: #10162b; font-family: "Instrument Sans", sans-serif; }
      .copy { position: absolute; left: 72px; top: 76px; width: 520px; }
      .logo { font: 800 30px "Bricolage Grotesque"; letter-spacing: -0.02em; } .logo i { color: #2f54eb; font-style: normal; }
      h1 { margin-top: 56px; font: 800 70px/1.02 "Bricolage Grotesque"; letter-spacing: -0.035em; }
      h1 span { color: #2f54eb; }
      p { margin-top: 26px; font-size: 24px; line-height: 1.4; color: #5b6478; }
      .chips { position: absolute; left: 72px; bottom: 64px; display: flex; gap: 10px; }
      .chips b { padding: 9px 18px; border-radius: 999px; background: #fff; font: 600 18px "Instrument Sans"; box-shadow: 0 1px 2px #10162b0a, 0 8px 24px -14px #10162b40; }
      .desk { position: absolute; left: 640px; top: 70px; width: 700px; height: 600px; border-radius: 28px; overflow: hidden; background: #eef2f8; box-shadow: 0 30px 80px -30px #10162b66, 0 0 0 1px #10162b10; }
      .desk img { width: 1060px; display: block; }
      .phone { position: absolute; left: 560px; top: 250px; width: 232px; border-radius: 34px; overflow: hidden; border: 7px solid #10162b; box-shadow: 0 30px 70px -20px #10162b88; background: #fff; }
      .phone img { width: 100%; display: block; }
    </style>
    <div class="copy"><div class="logo">Reste à vivre<i>.</i></div><h1>Combien puis&#8209;je encore <span>dépenser ?</span></h1><p>Un budget mensuel qui répond à cette seule question, même si tu ne notes pas tout.</p></div>
    <div class="chips"><b>Next.js</b><b>TypeScript</b><b>Supabase</b></div>
    <div class="desk"><img src="${img("accueil.png")}"></div>
    <div class="phone"><img src="${img("mobile-accueil.png")}"></div>`;
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 640, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: `data:text/html;base64,${Buffer.from(card).toString("base64")}` });
  await waitFor("document.readyState === 'complete' && document.fonts.status === 'loaded'", "image de partage");
  await sleep(700);
  const social = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(new URL("../docs/social-preview.png", import.meta.url).pathname, Buffer.from(social.data, "base64"));
  console.log("✓ social-preview");
} catch (error) {
  console.error("✗", error.message);
  process.exitCode = 1;
} finally {
  await deleteTempAccount().catch(() => {});
  ws.close();
  cleanup();
}
console.log(`Captures dans ${OUT}`);
