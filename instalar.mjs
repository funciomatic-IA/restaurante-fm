/*! SELLO FUNCIOMATIC · Restaurante FM · © 2026 FuncioMatic · Todos los derechos reservados. */
/* EL INSTALADOR DE Restaurante FM. Un solo comando dice siempre cuál es el paso que sigue:

     node instalar.mjs              ¿en qué voy? y el paso que sigue
     node instalar.mjs clave        abre el paquete con la clave de instalación (se escribe en un archivo, no en el chat)
     node instalar.mjs ficha  --nombre "…" --correo "…" --whatsapp "…" [--dominio …] [--direccion "…"] [--horario "…"] [--lema "…"] [--mesas 12] [--logo ruta.png] [--icono ruta.png]
     node instalar.mjs probar       lo prende en esta computadora, con su propia base de prueba
     node instalar.mjs entrar       da una dirección y un código para abrir la cuenta de Cloudflare del negocio, desde el celular o aquí (salir: la cierra)
     node instalar.mjs publicar --cuenta <id>   lo pone en internet, en la cuenta de Cloudflare del negocio
     node instalar.mjs codigo       un código para que el dueño entre a su panel (dura 20 minutos)
     node instalar.mjs correos      guarda la llave de Resend del negocio, para que el código llegue solo a su correo
     node instalar.mjs actualizar   pasa su sistema a la versión nueva, sin tocar lo que el dueño ya guardó

   Lo del negocio queda en local/ y no se sube a ningún repositorio. No pide ni guarda contraseñas. Necesita Node 22.13 o más nuevo. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const AQUI = process.env.FM_CARPETA || path.dirname(fileURLToPath(import.meta.url));
const SIS = path.join(AQUI, "sistema"), LOC = path.join(AQUI, "local"), DAT = path.join(LOC, "datos"), ARM = path.join(AQUI, "armado"), FICHA = path.join(LOC, "ficha.json"), CLAVE = path.join(AQUI, "clave.txt");
const VACIO = { slug: "local-por-instalar", dominio: "negocio-por-instalar.pe" };   // lo que el paquete trae en lugar del nombre y la dirección
const TEXTO = /\.(js|json|html|css|svg|txt|webmanifest|toml)$/i, PUERTO = Number(process.env.FM_PUERTO) || 8788;
/* La cuenta donde vive la casa de FuncioMatic (su huella, no el número): ahí no se instala a un cliente por error. */
const CUENTA_DE_LA_CASA = "16dffda267bf9c1ae4c3dcb2b71fa463b55b97199667567c089df264efc99672";

