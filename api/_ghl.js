// GoHighLevel (LeadConnector API v2): crea o actualiza el contacto de cada formulario del sitio.
// El "_" inicial hace que Vercel no lo publique como función: es solo un módulo compartido.
//
// Variables de entorno (Vercel → Settings → Environment Variables):
//   GHL_API_TOKEN    token de la integración privada (Settings → Private Integrations), con permiso contacts.write.
//                    Sin él no se manda nada a GHL y el formulario funciona igual (solo correo).
//   GHL_LOCATION_ID  subcuenta de Indigoff. Por defecto la de abajo.
//
// Nunca bloquea el formulario: si GHL falla o tarda, se registra en los logs ("[ghl] …") y el correo sale igual.

const API = "https://services.leadconnectorhq.com";
const LOCATION_ID = "WP0LR6VqUsi3dUJsaMKa";
const TIMEOUT_MS = 6000;

async function call(path, payload, token) {
  const r = await fetch(API + path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Version: "2021-07-28",
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} ${r.status} ${JSON.stringify(data).slice(0, 300)}`);
  return data;
}

/**
 * Crea o actualiza (por correo) un contacto en GHL y, si hay `note`, le agrega una nota.
 *
 * @param {object} c
 * @param {string} c.email
 * @param {string} [c.firstName]
 * @param {string} [c.lastName]
 * @param {string} [c.phone]
 * @param {string} [c.companyName]
 * @param {string[]} [c.tags]   p. ej. ["web-contacto"]; GHL las suma a las que ya tenga el contacto.
 * @param {string} [c.note]     texto del mensaje, lista de productos, representante, idioma…
 * @returns {Promise<{ ok: boolean, skipped?: boolean, id?: string }>}
 */
export async function ghlUpsert({ email, firstName, lastName, phone, companyName, tags = [], note }) {
  const token = process.env.GHL_API_TOKEN;
  if (!token) return { ok: false, skipped: true };
  try {
    const contact = {
      locationId: process.env.GHL_LOCATION_ID || LOCATION_ID,
      email,
      source: "indigoff.com",
      tags,
    };
    if (firstName) contact.firstName = firstName;
    if (lastName) contact.lastName = lastName;
    if (phone) contact.phone = phone;
    if (companyName) contact.companyName = companyName;
    const data = await call("/contacts/upsert", contact, token);
    const id = data.contact && data.contact.id;
    if (id && note) await call(`/contacts/${id}/notes`, { body: note }, token);
    return { ok: true, id };
  } catch (err) {
    console.error("[ghl]", err.message || err);
    return { ok: false };
  }
}
