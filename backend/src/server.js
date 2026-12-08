// API de EcoPantry: cuentas, hogar compartido, nevera, historial y avisos.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const PORT = Number(process.env.PORT) || 3000;
if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  console.error("Falta JWT_SECRET: no se arranca en producción sin él.");
  process.exit(1);
}
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-solo-local";
const ORIGINS = (process.env.CORS_ORIGIN || "*").split(",").map(s => s.trim());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false
});
const q = (text, params) => pool.query(text, params);

const app = express();
app.use(cors({ origin: ORIGINS.includes("*") ? true : ORIGINS }));
app.use(express.json({ limit: "100kb" }));

/* ---------- Utilidades ---------- */
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const UNITS = { ud: 99, paquete: 99, g: 5000, ml: 5000, kg: 50, l: 50 };
const INT_UNITS = ["ud", "paquete", "g", "ml"];
const DTYPES = ["caducidad", "preferente", "estimada"];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function newInviteCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let p = ""; for (let i = 0; i < 3; i++) p += letters[crypto.randomInt(letters.length)];
  return `${p}-${crypto.randomInt(1000, 10000)}`;
}
function sign(user) { return jwt.sign({ uid: user.id }, JWT_SECRET, { expiresIn: "30d" }); }
function cleanText(v, max) { return typeof v === "string" ? v.trim().slice(0, max) : ""; }

function validateItem(b) {
  const name = cleanText(b.name, 60);
  if (name.length < 2) throw new HttpError(400, "Escribe qué alimento es.");
  if (name.length > 40) throw new HttpError(400, "Usa como máximo 40 caracteres en el nombre.");
  const unit = b.unit;
  if (!(unit in UNITS)) throw new HttpError(400, "Unidad no válida.");
  const qty = Number(b.qty);
  if (!Number.isFinite(qty) || qty <= 0) throw new HttpError(400, "La cantidad tiene que ser mayor que 0.");
  if (INT_UNITS.includes(unit) && !Number.isInteger(qty)) throw new HttpError(400, `En ${unit} usa un número entero.`);
  if (qty > UNITS[unit]) throw new HttpError(400, `El máximo son ${UNITS[unit]} ${unit}.`);
  if (!DTYPES.includes(b.dtype)) throw new HttpError(400, "Indica qué tipo de fecha es.");
  if (typeof b.date !== "string" || !ISO_DATE.test(b.date) || isNaN(Date.parse(b.date))) throw new HttpError(400, "La fecha no es válida.");
  const days = (Date.parse(b.date) - Date.now()) / 86400000;
  if (days > 365 * 3) throw new HttpError(400, "Revisa el año: es más de 3 años desde hoy.");
  return { name: name[0].toUpperCase() + name.slice(1), qty, unit, date: b.date, dtype: b.dtype, common: b.common === true };
}

/* ---------- Autenticación ---------- */
const auth = wrap(async (req, _res, next) => {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) throw new HttpError(401, "Inicia sesión para continuar.");
  let uid;
  try { uid = jwt.verify(token, JWT_SECRET).uid; } catch { throw new HttpError(401, "Tu sesión ha caducado. Vuelve a entrar."); }
  const { rows } = await q("SELECT id, name, email, household_id, notify_mode FROM users WHERE id=$1", [uid]);
  if (!rows[0]) throw new HttpError(401, "Tu sesión ha caducado. Vuelve a entrar.");
  req.user = rows[0];
  next();
});
const inHousehold = (req, _res, next) => {
  if (!req.user.household_id) return next(new HttpError(409, "Primero crea un hogar o únete a uno."));
  next();
};

app.get("/api/health", wrap(async (_req, res) => { await q("SELECT 1"); res.json({ ok: true }); }));

app.post("/api/auth/register", wrap(async (req, res) => {
  const name = cleanText(req.body.name, 40);
  const email = cleanText(req.body.email, 120).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (name.length < 2) throw new HttpError(400, "Escribe tu nombre.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "El correo no es válido.");
  if (password.length < 8) throw new HttpError(400, "La contraseña necesita al menos 8 caracteres.");
  const exists = await q("SELECT 1 FROM users WHERE email=$1", [email]);
  if (exists.rowCount) throw new HttpError(409, "Ya hay una cuenta con ese correo.");
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await q("INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id", [name, email, hash]);
  res.status(201).json({ token: sign(rows[0]) });
}));

app.post("/api/auth/login", wrap(async (req, res) => {
  const email = cleanText(req.body.email, 120).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const { rows } = await q("SELECT id, password_hash FROM users WHERE email=$1", [email]);
  if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) throw new HttpError(401, "El correo o la contraseña no son correctos.");
  res.json({ token: sign(rows[0]) });
}));