const falla = (m) => Object.assign(new Error(m), { mia: true });
const di = (...x) => console.log(...x);
const leer = (p) => fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""), json = (p) => JSON.parse(leer(p));
const escribir = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
const recorrer = (d, pre = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorrer(path.join(d, e.name), pre + e.name + "/") : [pre + e.name]));
const ficha = () => (fs.existsSync(FICHA) ? json(FICHA) : null);
const guardar = (f) => escribir(FICHA, JSON.stringify(f, null, 1) + "\n");
const sql = (v) => (v === null || v === undefined || v === "" ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'");
/* Su dirección: la de Cloudflare, y su dominio recién cuando ya contesta (antes, un QR impreso con él no abriría). */
/* La de Cloudflare se lee de su cuenta: si <proyecto>.pages.dev ya era de otro, le dan una parecida (f.nube). */
const nube = (f) => f.nube || f.proyecto + ".pages.dev";
const casa = (f) => (f.dominio && f.en_dominio ? f.dominio : nube(f));
const versionEn = async (host) => { try { return (await (await fetch("https://" + host + "/version.json?x=" + Date.now())).json()).v || null; } catch (e) { return null; } };

/* ---- 1 · EL PAQUETE Y SU CLAVE ---- */
const limpiaClave = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export function abrir(paquete, clave) {
  const marca = Buffer.from("FMPAQ1\n"), b = Buffer.isBuffer(paquete) ? paquete : fs.readFileSync(paquete);
  if (!b.subarray(0, 7).equals(marca)) throw falla("sistema.fm no es un paquete de FuncioMatic: vuelve a bajar el repositorio.");
  const sal = b.subarray(7, 23), iv = b.subarray(23, 35), sello = b.subarray(35, 51), llave = crypto.scryptSync(limpiaClave(clave), sal, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1048576 });
  const d = crypto.createDecipheriv("aes-256-gcm", llave, iv); d.setAuthTag(sello);
  let claro; try { claro = Buffer.concat([d.update(b.subarray(51)), d.final()]); } catch (e) { throw falla("Esa clave no abre esta versión. Revísala con FuncioMatic."); }
  return JSON.parse(zlib.gunzipSync(claro).toString("utf8"));
}
function desempacar(clave) {
  const P = abrir(path.join(AQUI, "sistema.fm"), clave);
  fs.rmSync(SIS, { recursive: true, force: true });
  for (const [rel, b64] of Object.entries(P.archivos)) {
    const a = path.join(SIS, rel);
    if (!path.resolve(a).startsWith(path.resolve(SIS) + path.sep)) throw falla("El paquete trae una ruta rara: " + rel);
    fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a, Buffer.from(b64, "base64"));
  }
  escribir(path.join(SIS, ".version.json"), JSON.stringify({ v: P.v, rubro: P.rubro }) + "\n");
  di("✓ Paquete abierto: " + Object.keys(P.archivos).length + " archivos, versión " + dia(P.v) + ".");
}
/* La clave se escribe en un archivo que se abre solo, para que no quede en el chat ni en el historial de la consola. Al abrir, el archivo se borra. */
async function pedirClave() {
  if (process.env.FM_CLAVE) return desempacar(process.env.FM_CLAVE);
  const nota = "Pega aquí abajo la clave de instalación, guarda (Ctrl + S) y cierra:\r\n\r\n";
  fs.writeFileSync(CLAVE, "\uFEFF" + nota);
  const [app, ...a] = process.platform === "win32" ? ["notepad.exe", CLAVE] : process.platform === "darwin" ? ["open", "-e", CLAVE] : ["xdg-open", CLAVE];
  if (!process.env.FM_SIN_VENTANA) spawn(app, a, { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
  di("Se abrió el archivo clave.txt: pega ahí la clave, guarda y cierra. Espero hasta 10 minutos. Si no se abrió, está en esta misma carpeta.");
  let antes = ""; const fin = Date.now() + 600000;
  try {
    while (Date.now() < fin) {
      await new Promise((s) => setTimeout(s, 700));
      const c = limpiaClave(leer(CLAVE).split(/\r?\n/).filter((l) => l.trim() && !l.includes(":")).pop());
      if (c.length < 16 || c === antes) continue;
      antes = c;
      try { return desempacar(c); } catch (e) { if (!e.mia) throw e; di("✗ " + e.message + " Corrígela en el archivo y guarda otra vez."); }
    }
    throw falla("Se acabó la espera. Vuelve a correr: node instalar.mjs clave");
  } finally { fs.rmSync(CLAVE, { force: true }); }
}
const RUBRO = () => json(path.join(SIS, ".version.json")).rubro;
const version = () => (fs.existsSync(path.join(SIS, ".version.json")) ? json(path.join(SIS, ".version.json")).v : null);
const ultima = () => json(path.join(AQUI, "version.json")).v;
const dia = (v) => (/^\d{14}$/.test(v || "") ? v.slice(6, 8) + "-" + v.slice(4, 6) + "-" + v.slice(0, 4) + " " + v.slice(8, 10) + ":" + v.slice(10, 12) : "sin fecha");

/* ---- 2 · LA FICHA DEL NEGOCIO ---- */
const slugDe = (n) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/, "");
const medidas = (f) => { const b = fs.readFileSync(f); if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) throw falla(path.basename(f) + " no es un PNG."); return [b.readUInt32BE(16), b.readUInt32BE(20), b.length]; };
export function hacerFicha(op) {
  if (!version()) throw falla("Primero se abre el paquete: node instalar.mjs clave");
  const f = ficha() || {}, nueva = !f.slug, pon = (k, v) => { if (v !== undefined) f[k] = String(v).trim(); };
  for (const k of ["nombre", "direccion", "horario", "lema"]) pon(k, op[k]);
  if (!f.nombre) throw falla("Falta el nombre del negocio: --nombre \"…\"");
  if (nueva) { f.slug = slugDe(op.slug || f.nombre); f.proyecto = f.slug; if (f.slug.length < 3) throw falla("Dale una dirección corta: --slug la-esquina"); }
  if (op.proyecto !== undefined) { if (f.creado || f.base_id) throw falla("Su proyecto ya existe en Cloudflare: no se le cambia el nombre."); f.proyecto = slugDe(op.proyecto); }
  if (op.correo !== undefined) { f.correo = op.correo.trim().toLowerCase(); if (!/^[^@\s'"]+@[^@\s'"]+\.[a-z]{2,}$/.test(f.correo)) throw falla("Ese correo no parece un correo: " + op.correo); }
  if (!f.correo) throw falla("Falta el correo del dueño (con él entra a su panel): --correo …");
  if (op.whatsapp !== undefined) { const w = op.whatsapp.replace(/\D/g, ""); f.whatsapp = w.length === 9 ? "51" + w : w; if (!/^\d{10,15}$/.test(f.whatsapp)) throw falla("El WhatsApp va con sus 9 números."); }
  if (op.dominio !== undefined) { f.en_dominio = false; f.dominio = op.dominio.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, ""); if (f.dominio && !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(f.dominio)) throw falla("Ese dominio no parece un dominio: " + op.dominio); }
  if (op.mesas !== undefined && RUBRO() !== "restaurante") throw falla("Este sistema no lleva mesas: quita --mesas.");
  if (op.mesas !== undefined) { f.mesas = Math.round(Number(op.mesas)); if (!(f.mesas >= 0 && f.mesas <= 200)) throw falla("¿Cuántas mesas? Un número de 0 a 200."); }
  for (const k of ["logo", "icono"]) if (op[k] !== undefined) {
    const [w, h, kb] = medidas(path.resolve(op[k]));
    if (k === "icono" && (w !== h || w < 192)) throw falla("El ícono va cuadrado, de 512 por 512 (este mide " + w + " por " + h + ").");
    if (kb > 3 * 1048576) throw falla("Ese " + k + " pesa más de 3 MB: achícalo.");
    fs.mkdirSync(DAT, { recursive: true }); fs.copyFileSync(path.resolve(op[k]), path.join(DAT, k + ".png")); f[k] = [w, h];
  }
  /* Sus archivos: nacen una vez de la plantilla; después solo se les cambia lo que dice la ficha. */
  for (const k of ["empresa", "carta", "vitrina"]) if (!fs.existsSync(path.join(DAT, k + ".json"))) escribir(path.join(DAT, k + ".json"), leer(path.join(SIS, "plantilla", k + ".json")).split(VACIO.slug).join(f.slug));
  const E = json(path.join(DAT, "empresa.json")), C = json(path.join(DAT, "carta.json")), I = (E.identidad = E.identidad || {}), K = (E.contacto = E.contacto || {});
  Object.assign(I, { nombre_comercial: f.nombre, firma: f.nombre }, f.lema ? { lema: f.lema } : {}, f.logo ? { logo: "/datos/" + f.slug + "/logo.png" } : {});
  if (f.whatsapp) { K.whatsapp = f.whatsapp; K.telefono = f.whatsapp.replace(/^51(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3"); }
  if (f.direccion) K.direccion = f.direccion; if (f.horario) K.horario = f.horario;
  E.slug = f.slug; E.textos = { ...E.textos, intro_whatsapp: json(path.join(SIS, "plantilla/empresa.json")).textos.intro_whatsapp.replace(/^Hola .*?, /, () => "Hola " + f.nombre + ", ") };
  if (f.mesas !== undefined) C.servicio = { ...C.servicio, mesas: f.mesas };
  escribir(path.join(DAT, "empresa.json"), JSON.stringify(E, null, 1) + "\n"); escribir(path.join(DAT, "carta.json"), JSON.stringify(C, null, 1) + "\n");
  guardar(f);
  return f;
}

/* ---- 3 · ARMARLO: el paquete con su nombre, su dirección y sus datos ---- */
/* Mientras no hay logo, un dibujo de su rubro (un plato, una gota) con los colores de su ficha: así la app de prueba también se puede
   instalar. Con él no se publica. */
const DIBUJOS = { restaurante: (x, y) => { const r = Math.hypot(x, y); return r < 0.2 || (r > 0.27 && r < 0.33); },
  detailing: (x, y) => Math.hypot(x, y - 0.08) < 0.2 || (y > -0.32 && y <= 0.0017 && Math.abs(x) < 0.573 * (y + 0.32)) };
function sinLogo(n, marca) {
  const px = Buffer.alloc(n * (n * 3 + 1)), m = (n - 1) / 2, va = DIBUJOS[RUBRO()] || DIBUJOS.restaurante, rgb = (h, o) => (/^#[0-9a-f]{6}$/i.test(h || "") ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : o), claro = rgb(marca.fondo, [251, 248, 243]), tinta = rgb(marca.texto, [43, 38, 34]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) px.set(va((x - m) / n, (y - m) / n) ? claro : tinta, y * (n * 3 + 1) + 1 + x * 3);
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
  const trozo = (t, d) => { const a = Buffer.alloc(8), z = Buffer.alloc(4); a.writeUInt32BE(d.length, 0); a.write(t, 4); z.writeUInt32BE(crc(Buffer.concat([a.subarray(4), d]))); return Buffer.concat([a, d, z]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(n, 0); cab.writeUInt32BE(n, 4); cab.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", cab), trozo("IDAT", zlib.deflateSync(px)), trozo("IEND", Buffer.alloc(0))]);
}
export function armar({ prueba } = {}) {
  const f = ficha(); if (!f) throw falla("Falta la ficha del negocio: node instalar.mjs ficha --nombre \"…\" --correo … --whatsapp …");
  for (const x of ["publico", "functions"]) fs.rmSync(path.join(ARM, x), { recursive: true, force: true });
  const cambiar = (t) => t.split("acceso@avisos." + VACIO.dominio).join(f.dominio ? "acceso@avisos." + f.dominio : "acceso@avisos.funciomatic.com").split(VACIO.slug).join(f.slug).split(VACIO.dominio).join(casa(f));
  for (const x of ["publico", "functions"]) for (const rel of recorrer(path.join(SIS, x))) {
    const de = path.join(SIS, x, rel), a = path.join(ARM, x, cambiar(rel)); fs.mkdirSync(path.dirname(a), { recursive: true });
    if (TEXTO.test(rel) && !rel.startsWith("vendor/")) fs.writeFileSync(a, cambiar(leer(de))); else fs.copyFileSync(de, a);
  }
  const PUB = path.join(ARM, "publico"), D = path.join(PUB, "datos", f.slug), E = json(path.join(DAT, "empresa.json")), fondo = (E.marca || {}).fondo || "#ffffff";
  fs.rmSync(D, { recursive: true, force: true }); fs.cpSync(DAT, D, { recursive: true });
  E.identidad.dominio = casa(f); escribir(path.join(D, "empresa.json"), JSON.stringify(E));
  const propio = fs.existsSync(path.join(DAT, "icono.png")) ? path.join(DAT, "icono.png") : f.logo && f.logo[0] === f.logo[1] && f.logo[0] >= 192 ? path.join(DAT, "logo.png") : null;
  const lado = propio ? medidas(propio)[0] : 512, img = propio ? fs.readFileSync(propio) : sinLogo(512, E.marca || {});
  for (const s of ["32", "192", "512", "maskable"]) fs.writeFileSync(path.join(D, "icono-" + s + ".png"), img);
  const icono = (s, mas) => ({ src: "/datos/" + f.slug + "/icono-" + s + ".png", sizes: lado + "x" + lado, type: "image/png", ...(mas ? { purpose: "maskable" } : {}) });
  const M = { id: "/" + f.slug, name: f.nombre, short_name: f.nombre.slice(0, 18), description: (E.identidad || {}).lema || "", start_url: "/?cliente=" + f.slug, scope: "/", display: "standalone", background_color: fondo, theme_color: fondo, lang: "es-PE", icons: [icono("512"), icono("maskable", 1)] };
  escribir(path.join(PUB, "manifest-" + f.slug + ".webmanifest"), JSON.stringify(M, null, 1));
  escribir(path.join(PUB, "manifest-" + f.slug + "-local.webmanifest"), JSON.stringify({ ...M, id: M.id + "-local", start_url: "/inicio?cliente=" + f.slug + "&app=1", description: "Mozo, cocina, caja y tu negocio, en un solo lugar" }, null, 1));
  const I = json(path.join(PUB, "datos/inquilinos.json")), yo = I.inquilinos[0];
  Object.assign(yo, { nombre: f.nombre, dominios: [...new Set([f.dominio, f.dominio && "www." + f.dominio, nube(f), prueba && f.slug + ".localhost"].filter(Boolean))], dominio_principal: casa(f) });
  escribir(path.join(PUB, "datos/inquilinos.json"), JSON.stringify(I, null, 1) + "\n");
  escribir(path.join(ARM, "wrangler.toml"), ["# " + f.nombre + " · armado por Restaurante FM. No se edita a mano: se vuelve a armar.", "name = \"" + f.proyecto + "\"", "pages_build_output_dir = \"publico\"", "compatibility_date = \"2026-09-01\"", "",
    "[[d1_databases]]", "binding = \"DB\"", "database_name = \"" + f.proyecto + "\"", "database_id = \"" + (f.base_id || "00000000-0000-0000-0000-000000000000") + "\"", ""].join("\n"));
  const nombran = recorrer(ARM).filter((r) => TEXTO.test(r) && !r.startsWith(".") && (leer(path.join(ARM, r)).includes(VACIO.slug) || leer(path.join(ARM, r)).includes(VACIO.dominio)));
  if (nombran.length) throw falla("Quedó sin su nombre: " + nombran.slice(0, 4).join(", "));
  return { f, propio: !!propio };
}
/* Lo primero que entra a su base: el negocio y su dueño. Si ya estaban, no los toca. */
const filas = (f) => "INSERT OR IGNORE INTO talleres (slug, nombre, whatsapp) VALUES (" + [f.slug, f.nombre, f.whatsapp].map(sql).join(", ") + ");\nINSERT OR IGNORE INTO usuarios (correo, taller, rol) VALUES (" + [f.correo, f.slug, "dueno"].map(sql).join(", ") + ");\n";
/* Un código como el que llega por correo, para entrar sin esperar al correo. En la base queda su huella, no el código. Vence en 30
   minutos y se promete 20: si alguien pide otro por correo en los últimos 9, este se borra. */
function codigo(f) {
  const c = String(crypto.randomInt(0, 1000000)).padStart(6, "0"), h = crypto.createHash("sha256").update(f.correo + ":" + c).digest("hex");
  return { c, sql: "DELETE FROM codigos WHERE correo = " + sql(f.correo) + ";\nINSERT INTO codigos (correo, huella, vence) VALUES (" + sql(f.correo) + ", " + sql(h) + ", datetime('now', '+30 minutes'));\n" };
}
const comoEntrar = (f, c, donde) => "\nPARA QUE ENTRE EL DUEÑO (dura 20 minutos)\n  1. Abre " + donde + "/mi-panel\n  2. Escribe " + f.correo + " y toca «Enviarme el código»\n  3. Escribe este código: " + c.slice(0, 3) + " " + c.slice(3) + "\n";

/* ---- 4 · CLOUDFLARE, con la sesión del negocio ---- */
const W = process.env.FM_WRANGLER || "npx --yes wrangler@4", q = (x) => "\"" + String(x).replace(/"/g, "\\\"") + "\"";
/* La sesión de cada negocio vive en su propia carpeta: instalar a uno no cierra ni usa la de otro en la misma computadora. Y nada se
   escribe con npx: en un Windows nuevo, PowerShell no lo deja correr. */
function ambiente(f) {
  const g = f || ficha(); if (!g) return process.env;
  const d = path.join(process.env.FM_SESIONES || path.join(os.homedir(), ".funciomatic", "sesiones"), g.slug); fs.mkdirSync(d, { recursive: true });
  return { ...process.env, XDG_CONFIG_HOME: d, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false", ...(g.cuenta ? { CLOUDFLARE_ACCOUNT_ID: g.cuenta } : {}) };
}
const aLaVista = (args, f) => spawnSync(W + " " + args, { cwd: AQUI, shell: true, stdio: "inherit", env: ambiente(f) }).status === 0;
function wr(args, { f, entrada, calla, cwd = ARM } = {}) {
  const r = spawnSync(W + " " + args, { cwd, shell: true, encoding: "utf8", input: entrada, maxBuffer: 1 << 28, env: ambiente(f) });
  if (r.status !== 0 && !calla) throw falla("Cloudflare no aceptó «" + args.split(" ").slice(0, 3).join(" ") + "»:\n" + (r.stderr || r.stdout || "").replace(/\u001b\[[0-9;]*m/g, "").trim().split("\n").slice(0, 8).join("\n"));
  return { ok: r.status === 0, t: r.stdout || "" };
}
const datosDe = (t) => { const i = t.search(/[[{]/); try { return JSON.parse(t.slice(i)); } catch (e) { return null; } };
const esLaCasa = (id) => crypto.createHash("sha256").update(id).digest("hex") === CUENTA_DE_LA_CASA;
const abierta = () => { const s = datosDe(wr("whoami --json", { calla: 1, cwd: AQUI }).t); return s && s.loggedIn ? s.accounts || [] : null; };
function entrar() {
  const f = ficha(); if (!f) throw falla("Primero la ficha del negocio: node instalar.mjs ficha …");
  let c = abierta();
  if (!c) {
    /* Con código y no con la ventana de siempre: esa da 2 minutos y solo vale en esta computadora. Así el dueño lo aprueba en su celular, donde ya tiene su cuenta abierta. Y no se abre solo el navegador de aquí: puede tener abierta la cuenta de otro. */
    di("La persona abre la dirección que sale abajo —en su celular o aquí—, entra con la cuenta de Cloudflare DEL NEGOCIO, revisa que el código sea el mismo y toca «Allow». Tiene 5 minutos.");
    if (!aLaVista("login --device --browser=false", f) || !(c = abierta())) throw falla("No se llegó a entrar. Vuelve a correr: node instalar.mjs entrar");
  }
  const suyas = c.filter((x) => !esLaCasa(x.id));
  if (!suyas.length) { aLaVista("logout", f); throw falla("Esa es la cuenta de FuncioMatic y el negocio va en la suya. Ya la cerré aquí: vuelve a correr «node instalar.mjs entrar» y apruébalo donde esté abierta la del negocio."); }
  di("✓ Cuenta abierta para " + f.nombre + ": " + suyas.map((x) => x.name).join(", ") + "\n  Si no es la del negocio: node instalar.mjs salir\n  Sigue: node instalar.mjs publicar");
}
function salir() {
  const f = ficha(); if (!f) throw falla("Todavía no hay ninguna cuenta abierta.");
  if (abierta() && !aLaVista("logout", f)) throw falla("No se pudo cerrar la cuenta.");
  di("✓ Cerrada. Para entrar con la del negocio: node instalar.mjs entrar");
}
function ponerCorreos() {
  const f = ficha(); if (!f || !f.publicado) throw falla("Primero se publica: node instalar.mjs publicar");
  cuenta(f); di("Pega aquí la llave de Resend del negocio (no se ve mientras la pegas) y toca Enter.");
  if (!aLaVista("pages secret put RESEND_API_KEY --project-name " + f.proyecto, f)) throw falla("La llave no quedó guardada.");
  di("✓ Guardada. Sale con la próxima publicación: node instalar.mjs publicar");
}
function cuenta(f, pedida) {
  const s = { accounts: abierta() };
  if (!s.accounts) throw falla("Falta entrar a Cloudflare con la cuenta DEL NEGOCIO: node instalar.mjs entrar");
  const cuentas = s.accounts || [], id = pedida || f.cuenta;
  const lista = cuentas.map((c) => "  " + c.id + "  " + c.name).join("\n");
  if (!id) throw falla("Confirma que esta cuenta es del negocio y repite con su número:\n" + lista + "\n  node instalar.mjs publicar --cuenta <número>");
  const c = cuentas.find((x) => x.id === id);
  if (!c) throw falla("Esta sesión no puede entrar a la cuenta " + id + ". Las que tiene:\n" + lista);
  if (esLaCasa(id)) throw falla("Esa es la cuenta de FuncioMatic. El negocio va en la suya: node instalar.mjs salir, y entra con la de él.");
  if (f.cuenta && f.cuenta !== id) throw falla("Este negocio ya vive en la cuenta " + f.cuenta + ": no se instala en otra.");
  return c;
}
const enBase = (f, texto) => { const a = path.join(ARM, ".paso.sql"); escribir(a, texto); try { wr("d1 execute " + f.proyecto + " --remote --yes --file=.paso.sql", { f }); } finally { fs.rmSync(a, { force: true }); } };
const consulta = (f, s) => { const j = datosDe(wr("d1 execute " + f.proyecto + " --remote --json --command " + q(s), { f }).t); if (!j || !j[0] || !j[0].results) throw falla("No pude leer su base."); return j[0].results; };
/* Su base crece con cada versión: las tablas nuevas se crean y a las de antes se les suma la columna que les falte. Nunca se borra nada. */
export async function columnasQueFaltan(nuevo, suyas) {
  process.removeAllListeners("warning");   // Node avisa en inglés que su base de datos es nueva: aquí solo compara tablas
  const { DatabaseSync } = await import("node:sqlite"), a = new DatabaseSync(":memory:"), b = new DatabaseSync(":memory:"), out = [];
  a.exec(nuevo); suyas.forEach((s) => { try { b.exec(s); } catch (e) { /* índice de una tabla que no está */ } });
  const cols = (db, t) => db.prepare("PRAGMA table_info(" + t + ")").all();
  for (const { name: t } of a.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'").all()) {
    const tiene = new Set(cols(b, t).map((c) => c.name)); if (!tiene.size) continue;
    for (const c of cols(a, t)) if (!tiene.has(c.name)) {
      const fijo = c.dflt_value !== null && !/\(/.test(c.dflt_value) ? " DEFAULT " + c.dflt_value : "";
      out.push("ALTER TABLE " + t + " ADD COLUMN " + c.name + " " + c.type + (c.notnull && fijo ? " NOT NULL" : "") + fijo + ";");
    }
  }
  a.close(); b.close(); return out;
}
/* Su proyecto en Cloudflare. Nunca se publica encima de otra cosa suya: si ya había uno con ese nombre y no contesta como este sistema, se frena. */
async function ponerProyecto(f) {
  const busca = () => (datosDe(wr("pages project list --json", { f }).t) || []).find((x) => x["Project Name"] === f.proyecto);
  const dir = (p) => String(p["Project Domains"] || "").split(/,\s*/).find((d) => /^[a-z0-9-]+\.pages\.dev$/.test(d));
  let p = busca();
  if (p && !f.creado && !f.publicado && !/^\d{14}$/.test((await versionEn(dir(p) || nube(f))) || "")) throw falla("En esa cuenta ya hay algo publicado con el nombre «" + f.proyecto + "» y no es este sistema. No lo toco. Ponle otro nombre y repite:\n  node instalar.mjs ficha --proyecto " + f.proyecto.slice(0, 24) + "-app");
  if (!p) { wr("pages project create " + f.proyecto + " --production-branch main", { f }); f.creado = true; guardar(f); p = busca(); if (!p) throw falla("Su proyecto no quedó creado."); di("✓ Su proyecto: " + f.proyecto); }
  f.creado = true;
  const d = dir(p); if (d && d !== nube(f)) { f.nube = d; di("  La dirección " + f.proyecto + ".pages.dev ya era de otro: la suya es " + d); }
  guardar(f);
}
async function ponerAlDia(f) {
  const nuevo = leer(path.join(SIS, "base/esquema.sql")), suyas = consulta(f, "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND type = 'table' AND name NOT GLOB '_cf*' AND name NOT GLOB 'sqlite*' AND name NOT GLOB 'd1_*'").map((x) => x.sql);
  if (suyas.length && !suyas.some((s) => /^CREATE TABLE\s+(IF NOT EXISTS\s+)?["'`[]?talleres\b/i.test(s))) { delete f.base_id; guardar(f); throw falla("La base «" + f.proyecto + "» de esa cuenta tiene datos de otra cosa. No la toco: avísale a FuncioMatic."); }
  const mas = suyas.length ? await columnasQueFaltan(nuevo, suyas) : [];
  enBase(f, (mas.length ? mas.join("\n") + "\n" : "") + nuevo);
  di("✓ Su base está al día" + (suyas.length ? " (" + mas.length + " columnas nuevas)." : ": creada."));
}
/* Las llaves que el sistema se hace solo. Se crean aquí, van directo a su Cloudflare y no quedan en esta computadora. */
export function llaves() {
  const j = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" }), b = (x) => Buffer.from(x, "base64url");
  return { VAPID_PUBLICA: Buffer.concat([Buffer.from([4]), b(j.x), b(j.y)]).toString("base64url"), VAPID_PRIVADA: JSON.stringify({ kty: "EC", crv: "P-256", d: j.d, x: j.x, y: j.y }), MONEDAS_LLAVE: crypto.randomBytes(32).toString("hex"), PIN_LLAVE: crypto.randomBytes(32).toString("hex"), CODIGO_LLAVE: crypto.randomBytes(32).toString("hex") };
}
function ponerLlaves(f) {
  const hay = wr("pages secret list --project-name " + f.proyecto, { f, calla: 1 }).t, L = llaves();
  if (/VAPID_PUBLICA/.test(hay) !== /VAPID_PRIVADA/.test(hay)) throw falla("En Cloudflare está solo una de las dos llaves de los avisos. Bórralas las dos y repite.");
  const faltan = Object.keys(L).filter((k) => !hay.includes(k));
  if (faltan.length) wr("pages secret bulk --project-name " + f.proyecto, { f, entrada: JSON.stringify(Object.fromEntries(faltan.map((k) => [k, L[k]]))) });
  di("✓ Llaves de avisos y de PIN: " + (faltan.length ? faltan.length + " puestas en su Cloudflare." : "ya estaban."));
  return /RESEND_API_KEY/.test(hay);
}
async function subir(f) {
  wr("pages deploy publico --project-name " + f.proyecto + " --branch main --commit-dirty=true", { f });
  const url = "https://" + nube(f), v = json(path.join(ARM, "publico/version.json")).v, tope = Date.now() + (Number(process.env.FM_ESPERA) || 90) * 1000;
  let visto = null;
  while (Date.now() < tope && visto !== v) { visto = await versionEn(nube(f)); if (visto !== v) await new Promise((s) => setTimeout(s, 2500)); }
  if (visto !== v) throw falla("Se subió, pero " + url + " todavía no contesta con la versión nueva. Espera unos minutos y corre: node instalar.mjs");
  f.publicado = { v, fecha: new Date().toISOString().slice(0, 10) }; guardar(f);
  di("✓ En vivo y comprobado: " + url);
  return url;
}
async function publicar(op) {
  const f0 = ficha(); if (!f0) throw falla("Falta la ficha del negocio: node instalar.mjs ficha …");
  const faltan = [["logo", f0.logo, "su logo (--logo)"], ["w", f0.whatsapp, "su WhatsApp (--whatsapp)"]].filter((x) => !x[1]).map((x) => x[2]);
  if (faltan.length) throw falla("Antes de salir a internet falta " + faltan.join(" y ") + ".");
  let { f, propio } = armar();
  if (!propio) throw falla("Su logo no es cuadrado (" + f.logo.join(" por ") + "): falta su ícono de 512 por 512 (--icono).");
  const c = cuenta(f, op.cuenta); f.cuenta = c.id; guardar(f); di("Cuenta: " + c.name);
  const primera = !f.publicado;
  if (f.dominio && !f.en_dominio && f.publicado && (await versionEn(f.dominio)) === f.publicado.v) { f.en_dominio = true; guardar(f); di("✓ Su dominio ya contesta: sus enlaces salen con " + f.dominio); }
  await ponerProyecto(f);
  if (!f.base_id) {
    const busca = () => (datosDe(wr("d1 list --json", { f }).t) || []).find((x) => x.name === f.proyecto);
    if (!busca()) wr("d1 create " + f.proyecto, { f });
    const b = busca(); if (!b) throw falla("Su base no quedó creada."); f.base_id = b.uuid; guardar(f); di("✓ Su base: " + f.proyecto);
  }
  ({ f } = armar());
  await ponerAlDia(f);
  enBase(f, filas(f));
  const correos = ponerLlaves(f), url = await subir(f);
  if (primera) { const k = codigo(f); enBase(f, k.sql); di(comoEntrar(f, k.c, url)); }
  di("LO QUE SIGUE");
  if (f.dominio && !f.en_dominio) di("  · Su dominio: en su Cloudflare → Workers & Pages → " + f.proyecto + " → Custom domains → «Set up a custom domain» → " + f.dominio + " (y otra vez con www." + f.dominio + "). Cuando abra, corre otra vez «publicar»: recién ahí sus enlaces y sus QR salen con él.");
  if (!correos) di("  · Los correos: para que el código llegue solo, en la cuenta de Resend del negocio se verifica " + (f.dominio ? "avisos." + f.dominio : "su dominio") + " y la persona pega su llave con: node instalar.mjs correos\n    Mientras tanto, para entrar: node instalar.mjs codigo");
  di("  · Anótalo en el tablero de FuncioMatic, «Mis clientes»: " + f.nombre + " · " + (f.dominio || casa(f)));
}
async function actualizar(op) {
  const f = ficha(); if (!f || !f.publicado) throw falla("Este negocio todavía no está publicado: node instalar.mjs publicar");
  if (version() !== ultima()) throw falla("Hay una versión más nueva en esta carpeta (" + dia(ultima()) + "). Ábrela primero: node instalar.mjs clave");
  cuenta(f, op.cuenta); armar();
  await ponerAlDia(f); ponerLlaves(f); await subir(f);
  di("Lo que el dueño guardó en su panel (sus precios, su equipo, sus datos) no se toca: vive en su base.");
}

/* ---- 5 · PROBARLO EN ESTA COMPUTADORA ---- */
function probar() {
  const { f } = armar({ prueba: true }), base = path.join(LOC, ".prueba"), a = path.join(ARM, ".paso.sql"), k = codigo(f), L = llaves();
  escribir(a, leer(path.join(SIS, "base/esquema.sql")) + filas(f) + k.sql);
  wr("d1 execute " + f.proyecto + " --local --yes --persist-to " + q(base) + " --file=.paso.sql"); fs.rmSync(a, { force: true });
  escribir(path.join(ARM, ".dev.vars"), Object.entries(L).map(([x, v]) => x + "='" + v + "'").join("\n") + "\n");
  const url = "http://" + f.slug + ".localhost:" + PUERTO;
  di("Prendido en " + url + " (solo en esta computadora; para apagarlo, Ctrl + C).\n  " + "Carta:".padEnd(9) + url + "/\n  Tablets: " + url + "/inicio\n  Panel:   " + url + "/mi-panel" + "\n" + comoEntrar(f, k.c, url));
  const p = spawn(W + " pages dev publico --port " + PUERTO + " --ip 127.0.0.1 --persist-to " + q(base), { cwd: ARM, shell: true, stdio: "inherit", env: { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" } });
  p.on("exit", (c) => process.exit(c || 0));
}

/* ---- ¿EN QUÉ VOY? ---- */
export function siguiente() {
  const f = ficha(), v = version();
  if (!v) return ["El paquete está cerrado.", "node instalar.mjs clave"];
  if (v !== ultima()) return ["Hay una versión más nueva: " + dia(ultima()) + " (abierta: " + dia(v) + ").", "node instalar.mjs clave" + (f && f.publicado ? "   y después   node instalar.mjs actualizar" : "")];
  if (!f) return ["Falta la ficha del negocio.", "node instalar.mjs ficha --nombre \"…\" --correo … --whatsapp … --logo …"];
  if (!f.publicado) return [f.nombre + " está listo para probarse aquí y después publicarse.", "node instalar.mjs probar   y después   node instalar.mjs entrar"];
  if (f.publicado.v !== v) return [f.nombre + " tiene la versión " + dia(f.publicado.v) + " y la nueva ya está abierta.", "node instalar.mjs actualizar"];
  return [f.nombre + " está al día (" + dia(v) + "), en https://" + casa(f), "nada: cuando FuncioMatic avise de una versión nueva, git pull"];
}
async function principal([que, ...a]) {
  const [M, m] = process.versions.node.split(".").map(Number); if (M < 22 || (M === 22 && m < 13)) throw falla("Esta computadora tiene Node " + process.versions.node + " y se necesita 22.13 o más nuevo: nodejs.org");
  const op = {}; for (let i = 0; i < a.length; i++) if (a[i].startsWith("--")) { const [k, v] = a[i].slice(2).split(/=(.*)/s); op[k] = v !== undefined ? v : a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : ""; }
  if (que === "clave") return pedirClave();
  if (que === "ficha") { const f = hacerFicha(op); return di("✓ Ficha de " + f.nombre + ": " + (f.dominio || casa(f)) + " · entra con " + f.correo + (f.logo ? "" : "\n  Falta su logo (--logo): sin él se puede probar, pero no publicar.")); }
  if (que === "probar") return probar();
  if (que === "entrar") return entrar();
  if (que === "salir") return salir();
  if (que === "correos") return ponerCorreos();
  if (que === "publicar") return publicar(op);
  if (que === "actualizar") return actualizar(op);
  if (que === "codigo") { const f = ficha(); if (!f || !f.publicado) throw falla("Todavía no está publicado."); cuenta(f, op.cuenta); const k = codigo(f); enBase(f, k.sql); return di(comoEntrar(f, k.c, "https://" + casa(f))); }
  if (que) throw falla("No conozco «" + que + "». Son: clave, ficha, probar, entrar, publicar, codigo, correos, actualizar, salir.");
  const [voy, sigue] = siguiente(); di("Restaurante FM\n  " + voy + "\n  Sigue: " + sigue);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal(process.argv.slice(2)).catch((e) => { console.error(e.mia ? "✗ " + e.message : e); process.exit(1); });
