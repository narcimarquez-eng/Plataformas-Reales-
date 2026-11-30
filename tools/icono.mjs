// Dibuja el icono del juego (icono-192.png e icono-512.png): montañas al atardecer, una plataforma y un salto.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d4b66"/><stop offset=".55" stop-color="#e98d4a"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>
    <linearGradient id="monte" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6a52"/><stop offset="1" stop-color="#4a3a32"/></linearGradient>
    <radialGradient id="moneda" cx=".35" cy=".35"><stop offset="0" stop-color="#fff6b0"/><stop offset=".55" stop-color="#f1c40f"/><stop offset="1" stop-color="#b8860b"/></radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#cielo)"/>
  <circle cx="370" cy="250" r="56" fill="#fff1c2" opacity=".9"/>
  <path d="M0 330 L120 190 L200 280 L300 150 L420 300 L512 230 L512 512 L0 512Z" fill="url(#monte)"/>
  <path d="M300 150 L330 186 L312 180 L296 196 L280 176Z" fill="#f4efe6"/>
  <path d="M0 420 Q130 380 260 410 T512 400 L512 512 L0 512Z" fill="#5d8a3a"/>
  <rect x="300" y="318" width="150" height="26" rx="6" fill="#9a6a3c"/><rect x="300" y="318" width="150" height="8" rx="4" fill="#c08a52"/>
  <path d="M110 400 Q200 230 330 300" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="4 16" stroke-linecap="round" opacity=".85"/>
  <g transform="translate(205 225) rotate(-18)">
    <circle cx="0" cy="-38" r="16" fill="#f1c27d"/><path d="M-14 -50 Q0 -66 15 -50 L15 -44 L-14 -44Z" fill="#d9363e"/>
    <rect x="-15" y="-22" width="30" height="40" rx="8" fill="#1f2a36"/>
    <path d="M-13 -14 L-40 -34" stroke="#1f2a36" stroke-width="10" stroke-linecap="round"/><path d="M13 -14 L36 -38" stroke="#1f2a36" stroke-width="10" stroke-linecap="round"/>
    <path d="M-8 16 L-24 44" stroke="#3a4b3a" stroke-width="12" stroke-linecap="round"/><path d="M8 16 L26 36" stroke="#3a4b3a" stroke-width="12" stroke-linecap="round"/>
  </g>
  <circle cx="380" cy="270" r="20" fill="url(#moneda)"/>
</svg>`;
const nav = await chromium.launch();
for (const t of [192, 512]) {
  const p = await nav.newPage({ viewport: { width: t, height: t } });
  await p.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${t}" height="${t}" `)}</body></html>`);
  await p.screenshot({ path: `icono-${t}.png` });
  await p.close();
}
await nav.close();
console.log('icono-192.png, icono-512.png');