/* ---------- Hogar ---------- */
async function householdView(hid) {
  const h = (await q("SELECT id, name, invite_code, invite_expires FROM households WHERE id=$1", [hid])).rows[0];
  const members = (await q("SELECT id, name FROM users WHERE household_id=$1 ORDER BY id", [hid])).rows;
  const active = h.invite_code && h.invite_expires && new Date(h.invite_expires) > new Date();
  return { id: h.id, name: h.name, invite_code: active ? h.invite_code : null, invite_expires: active ? h.invite_expires : null, members };
}

app.get("/api/me", auth, wrap(async (req, res) => {
  const u = req.user;
  res.json({ user: { id: u.id, name: u.name, email: u.email, notify_mode: u.notify_mode }, household: u.household_id ? await householdView(u.household_id) : null });
}));

app.patch("/api/me", auth, wrap(async (req, res) => {
  const mode = req.body.notify_mode;
  if (!["todos", "resumen", "ninguno"].includes(mode)) throw new HttpError(400, "Frecuencia de avisos no válida.");
  await q("UPDATE users SET notify_mode=$1 WHERE id=$2", [mode, req.user.id]);
  res.json({ ok: true });
}));

app.post("/api/households", auth, wrap(async (req, res) => {
  if (req.user.household_id) throw new HttpError(409, "Ya perteneces a un hogar.");
  const name = cleanText(req.body.name, 40);
  if (name.length < 2) throw new HttpError(400, "Ponle un nombre al hogar.");
  const { rows } = await q("INSERT INTO households(name, invite_code, invite_expires) VALUES($1,$2, now() + interval '48 hours') RETURNING id", [name, newInviteCode()]);
  await q("UPDATE users SET household_id=$1 WHERE id=$2", [rows[0].id, req.user.id]);
  res.status(201).json(await householdView(rows[0].id));
}));

app.post("/api/households/join", auth, wrap(async (req, res) => {
  if (req.user.household_id) throw new HttpError(409, "Ya perteneces a un hogar.");
  const code = cleanText(req.body.code, 20).toUpperCase();
  const { rows } = await q("SELECT id FROM households WHERE invite_code=$1 AND invite_expires > now()", [code]);
  if (!rows[0]) throw new HttpError(404, "Código no válido o caducado.");
  await q("UPDATE users SET household_id=$1 WHERE id=$2", [rows[0].id, req.user.id]);
  res.json(await householdView(rows[0].id));
}));

app.post("/api/households/invite", auth, inHousehold, wrap(async (req, res) => {
  await q("UPDATE households SET invite_code=$1, invite_expires=now() + interval '48 hours' WHERE id=$2", [newInviteCode(), req.user.household_id]);
  res.json(await householdView(req.user.household_id));
}));

app.delete("/api/households/invite", auth, inHousehold, wrap(async (req, res) => {
  await q("UPDATE households SET invite_code=NULL, invite_expires=NULL WHERE id=$1", [req.user.household_id]);
  res.json(await householdView(req.user.household_id));
}));

app.post("/api/households/leave", auth, inHousehold, wrap(async (req, res) => {
  await q("UPDATE users SET household_id=NULL WHERE id=$1", [req.user.id]);
  res.json({ ok: true });
}));

/* ---------- Nevera ---------- */
const ITEM_COLS = "id, name, owner_id, added_by, qty::float AS qty, unit, to_char(date,'YYYY-MM-DD') AS date, dtype";

app.get("/api/items", auth, inHousehold, wrap(async (req, res) => {
  const { rows } = await q(`SELECT ${ITEM_COLS} FROM items WHERE household_id=$1 ORDER BY date, id`, [req.user.household_id]);
  res.json(rows);
}));

