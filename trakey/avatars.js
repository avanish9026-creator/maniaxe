// The built-in Trakey avatars (1 to 20), drawn exactly like the app draws them, as small SVG pictures.
// Order and numbers must match trakeyAvatars in the app. New ones are only ever added at the end.
// [background top-left, background bottom-right, skin, hair, shirt, style, glasses]
const A = [
  ["5CB8FF", "2F7FD1", "FFD3B0", "2B2F3A", "1E3A5F", 0], ["B67CFF", "6D3FD0", "F2B98F", "5B2A1E", "FFFFFF", 1],
  ["FF9A8B", "E5547A", "FFD3B0", "8A4B2B", "2B2F3A", 2], ["6EE7B7", "14997A", "B9825A", "1F1B1A", "F5C542", 3],
  ["FFC857", "E8833A", "E8AF86", "3F7DE0", "2B2F3A", 4], ["7DD3FC", "5B6CF2", "9C6B4A", "16181D", "FF7A9E", 1],
  ["F9A8D4", "DB2777", "F2B98F", "1F2937", "FFFFFF", 5], ["93C5FD", "1D4ED8", "FFD3B0", "7C3A1D", "F472B6", 6],
  ["FDE68A", "F59E0B", "E8AF86", "EF4444", "FFFFFF", 7], ["5EEAD4", "0F766E", "9C6B4A", "111827", "F97316", 8],
  ["C4B5FD", "7C3AED", "F5B971", "F5B971", "4C1D95", 9], ["94A3B8", "334155", "CBD5E1", "F43F5E", "0EA5E9", 10],
  ["1E293B", "0F172A", "FFD3B0", "E2E8F0", "F97316", 11], ["FDBA74", "C2410C", "8B5A3C", "6B4226", "22C55E", 12],
  ["A7F3D0", "047857", "F2B98F", "3F2A1D", "1E3A5F", 0, 1], ["FBCFE8", "BE185D", "B9825A", "111827", "FDE047", 1, 1],
  ["99F6E4", "115E59", "8D5A3B", "1F1B1A", "A78BFA", 3, 1], ["FCA5A5", "DC2626", "FFD3B0", "3B82F6", "111827", 5, 1],
  ["FECACA", "9D174D", "B9825A", "2563EB", "FACC15", 7], ["BBF7D0", "15803D", "F8FAFC", "111827", "111827", 12],
];
export const AVATAR_COUNT = A.length;

export function avatarSvgUrl(id) {
  const [b1, b2, skin, hair, shirt, style, glasses] = A[Math.min(Math.max(id, 1), A.length) - 1];
  const h = "#" + hair, k = "#" + shirt, ink = "#1B2430";
  const dome = `<path d="M28 40A22 20 0 0 1 72 40Z" fill="${h}"/>`;
  let back = "", front = "";
  if (style === 1) back = `<rect x="26" y="22" width="48" height="56" rx="20" fill="${h}"/>`;
  if (style === 3) back = `<circle cx="50" cy="42" r="29" fill="${h}"/>`;
  if (style === 6) back = `<rect x="24" y="24" width="52" height="50" rx="20" fill="${h}"/>`;
  if (style === 9) back = `<path d="M29 34L30 10L46 26Z M71 34L70 10L54 26Z" fill="${h}"/>`;
  if (style === 12) back = `<circle cx="31" cy="26" r="8.5" fill="${h}"/><circle cx="69" cy="26" r="8.5" fill="${h}"/>`;
  if (style === 11) back = `<circle cx="50" cy="44" r="28.5" fill="${h}"/>`;
  if (style === 10) back = `<rect x="49" y="10" width="2" height="14" fill="${h}"/><circle cx="50" cy="10" r="3.5" fill="${h}"/>`;
  if ([0, 1, 3, 6].includes(style)) front = dome;
  if (style === 2) front = `<circle cx="50" cy="16" r="7.5" fill="${h}"/>` + dome;
  if (style === 4) front = dome + `<rect x="25" y="38.5" width="50" height="4.5" rx="2" fill="${h}"/>`;
  if (style === 5) {
    let d = "";
    for (let i = 0; i < 5; i++) { const x = 29 + i * 8.5; d += `M${x} 31L${x + 4} ${i === 2 ? 10 : 15}L${x + 8.5} 31Z`; }
    front = dome + `<path d="${d}" fill="${h}"/>`;
  }
  if (style === 7) front = dome + `<rect x="26" y="33.5" width="48" height="6" rx="3" fill="${k}"/><circle cx="50" cy="15" r="5" fill="${k}"/>`;
  if (style === 8) front = dome + `<path d="M26 40A24 22 0 0 1 74 40" fill="none" stroke="${k}" stroke-width="3.5"/><rect x="23.5" y="40" width="7.5" height="15" rx="3" fill="${k}"/><rect x="69" y="40" width="7.5" height="15" rx="3" fill="${k}"/>`;
  const head = style === 10 ? `<rect x="30" y="24" width="40" height="40" rx="7" fill="#${skin}"/>` : `<circle cx="50" cy="44" r="20" fill="#${skin}"/>`;
  const visor = style === 11 ? `<circle cx="50" cy="44" r="28.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>` : "";
  const face = style === 10
    ? `<rect x="39" y="43" width="8" height="6" fill="${ink}"/><rect x="53" y="43" width="8" height="6" fill="${ink}"/><rect x="42" y="55" width="16" height="1.5" fill="${ink}"/>`
    : `<circle cx="43" cy="47" r="2.2" fill="${ink}"/><circle cx="57" cy="47" r="2.2" fill="${ink}"/><path d="M56.58 53.04A7 4.5 0 0 1 43.42 53.04" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/><circle cx="38.5" cy="52" r="3" fill="#FF5A5A" fill-opacity=".2"/><circle cx="61.5" cy="52" r="3" fill="#FF5A5A" fill-opacity=".2"/>`;
  const gl = glasses ? `<circle cx="43" cy="47" r="6.2" fill="none" stroke="${ink}" stroke-width="1.4"/><circle cx="57" cy="47" r="6.2" fill="none" stroke="${ink}" stroke-width="1.4"/><rect x="49.2" y="46.5" width="1.6" height="1" fill="${ink}"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#${b1}"/><stop offset="1" stop-color="#${b2}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>${back}<ellipse cx="50" cy="104" rx="36" ry="30" fill="${k}"/><rect x="44" y="60" width="12" height="18" fill="#${skin}" fill-opacity=".92"/>${head}${visor}${front}${face}${gl}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
