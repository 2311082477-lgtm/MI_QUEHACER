export const AV = {
  piel: ["#f8d9c0","#f1c27d","#e0a370","#c68642","#8d5524","#5c3a21"],
  pelo: ["#1c1c1c","#4a2c17","#8b5a2b","#c9a227","#d1603d","#9e9e9e","#7b3fa0","#2f6fbf"],
  ropa: ["#2f6fbf","#2a9d63","#d1603d","#9b59b6","#e0a82e","#e05d8f","#37474f","#f4f4f4"],
  fondo: ["#dbe9fb","#dcf3e6","#fde8d8","#eadcf7","#fcecc4","#fbdce8","#e3e8ee","#cfeaf0"],
  estilo: ["Corto","Largo","Rizado","Sin cabello","Chongo","Flequillo"], extra: ["Ninguno","Lentes","Gorra","Moño"]
};
export const AVATAR_BASE = { piel: 1, estilo: 0, pelo: 1, ropa: 0, fondo: 0, extra: 0 };
export function avatarSvg(a) {
  const n = (k, len) => (((Number(a?.[k]) || 0) % len) + len) % len;
  const piel = AV.piel[n("piel", 6)], pelo = AV.pelo[n("pelo", 8)], ropa = AV.ropa[n("ropa", 8)], fondo = AV.fondo[n("fondo", 8)];
  const estilo = n("estilo", 6), extra = n("extra", 4), gorra = AV.ropa[(n("ropa", 8) + 3) % 8];
  const corto = `<path d="M19 28c0-10 6-15 13-15s13 5 13 15c-3-5-8-8-13-8s-10 3-13 8z" fill="${pelo}"/>`;
  const atras = ["", `<path d="M17 30c0-14 6-18 15-18s15 4 15 18v18H17z" fill="${pelo}"/>`, `<g fill="${pelo}"><circle cx="21" cy="22" r="7"/><circle cx="32" cy="17" r="8"/><circle cx="43" cy="22" r="7"/><circle cx="18" cy="31" r="5"/><circle cx="46" cy="31" r="5"/></g>`, "", `<circle cx="32" cy="11" r="6" fill="${pelo}"/>`, ""][estilo];
  const frente = [corto, `<path d="M19 27c3-7 8-9 13-9s10 2 13 9c-4-3-8-4-13-4s-9 1-13 4z" fill="${pelo}"/>`, "", "", corto, `<path d="M19 29c-1-11 5-17 13-17s14 6 13 17l-4-8c-6 3-12 3-18 0z" fill="${pelo}"/>`][estilo];
  const extras = ["", `<g fill="none" stroke="#222" stroke-width="1.5"><circle cx="27" cy="30" r="4.2"/><circle cx="37" cy="30" r="4.2"/><path d="M31.2 30h1.6"/></g>`, `<path d="M18 25c0-9 6-14 14-14s14 5 14 14z" fill="${gorra}"/><rect x="16" y="24" width="32" height="4" rx="2" fill="${gorra}"/>`, `<path d="M24 13l8 4 8-4v9l-8-4-8 4z" fill="#e05d8f"/>`][extra];
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${fondo}"/><path d="M10 64c0-12 10-18 22-18s22 6 22 18z" fill="${ropa}"/>${atras}<rect x="27" y="38" width="10" height="10" rx="4" fill="${piel}"/><ellipse cx="32" cy="29" rx="13" ry="14" fill="${piel}"/>${frente}<circle cx="27" cy="30" r="1.6" fill="#222"/><circle cx="37" cy="30" r="1.6" fill="#222"/><path d="M28 36q4 3 8 0" stroke="#7a3b2e" stroke-width="1.6" fill="none" stroke-linecap="round"/>${extras}</svg>`;
}