app.post("/api/items", auth, inHousehold, wrap(async (req, res) => {
  const it = validateItem(req.body);
  const { rows } = await q(
    `INSERT INTO items(household_id,name,owner_id,added_by,qty,unit,date,dtype) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${ITEM_COLS}`,
    [req.user.household_id, it.name, it.common ? null : req.user.id, req.user.id, it.qty, it.unit, it.date, it.dtype]);
  res.status(201).json(rows[0]);
}));

app.post("/api/items/batch", auth, inHousehold, wrap(async (req, res) => {
  const list = Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : [];
  if (!list.length) throw new HttpError(400, "No hay alimentos que guardar.");
  const valid = list.map(validateItem);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = [];
    for (const it of valid) {
      const { rows } = await client.query(
        `INSERT INTO items(household_id,name,owner_id,added_by,qty,unit,date,dtype) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${ITEM_COLS}`,
        [req.user.household_id, it.name, it.common ? null : req.user.id, req.user.id, it.qty, it.unit, it.date, it.dtype]);
      out.push(rows[0]);
    }
    await client.query("COMMIT");
    res.status(201).json(out);
  } catch (e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
}));

// Deshacer un alta propia recién hecha
app.delete("/api/items/:id", auth, inHousehold, wrap(async (req, res) => {
  const { rowCount } = await q("DELETE FROM items WHERE id=$1 AND household_id=$2 AND added_by=$3", [req.params.id, req.user.household_id, req.user.id]);
  if (!rowCount) throw new HttpError(404, "Solo puedes deshacer los alimentos que has añadido tú.");
  res.json({ ok: true });
}));

// T6: retirar como consumido o tirado
app.post("/api/items/:id/retire", auth, inHousehold, wrap(async (req, res) => {
  const action = req.body.action;
  if (!["consumido", "tirado"].includes(action)) throw new HttpError(400, "Indica si se ha consumido o tirado.");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const it = (await client.query(`SELECT ${ITEM_COLS} FROM items WHERE id=$1 AND household_id=$2 FOR UPDATE`, [req.params.id, req.user.household_id])).rows[0];
    if (!it) throw new HttpError(404, "Este alimento ya no está en la nevera.");
    let qty = req.body.qty == null ? it.qty : Number(req.body.qty);
    if (!Number.isFinite(qty) || qty <= 0 || qty > it.qty) throw new HttpError(400, `Indica una cantidad entre 1 y ${it.qty}.`);
    if (qty < it.qty) await client.query("UPDATE items SET qty = qty - $1 WHERE id=$2", [qty, it.id]);
    else { qty = it.qty; await client.query("DELETE FROM items WHERE id=$1", [it.id]); }
    const h = (await client.query(
      "INSERT INTO history(household_id,item_id,name,by_user,owner_id,action,qty,unit,snapshot) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id",
      [req.user.household_id, it.id, it.name, req.user.id, it.owner_id, action, qty, it.unit, JSON.stringify(it)])).rows[0];
    // T8: avisar al dueño si es otra persona
    if (it.owner_id && it.owner_id !== req.user.id) {
      const left = it.qty - qty;
      const amount = it.unit === "ud" ? `${qty} de tus ${it.qty}` : `${qty} ${it.unit} de tu`;
      const text = `${req.user.name} ha ${action === "consumido" ? "usado" : "tirado"} ${amount} ${it.name.toLowerCase()}` + (left > 0 ? ` · quedan ${left}` : "");
      await client.query("INSERT INTO notifications(household_id,to_user,from_user,kind,item_id,text) VALUES($1,$2,$3,'consumo',$4,$5)",
        [req.user.household_id, it.owner_id, req.user.id, it.id, text]);
    }
    await client.query("COMMIT");
    res.json({ history_id: h.id, qty, remaining: it.qty - qty });
  } catch (e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
}));

// T7: avisar al dueño antes de usar algo suyo
app.post("/api/items/:id/notify", auth, inHousehold, wrap(async (req, res) => {
  const text = cleanText(req.body.text, 280);
  if (!text) throw new HttpError(400, "Escribe un mensaje.");
  const it = (await q("SELECT id, owner_id FROM items WHERE id=$1 AND household_id=$2", [req.params.id, req.user.household_id])).rows[0];
  if (!it) throw new HttpError(404, "Este alimento ya no está en la nevera.");
  if (!it.owner_id || it.owner_id === req.user.id) throw new HttpError(400, "Este alimento no es de otra persona.");
  const { rows } = await q("INSERT INTO notifications(household_id,to_user,from_user,kind,item_id,text) VALUES($1,$2,$3,'mensaje',$4,$5) RETURNING id",
    [req.user.household_id, it.owner_id, req.user.id, it.id, text]);
  res.status(201).json({ id: rows[0].id });
}));

/* ---------- Historial (T9) ---------- */
app.get("/api/history", auth, inHousehold, wrap(async (req, res) => {
  const { rows } = await q(
    `SELECT id, name, by_user, owner_id, action, qty::float AS qty, unit, annulled, to_char(created_at,'YYYY-MM-DD') AS date
     FROM history WHERE household_id=$1 ORDER BY created_at DESC, id DESC LIMIT 200`, [req.user.household_id]);
  res.json(rows);
}));

app.post("/api/history/:id/undo", auth, inHousehold, wrap(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const h = (await client.query("SELECT * FROM history WHERE id=$1 AND household_id=$2 FOR UPDATE", [req.params.id, req.user.household_id])).rows[0];
    if (!h) throw new HttpError(404, "Movimiento no encontrado.");
    if (h.by_user !== req.user.id) throw new HttpError(403, "Solo quien lo registró puede deshacerlo.");
    if (h.annulled) throw new HttpError(409, "Este movimiento ya estaba anulado.");
    const s = h.snapshot;
    const existing = (await client.query("SELECT id FROM items WHERE id=$1", [h.item_id])).rows[0];
    if (existing) await client.query("UPDATE items SET qty = qty + $1 WHERE id=$2", [h.qty, existing.id]);
    else await client.query("INSERT INTO items(id,household_id,name,owner_id,added_by,qty,unit,date,dtype) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [h.item_id, h.household_id, s.name, s.owner_id, s.added_by, h.qty, s.unit, s.date, s.dtype]);
    await client.query("UPDATE history SET annulled=true WHERE id=$1", [h.id]);
    await client.query("DELETE FROM notifications WHERE kind='consumo' AND item_id=$1 AND from_user=$2 AND created_at >= $3", [h.item_id, req.user.id, h.created_at]);
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
}));

/* ---------- Avisos ---------- */
app.get("/api/notifications", auth, inHousehold, wrap(async (req, res) => {
  const uid = req.user.id;
  const inbox = (await q(
    `SELECT id, kind, from_user, item_id, text, reaction, seen, to_char(created_at,'YYYY-MM-DD') AS date
     FROM notifications WHERE to_user=$1 ORDER BY created_at DESC LIMIT 100`, [uid])).rows;
  const sent = (await q(
    `SELECT id, to_user, item_id, text, reaction, seen, to_char(created_at,'YYYY-MM-DD') AS date
     FROM notifications WHERE from_user=$1 AND kind='mensaje' ORDER BY created_at DESC LIMIT 100`, [uid])).rows;
  res.json({ inbox, sent });
}));

app.post("/api/notifications/seen", auth, inHousehold, wrap(async (req, res) => {
  await q("UPDATE notifications SET seen=true WHERE to_user=$1 AND seen=false", [req.user.id]);
  res.json({ ok: true });
}));

app.post("/api/notifications/:id/react", auth, inHousehold, wrap(async (req, res) => {
  const reaction = cleanText(req.body.reaction, 60);
  if (!reaction) throw new HttpError(400, "Elige una respuesta.");
  const { rowCount } = await q("UPDATE notifications SET reaction=$1, seen=true WHERE id=$2 AND to_user=$3", [reaction, req.params.id, req.user.id]);
  if (!rowCount) throw new HttpError(404, "Aviso no encontrado.");
  res.json({ ok: true });
}));

/* ---------- Errores ---------- */
app.use((req, res) => res.status(404).json({ error: "Ruta no encontrada." }));
app.use((err, _req, res, _next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Petición mal formada." });
  console.error(err);
  res.status(500).json({ error: "Algo ha fallado en el servidor. Inténtalo de nuevo." });
});

async function start() {
  await q(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  app.listen(PORT, () => console.log(`EcoPantry API escuchando en el puerto ${PORT}`));
}
if (require.main === module) start().catch(e => { console.error("No se pudo arrancar:", e); process.exit(1); });
module.exports = { app, pool, start };
