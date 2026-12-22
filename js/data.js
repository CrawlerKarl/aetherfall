'use strict';
// ============================================================
//  TYPES: colors, power mapping, effectiveness chart
// ============================================================
const TYPE_COLORS = {
  fire: '#ff7043', water: '#42a5f5', grass: '#66bb6a', electric: '#ffd54f',
  psychic: '#ec407a', ghost: '#7e57c2', normal: '#a1887f', fighting: '#ef5350',
  rock: '#8d6e63', dragon: '#5c6bc0', poison: '#ab47bc', flying: '#90a4ae',
  bug: '#9ccc65', ice: '#4dd0e1', fairy: '#f48fb1', dark: '#6d5f52',
  ground: '#d4a373', steel: '#b0bec5',
};
// ---- unified vector icon set: every type & power gets a drawn symbol ----
// (replaces the old emoji — consistent style, and readable for colorblind players)
function drawGlyph(c, key, x, y, r, col = '#fff', lw = null) {
  // (path badges, fusion icons, rewards) re-skins through this choke point
  if (key === 'pokeball' && SKIN.strings) key = SKIN.strings.dexGlyph;
  c.save();
  c.translate(x, y);
  c.strokeStyle = col; c.fillStyle = col;
  c.lineWidth = lw != null ? lw : Math.max(1.4, r * 0.22);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const s = r; // glyphs are designed on a unit circle of radius r
  switch (key) {
    case 'fire': // flame
      c.beginPath();
      c.moveTo(0, -s);
      c.quadraticCurveTo(s * 0.9, -s * 0.15, s * 0.55, s * 0.45);
      c.quadraticCurveTo(s * 0.35, s * 0.95, 0, s);
      c.quadraticCurveTo(-s * 0.35, s * 0.95, -s * 0.55, s * 0.45);
      c.quadraticCurveTo(-s * 0.9, -s * 0.15, 0, -s);
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.moveTo(0, -s * 0.15);
      c.quadraticCurveTo(s * 0.4, s * 0.3, 0, s * 0.72);
      c.quadraticCurveTo(-s * 0.4, s * 0.3, 0, -s * 0.15);
      c.closePath(); c.fill();
      break;
    case 'water': // droplet
      c.beginPath();
      c.moveTo(0, -s);
      c.quadraticCurveTo(s * 0.85, s * 0.05, s * 0.62, s * 0.5);
      c.arc(0, s * 0.35, s * 0.65, 0.25, Math.PI - 0.25, false);
      c.quadraticCurveTo(-s * 0.85, s * 0.05, 0, -s);
      c.closePath(); c.fill();
      break;
    case 'grass': // leaf with vein
      c.beginPath();
      c.moveTo(-s * 0.85, s * 0.85);
      c.quadraticCurveTo(-s * 1.05, -s * 0.55, s * 0.85, -s * 0.85);
      c.quadraticCurveTo(s * 0.6, s * 1.0, -s * 0.85, s * 0.85);
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.moveTo(-s * 0.7, s * 0.7); c.quadraticCurveTo(-s * 0.05, s * 0.05, s * 0.6, -s * 0.6); c.stroke();
      break;
    // ── the FIVE ELEMENT glyphs (family skins; docs/ELEMENTS_PLAN.md). Bold,
    // SOLID silhouettes with no cut-outs (a destination-out hole would punch
    // through a badge disc) and five different outlines: teardrop flame,
    // slanted leaf, flat-based peak, zigzag bolt, rolling wave.
    case 'ember':
      c.beginPath();
      c.moveTo(s * 0.05, -s);
      c.bezierCurveTo(s * 0.2, -s * 0.45, s * 0.85, -s * 0.2, s * 0.72, s * 0.38);
      c.bezierCurveTo(s * 0.62, s * 0.82, s * 0.3, s, 0, s);
      c.bezierCurveTo(-s * 0.4, s, -s * 0.74, s * 0.72, -s * 0.72, s * 0.3);
      c.bezierCurveTo(-s * 0.7, -s * 0.05, -s * 0.42, -s * 0.22, -s * 0.36, -s * 0.52);
      c.bezierCurveTo(-s * 0.18, -s * 0.4, -s * 0.1, -s * 0.3, -s * 0.06, -s * 0.12);
      c.bezierCurveTo(s * 0.06, -s * 0.4, s * 0.12, -s * 0.7, s * 0.05, -s);
      c.closePath(); c.fill();
      break;
    case 'grove':
      c.beginPath();
      c.moveTo(s * 0.82, -s * 0.86);
      c.bezierCurveTo(s * 0.95, s * 0.1, s * 0.35, s * 0.85, -s * 0.5, s * 0.62);
      c.bezierCurveTo(-s * 0.95, -s * 0.2, -s * 0.1, -s * 0.95, s * 0.82, -s * 0.86);
      c.closePath(); c.fill();
      c.lineWidth = Math.max(1.2, s * 0.26);
      c.beginPath(); c.moveTo(-s * 0.42, s * 0.52); c.lineTo(-s * 0.9, s * 0.98); c.stroke(); // the stem
      break;
    case 'stone':
      c.beginPath();
      c.moveTo(-s, s * 0.74); c.lineTo(-s * 0.3, -s * 0.84); c.lineTo(s * 0.08, -s * 0.2);
      c.lineTo(s * 0.4, -s * 0.56); c.lineTo(s, s * 0.74);
      c.closePath(); c.fill();
      break;
    case 'storm':
      c.beginPath();
      c.moveTo(s * 0.3, -s); c.lineTo(-s * 0.62, s * 0.16); c.lineTo(-s * 0.06, s * 0.16);
      c.lineTo(-s * 0.3, s); c.lineTo(s * 0.62, -s * 0.2); c.lineTo(s * 0.06, -s * 0.2);
      c.closePath(); c.fill();
      break;
    case 'tide':
      c.lineWidth = Math.max(1.6, s * 0.38);
      for (const yy of [-s * 0.42, s * 0.42]) {
        c.beginPath();
        c.moveTo(-s * 0.95, yy + s * 0.12);
        c.bezierCurveTo(-s * 0.6, yy - s * 0.5, -s * 0.3, yy - s * 0.5, 0, yy);
        c.bezierCurveTo(s * 0.3, yy + s * 0.5, s * 0.6, yy + s * 0.5, s * 0.95, yy - s * 0.12);
        c.stroke();
      }
      break;
    case 'electric': case 'laser': // bolt
      c.beginPath();
      c.moveTo(s * 0.25, -s); c.lineTo(-s * 0.55, s * 0.15); c.lineTo(-s * 0.05, s * 0.15);
      c.lineTo(-s * 0.25, s); c.lineTo(s * 0.55, -s * 0.15); c.lineTo(s * 0.05, -s * 0.15);
      c.closePath(); c.fill();
      break;
    case 'psychic': // eye
      c.beginPath();
      c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.95, s, 0); c.quadraticCurveTo(0, s * 0.95, -s, 0);
      c.closePath(); c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.32, 0, Math.PI * 2); c.fill();
      break;
    case 'ghost': // wavy-bottomed spirit
      c.beginPath();
      c.arc(0, -s * 0.15, s * 0.72, Math.PI, 0, false);
      c.lineTo(s * 0.72, s * 0.55);
      c.lineTo(s * 0.36, s * 0.25); c.lineTo(0, s * 0.62); c.lineTo(-s * 0.36, s * 0.25); c.lineTo(-s * 0.72, s * 0.55);
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.arc(-s * 0.26, -s * 0.2, s * 0.13, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(s * 0.26, -s * 0.2, s * 0.13, 0, Math.PI * 2); c.fill();
      break;
    case 'normal': // plain ring
      c.beginPath(); c.arc(0, 0, s * 0.68, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.2, 0, Math.PI * 2); c.fill();
      break;
    case 'fighting': // impact cross
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        c.moveTo(Math.cos(a) * s * 0.25, Math.sin(a) * s * 0.25);
        c.lineTo(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95);
      }
      c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.28, 0, Math.PI * 2); c.fill();
      break;
    case 'rock': // boulder hexagon
      c.beginPath();
      c.moveTo(-s * 0.85, s * 0.35); c.lineTo(-s * 0.5, -s * 0.7); c.lineTo(s * 0.3, -s * 0.8);
      c.lineTo(s * 0.85, -s * 0.05); c.lineTo(s * 0.55, s * 0.75); c.lineTo(-s * 0.4, s * 0.8);
      c.closePath(); c.fill();
      break;
    case 'dragon': // slit-pupil diamond
      c.beginPath();
      c.moveTo(0, -s); c.lineTo(s * 0.85, 0); c.lineTo(0, s); c.lineTo(-s * 0.85, 0);
      c.closePath(); c.stroke();
      c.beginPath(); c.ellipse(0, 0, s * 0.16, s * 0.5, 0, 0, Math.PI * 2); c.fill();
      break;
    case 'poison': // bubbles
      c.beginPath(); c.arc(-s * 0.35, s * 0.3, s * 0.5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(s * 0.45, s * 0.05, s * 0.34, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(s * 0.05, -s * 0.6, s * 0.26, 0, Math.PI * 2); c.fill();
      break;
    case 'flying': // wing
      c.beginPath();
      c.moveTo(s * 0.9, -s * 0.65);
      c.quadraticCurveTo(-s * 0.3, -s * 0.85, -s * 0.85, s * 0.15);
      c.quadraticCurveTo(-s * 0.1, s * 0.05, s * 0.9, -s * 0.65);
      c.closePath(); c.fill();
      c.beginPath();
      c.moveTo(s * 0.6, s * 0.05);
      c.quadraticCurveTo(-s * 0.15, -s * 0.05, -s * 0.55, s * 0.75);
      c.quadraticCurveTo(0, s * 0.6, s * 0.6, s * 0.05);
      c.closePath(); c.fill();
      break;
    case 'bug': // beetle dot + antennae
      c.beginPath(); c.ellipse(0, s * 0.25, s * 0.5, s * 0.62, 0, 0, Math.PI * 2); c.fill();
      c.beginPath();
      c.moveTo(-s * 0.2, -s * 0.3); c.quadraticCurveTo(-s * 0.55, -s * 0.75, -s * 0.75, -s * 0.95);
      c.moveTo(s * 0.2, -s * 0.3); c.quadraticCurveTo(s * 0.55, -s * 0.75, s * 0.75, -s * 0.95);
      c.stroke();
      break;
    case 'ice': case 'slow': // snowflake
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3;
        c.moveTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9);
        c.lineTo(-Math.cos(a) * s * 0.9, -Math.sin(a) * s * 0.9);
      }
      c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.2, 0, Math.PI * 2); c.fill();
      break;
    case 'fairy': // four-point sparkle
      c.beginPath();
      c.moveTo(0, -s); c.quadraticCurveTo(s * 0.12, -s * 0.12, s, 0);
      c.quadraticCurveTo(s * 0.12, s * 0.12, 0, s);
      c.quadraticCurveTo(-s * 0.12, s * 0.12, -s, 0);
      c.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s);
      c.closePath(); c.fill();
      break;
    case 'dark': // crescent moon
      c.beginPath(); c.arc(0, 0, s * 0.8, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.arc(s * 0.45, -s * 0.25, s * 0.68, 0, Math.PI * 2); c.fill();
      break;
    case 'ground': // strata
      c.beginPath();
      c.moveTo(-s * 0.9, s * 0.7); c.lineTo(-s * 0.35, -s * 0.25); c.lineTo(s * 0.05, s * 0.15);
      c.lineTo(s * 0.45, -s * 0.65); c.lineTo(s * 0.9, s * 0.7);
      c.closePath(); c.fill();
      break;
    case 'steel': // hex nut
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 - Math.PI / 2;
        c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.85);
      }
      c.closePath(); c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.3, 0, Math.PI * 2); c.fill();
      break;
    // ---- power-ups / misc ----
    case 'multi': // three balls
      c.beginPath(); c.arc(-s * 0.42, s * 0.35, s * 0.36, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(s * 0.42, s * 0.35, s * 0.36, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(0, -s * 0.42, s * 0.36, 0, Math.PI * 2); c.fill();
      break;
    case 'wide': // outward arrows
      c.beginPath();
      c.moveTo(-s * 0.15, 0); c.lineTo(-s * 0.95, 0);
      c.moveTo(-s * 0.6, -s * 0.35); c.lineTo(-s * 0.95, 0); c.lineTo(-s * 0.6, s * 0.35);
      c.moveTo(s * 0.15, 0); c.lineTo(s * 0.95, 0);
      c.moveTo(s * 0.6, -s * 0.35); c.lineTo(s * 0.95, 0); c.lineTo(s * 0.6, s * 0.35);
      c.stroke();
      break;
    case 'shield': // shield
      c.beginPath();
      c.moveTo(0, -s * 0.9);
      c.quadraticCurveTo(s * 0.75, -s * 0.65, s * 0.75, -s * 0.2);
      c.quadraticCurveTo(s * 0.75, s * 0.5, 0, s * 0.95);
      c.quadraticCurveTo(-s * 0.75, s * 0.5, -s * 0.75, -s * 0.2);
      c.quadraticCurveTo(-s * 0.75, -s * 0.65, 0, -s * 0.9);
      c.closePath(); c.fill();
      break;
    case 'magnet': // horseshoe
      c.beginPath(); c.arc(0, -s * 0.1, s * 0.62, Math.PI, 0, false); c.stroke();
      c.beginPath();
      c.moveTo(-s * 0.62, -s * 0.1); c.lineTo(-s * 0.62, s * 0.6);
      c.moveTo(s * 0.62, -s * 0.1); c.lineTo(s * 0.62, s * 0.6);
      c.stroke();
      c.lineWidth = c.lineWidth * 1.7;
      c.beginPath();
      c.moveTo(-s * 0.62, s * 0.62); c.lineTo(-s * 0.62, s * 0.85);
      c.moveTo(s * 0.62, s * 0.62); c.lineTo(s * 0.62, s * 0.85);
      c.stroke();
      break;
    case 'star': { // five-point star
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
        const a2 = a + Math.PI / 5;
        c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s, Math.sin(a) * s);
        c.lineTo(Math.cos(a2) * s * 0.42, Math.sin(a2) * s * 0.42);
      }
      c.closePath(); c.fill();
      break;
    }
    case 'draco': // rocket
      c.beginPath();
      c.moveTo(0, -s); c.quadraticCurveTo(s * 0.5, -s * 0.3, s * 0.32, s * 0.4);
      c.lineTo(s * 0.6, s * 0.85) ; c.lineTo(s * 0.18, s * 0.55); c.lineTo(-s * 0.18, s * 0.55); c.lineTo(-s * 0.6, s * 0.85);
      c.lineTo(-s * 0.32, s * 0.4); c.quadraticCurveTo(-s * 0.5, -s * 0.3, 0, -s);
      c.closePath(); c.fill();
      break;
    case 'pokeball':
      c.beginPath(); c.arc(0, 0, s * 0.85, Math.PI, 0, false); c.fill();
      c.beginPath(); c.arc(0, 0, s * 0.85, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(-s * 0.85, 0); c.lineTo(s * 0.85, 0); c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.26, 0, Math.PI * 2); c.stroke();
      break;
    case 'sigil': // AETHERFALL binding sigil — hex ring around a rune eye
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 - Math.PI / 2;
        c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.85);
      }
      c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(0, -s * 0.85); c.lineTo(0, -s * 0.45);
      c.moveTo(0, s * 0.85); c.lineTo(0, s * 0.45); c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.26, 0, Math.PI * 2); c.fill();
      break;
    case 'mega': // eight-point burst
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        const a2 = a + Math.PI / 8;
        c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s, Math.sin(a) * s);
        c.lineTo(Math.cos(a2) * s * 0.45, Math.sin(a2) * s * 0.45);
      }
      c.closePath(); c.fill();
      break;
    case 'wind': // gust curves
      c.beginPath();
      c.moveTo(-s * 0.9, -s * 0.4); c.quadraticCurveTo(s * 0.3, -s * 0.75, s * 0.6, -s * 0.35);
      c.moveTo(-s * 0.9, s * 0.05); c.quadraticCurveTo(s * 0.5, -s * 0.25, s * 0.9, s * 0.1);
      c.moveTo(-s * 0.9, s * 0.5); c.quadraticCurveTo(s * 0.2, s * 0.25, s * 0.5, s * 0.6);
      c.stroke();
      break;
    case 'target': // crosshair
      c.beginPath(); c.arc(0, 0, s * 0.6, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(0, -s); c.lineTo(0, -s * 0.35);
      c.moveTo(0, s); c.lineTo(0, s * 0.35);
      c.moveTo(-s, 0); c.lineTo(-s * 0.35, 0);
      c.moveTo(s, 0); c.lineTo(s * 0.35, 0);
      c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.12, 0, Math.PI * 2); c.fill();
      break;
    case 'swift': // double chevron
      c.beginPath();
      c.moveTo(-s * 0.7, -s * 0.6); c.lineTo(-s * 0.05, 0); c.lineTo(-s * 0.7, s * 0.6);
      c.moveTo(s * 0.05, -s * 0.6); c.lineTo(s * 0.7, 0); c.lineTo(s * 0.05, s * 0.6);
      c.stroke();
      break;
    case 'warp': // double chevron pointing UP — straight to the high ground
      c.beginPath();
      c.moveTo(-s * 0.6, -s * 0.05); c.lineTo(0, -s * 0.65); c.lineTo(s * 0.6, -s * 0.05);
      c.moveTo(-s * 0.6, s * 0.65); c.lineTo(0, s * 0.05); c.lineTo(s * 0.6, s * 0.65);
      c.stroke();
      break;
    case 'coin': // coin
      c.beginPath(); c.arc(0, 0, s * 0.8, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.5, 0, Math.PI * 2); c.stroke();
      break;
    case 'heart':
      c.beginPath();
      c.moveTo(0, s * 0.75);
      c.quadraticCurveTo(-s * 1.05, s * 0.05, -s * 0.55, -s * 0.55);
      c.quadraticCurveTo(-s * 0.1, -s * 0.9, 0, -s * 0.3);
      c.quadraticCurveTo(s * 0.1, -s * 0.9, s * 0.55, -s * 0.55);
      c.quadraticCurveTo(s * 1.05, s * 0.05, 0, s * 0.75);
      c.closePath(); c.fill();
      break;
    case 'pause':
      c.beginPath();
      c.rect(-s * 0.5, -s * 0.7, s * 0.32, s * 1.4);
      c.rect(s * 0.18, -s * 0.7, s * 0.32, s * 1.4);
      c.fill();
      break;
    case 'sound': // speaker
      c.beginPath();
      c.moveTo(-s * 0.8, -s * 0.3); c.lineTo(-s * 0.3, -s * 0.3); c.lineTo(s * 0.1, -s * 0.7);
      c.lineTo(s * 0.1, s * 0.7); c.lineTo(-s * 0.3, s * 0.3); c.lineTo(-s * 0.8, s * 0.3);
      c.closePath(); c.fill();
      c.beginPath(); c.arc(s * 0.15, 0, s * 0.5, -0.9, 0.9); c.stroke();
      break;
    case 'alert': // exclamation
      c.beginPath();
      c.moveTo(0, -s * 0.85); c.lineTo(0, s * 0.25); c.stroke();
      c.beginPath(); c.arc(0, s * 0.72, s * 0.14, 0, Math.PI * 2); c.fill();
      break;
    // ---- UPGRADE SYMBOLS (2026-12-12): each says what its upgrade DOES —
    // the old set borrowed pickup/type icons (a magnet for a glaive, a coin
    // for twin orbits, a heart for a crown). Bold silhouettes only: they are
    // read at 8–20px on lit badges, which outline them dark (iconBadge).
    case 'shell': { // HEAVY BOLT — one fat round with a driving band
      c.beginPath();
      c.moveTo(-s * 0.46, s * 0.9); c.lineTo(-s * 0.46, -s * 0.12);
      c.quadraticCurveTo(-s * 0.46, -s * 0.95, 0, -s * 0.98);
      c.quadraticCurveTo(s * 0.46, -s * 0.95, s * 0.46, -s * 0.12);
      c.lineTo(s * 0.46, s * 0.9); c.closePath(); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.fillRect(-s * 0.6, s * 0.28, s * 1.2, s * 0.17);
      break;
    }
    case 'scatter': // SCATTER CANNON — a cone of pellets leaving one bore
      for (const [a, d] of [[-0.62, 0.86], [-0.31, 0.96], [0, 1], [0.31, 0.96], [0.62, 0.86]]) {
        const ux = Math.sin(a), uy = -Math.cos(a);
        c.beginPath();
        c.moveTo(ux * s * d - uy * s * 0.13, s * 0.85 + uy * s * d * 1.75 + ux * s * 0.13);
        c.lineTo(ux * s * 0.24 - uy * s * 0.05, s * 0.55 + uy * s * 0.42);
        c.lineTo(ux * s * 0.24 + uy * s * 0.05, s * 0.55 + uy * s * 0.42);
        c.lineTo(ux * s * d + uy * s * 0.13, s * 0.85 + uy * s * d * 1.75 - ux * s * 0.13);
        c.closePath(); c.fill();
      }
      c.beginPath(); c.arc(0, s * 0.72, s * 0.24, 0, Math.PI * 2); c.fill();
      break;
    case 'chain': // CHAIN BOLT — one arc jumping between three bodies
      for (const [x, y] of [[-0.68, 0.62], [0.1, -0.08], [0.66, -0.7]]) {
        c.beginPath(); c.arc(s * x, s * y, s * 0.24, 0, Math.PI * 2); c.fill();
      }
      c.lineWidth = Math.max(1.6, s * 0.2);
      c.beginPath(); c.moveTo(-s * 0.68, s * 0.62); c.lineTo(-s * 0.42, s * 0.12); c.lineTo(-s * 0.18, s * 0.34); c.lineTo(s * 0.1, -s * 0.08);
      c.lineTo(s * 0.26, -s * 0.56); c.lineTo(s * 0.46, -s * 0.32); c.lineTo(s * 0.66, -s * 0.7); c.stroke();
      break;
    case 'bladering': // BLADE RING — three blades circling the hull
      c.beginPath(); c.arc(0, 0, s * 0.2, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
        c.beginPath();
        c.arc(0, 0, s * 0.98, a - 0.62, a + 0.62);
        c.arc(0, 0, s * 0.56, a + 0.42, a - 0.62, true);
        c.closePath(); c.fill();
      }
      break;
    case 'twinbolt': // TWIN CANNON — two bolts side by side
      for (const dx of [-0.4, 0.4]) {
        c.beginPath();
        c.moveTo(s * (dx - 0.2), s * 0.9); c.lineTo(s * (dx - 0.2), -s * 0.4);
        c.lineTo(s * dx, -s * 0.95); c.lineTo(s * (dx + 0.2), -s * 0.4);
        c.lineTo(s * (dx + 0.2), s * 0.9); c.closePath(); c.fill();
      }
      break;
    case 'blast': // SPLASH CHARGE — a core that bursts outward
      c.beginPath(); c.arc(0, 0, s * 0.36, 0, Math.PI * 2); c.fill();
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + Math.PI / 8;
        c.moveTo(Math.cos(a) * s * 0.56, Math.sin(a) * s * 0.56);
        c.lineTo(Math.cos(a) * s * 0.96, Math.sin(a) * s * 0.96);
      }
      c.stroke();
      break;
    case 'pierce': // PULSE ROUND — one shot through two targets
      c.beginPath();
      c.moveTo(0, s * 0.95); c.lineTo(0, -s * 0.55);
      c.moveTo(-s * 0.8, -s * 0.05); c.lineTo(-s * 0.3, -s * 0.05);
      c.moveTo(s * 0.3, -s * 0.05); c.lineTo(s * 0.8, -s * 0.05);
      c.moveTo(-s * 0.8, s * 0.45); c.lineTo(-s * 0.3, s * 0.45);
      c.moveTo(s * 0.3, s * 0.45); c.lineTo(s * 0.8, s * 0.45);
      c.stroke();
      c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.36, -s * 0.48); c.lineTo(-s * 0.36, -s * 0.48); c.closePath(); c.fill();
      break;
    case 'lens': // OMNI LENS — a prism splitting one ray
      c.beginPath(); c.moveTo(0, -s * 0.85); c.lineTo(s * 0.82, s * 0.62); c.lineTo(-s * 0.82, s * 0.62); c.closePath(); c.stroke();
      c.beginPath(); c.arc(0, s * 0.16, s * 0.2, 0, Math.PI * 2); c.fill();
      break;
    case 'bulwark': // BULWARK — a shield built from plates
      c.beginPath();
      c.moveTo(0, -s * 0.9);
      c.quadraticCurveTo(s * 0.75, -s * 0.65, s * 0.75, -s * 0.2);
      c.quadraticCurveTo(s * 0.75, s * 0.5, 0, s * 0.95);
      c.quadraticCurveTo(-s * 0.75, s * 0.5, -s * 0.75, -s * 0.2);
      c.quadraticCurveTo(-s * 0.75, -s * 0.65, 0, -s * 0.9);
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.fillRect(-s, -s * 0.22, s * 2, s * 0.14);
      c.fillRect(-s, s * 0.26, s * 2, s * 0.14);
      break;
    case 'shieldregen': // SUPER SHIELD — a shield that grows back (+)
      c.beginPath();
      c.moveTo(0, -s * 0.9);
      c.quadraticCurveTo(s * 0.75, -s * 0.65, s * 0.75, -s * 0.2);
      c.quadraticCurveTo(s * 0.75, s * 0.5, 0, s * 0.95);
      c.quadraticCurveTo(-s * 0.75, s * 0.5, -s * 0.75, -s * 0.2);
      c.quadraticCurveTo(-s * 0.75, -s * 0.65, 0, -s * 0.9);
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.fillRect(-s * 0.09, -s * 0.48, s * 0.18, s * 0.9);
      c.fillRect(-s * 0.4, -s * 0.12, s * 0.8, s * 0.18);
      break;
    case 'glaive': // RELIC GLAIVE — a curved throwing blade
      c.beginPath();
      c.moveTo(-s * 0.95, s * 0.45);
      c.quadraticCurveTo(-s * 0.2, -s * 1.05, s * 0.95, -s * 0.5);
      c.quadraticCurveTo(-s * 0.05, -s * 0.35, -s * 0.95, s * 0.45);
      c.closePath(); c.fill();
      c.beginPath(); c.arc(s * 0.32, s * 0.5, s * 0.24, 0, Math.PI * 2); c.fill();
      break;
    case 'recall': { // RECALL EDGE — the blade comes back around
      c.beginPath(); c.arc(0, s * 0.1, s * 0.6, Math.PI * 0.95, Math.PI * 2.25, false); c.stroke();
      const ex = Math.cos(Math.PI * 2.25) * s * 0.6, ey = s * 0.1 + Math.sin(Math.PI * 2.25) * s * 0.6;
      c.beginPath(); c.moveTo(ex + s * 0.36, ey - s * 0.12); c.lineTo(ex - s * 0.14, ey + s * 0.4); c.lineTo(ex - s * 0.3, ey - s * 0.2); c.closePath(); c.fill();
      break;
    }
    case 'orbit': // TWIN ORBIT — two relics riding one orbit
      c.save(); c.rotate(-0.45);
      c.beginPath(); c.ellipse(0, 0, s * 0.92, s * 0.46, 0, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(s * 0.92, 0, s * 0.24, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(-s * 0.92, 0, s * 0.24, 0, Math.PI * 2); c.fill();
      c.restore();
      c.beginPath(); c.arc(0, 0, s * 0.16, 0, Math.PI * 2); c.fill();
      break;
    case 'crown': // CROWNED RELIC — a crown
      c.beginPath();
      c.moveTo(-s * 0.85, s * 0.55); c.lineTo(-s * 0.85, -s * 0.5); c.lineTo(-s * 0.42, -s * 0.05);
      c.lineTo(0, -s * 0.8); c.lineTo(s * 0.42, -s * 0.05); c.lineTo(s * 0.85, -s * 0.5);
      c.lineTo(s * 0.85, s * 0.55); c.closePath(); c.fill();
      c.fillRect(-s * 0.85, s * 0.66, s * 1.7, s * 0.22);
      break;
    case 'meteor': // METEOR MATRIX — strikes falling at an angle
      c.beginPath(); c.arc(-s * 0.35, s * 0.4, s * 0.38, 0, Math.PI * 2); c.fill();
      c.beginPath();
      c.moveTo(-s * 0.05, s * 0.05); c.lineTo(s * 0.55, -s * 0.6);
      c.moveTo(-s * 0.55, -s * 0.15); c.lineTo(-s * 0.05, -s * 0.8);
      c.moveTo(s * 0.18, s * 0.5); c.lineTo(s * 0.85, -s * 0.15);
      c.stroke();
      break;
    case 'vortex': { // EVENT HORIZON — a well that pulls inward
      c.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = k / 40 * Math.PI * 3.2, rr = s * (0.12 + 0.82 * k / 40);
        c[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.16, 0, Math.PI * 2); c.fill();
      break;
    }
    case 'implode': // SINGULARITY LENS — the blast folds in on itself
      c.beginPath(); c.arc(0, 0, s * 0.22, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
        c.beginPath(); c.moveTo(ca * s * 0.95, sa * s * 0.95); c.lineTo(ca * s * 0.5, sa * s * 0.5); c.stroke();
        const tx = ca * s * 0.42, ty = sa * s * 0.42, nx = -sa * s * 0.2, ny = ca * s * 0.2;
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(ca * s * 0.66 + nx, sa * s * 0.66 + ny); c.lineTo(ca * s * 0.66 - nx, sa * s * 0.66 - ny); c.closePath(); c.fill();
      }
      break;
    case 'drones': // ESCORT DRONES — two small escorts firing
      for (const dx of [-0.48, 0.48]) {
        c.beginPath();
        c.moveTo(s * dx, s * 0.05); c.lineTo(s * (dx + 0.36), s * 0.75); c.lineTo(s * dx, s * 0.55); c.lineTo(s * (dx - 0.36), s * 0.75);
        c.closePath(); c.fill();
        c.beginPath(); c.moveTo(s * dx, -s * 0.15); c.lineTo(s * dx, -s * 0.9); c.stroke();
      }
      break;
    case 'squadron': // VICTORY FORMATION — three ships in a V
      for (const [dx, dy] of [[0, -0.55], [-0.58, 0.25], [0.58, 0.25]]) {
        c.beginPath();
        c.moveTo(s * dx, s * (dy - 0.38)); c.lineTo(s * (dx + 0.32), s * (dy + 0.3)); c.lineTo(s * dx, s * (dy + 0.14)); c.lineTo(s * (dx - 0.32), s * (dy + 0.3));
        c.closePath(); c.fill();
      }
      break;
    case 'bell': // SOOTHE BELL — a bell (score)
      c.beginPath();
      c.moveTo(-s * 0.78, s * 0.5);
      c.quadraticCurveTo(-s * 0.55, s * 0.35, -s * 0.55, -s * 0.15);
      c.quadraticCurveTo(-s * 0.55, -s * 0.82, 0, -s * 0.82);
      c.quadraticCurveTo(s * 0.55, -s * 0.82, s * 0.55, -s * 0.15);
      c.quadraticCurveTo(s * 0.55, s * 0.35, s * 0.78, s * 0.5);
      c.closePath(); c.fill();
      c.beginPath(); c.arc(0, s * 0.72, s * 0.2, 0, Math.PI * 2); c.fill();
      break;
    case 'comet': // COMET SHEPHERD — three seeds with tails
      for (const [dx, dy] of [[0.45, -0.5], [-0.15, 0.05], [0.4, 0.6]]) {
        c.beginPath(); c.arc(s * dx, s * dy, s * 0.2, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.moveTo(s * (dx - 0.22), s * dy); c.lineTo(s * (dx - 0.78), s * dy); c.stroke();
      }
      break;
    case 'hexwall': // BULWARK BATTERY — a wall of hex segments
      for (const dx of [-0.6, 0, 0.6]) {
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          c[i ? 'lineTo' : 'moveTo'](s * dx + Math.cos(a) * s * 0.32, Math.sin(a) * s * 0.32 + (dx ? s * 0.1 : -s * 0.1));
        }
        c.closePath(); c.fill();
      }
      break;
    case 'mirror': // MIRROR SPECTRUM — a shot turned back
      c.beginPath(); c.moveTo(s * 0.62, -s * 0.9); c.lineTo(s * 0.62, s * 0.9); c.stroke();
      c.beginPath(); c.moveTo(-s * 0.8, -s * 0.7); c.lineTo(s * 0.3, 0); c.lineTo(-s * 0.5, s * 0.55); c.stroke();
      c.beginPath(); c.moveTo(-s * 0.9, s * 0.78); c.lineTo(-s * 0.26, s * 0.74); c.lineTo(-s * 0.62, s * 0.26); c.closePath(); c.fill();
      break;
    case 'lance': // AEGIS LANCE — a spear that breaks armor
      c.beginPath(); c.moveTo(-s * 0.8, s * 0.8); c.lineTo(s * 0.3, -s * 0.3); c.stroke();
      c.beginPath(); c.moveTo(s * 0.92, -s * 0.92); c.lineTo(s * 0.5, -s * 0.06); c.lineTo(s * 0.06, -s * 0.5); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-s * 0.55, s * 0.15); c.lineTo(-s * 0.15, s * 0.55); c.stroke();
      break;
    case 'gatling': // WAR MACHINE — a rotary barrel cluster
      c.beginPath();
      for (const dx of [-0.42, 0, 0.42]) { c.moveTo(s * dx, -s * 0.92); c.lineTo(s * dx, s * 0.45); }
      c.stroke();
      c.fillRect(-s * 0.72, -s * 0.2, s * 1.44, s * 0.3);
      c.beginPath(); c.arc(0, s * 0.68, s * 0.3, 0, Math.PI * 2); c.fill();
      break;
    case 'mystery': // an undiscovered recipe
      c.beginPath(); c.arc(0, -s * 0.32, s * 0.42, Math.PI * 1.05, Math.PI * 2.4, false);
      c.quadraticCurveTo(0, s * 0.05, 0, s * 0.3); c.stroke();
      c.beginPath(); c.arc(0, s * 0.74, s * 0.15, 0, Math.PI * 2); c.fill();
      break;
    default:
      c.beginPath(); c.arc(0, 0, s * 0.6, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}
const POWERS = {
  fire:   { key: 'fire',   icon: 'fire',   name: 'FIREBALL',       desc: 'BALLS BURN THROUGH BLOCKS',  color: '#ff7043' },
  laser:  { key: 'laser',  icon: 'laser',  name: 'LASERS',          desc: 'PADDLE AUTO-FIRES LASERS',   color: '#ffd54f',
    sname: 'SUPPORT LASERS', sdesc: 'AUTO-FIRING SIDE CANNONS' },
  multi:  { key: 'multi',  icon: 'multi',  name: 'MULTIBALL',      desc: 'EVERY BALL SPLITS IN THREE', color: '#ab47bc' },
  // shooter modes have no paddle — `wide` widens the item-collection reach.
  wide:   { key: 'wide',   icon: 'wide',   name: 'WIDE PADDLE',    desc: 'PADDLE GROWS LARGER',        color: '#42a5f5',
    sname: 'WIDE CATCH', sdesc: 'ITEM COLLECTION REACH GROWS' },
  slow:   { key: 'slow',   icon: 'slow',   name: 'SLOW-MO',        desc: 'ENEMIES SLOW DOWN — NOT YOUR WEAPON', color: '#4dd0e1' },
  shield: { key: 'shield', icon: 'shield', name: 'SHIELD',         desc: 'BARRIER PROTECTS THE FLOOR', color: '#66bb6a' },
  magnet: { key: 'magnet', icon: 'magnet', name: 'MAGNET',         desc: 'BALLS STICK — FIRE TO AIM',  color: '#ec407a' },
  star:   { key: 'star',   icon: 'star',   name: 'SCORE x2',       desc: 'POINTS ARE DOUBLED',         color: '#ffee58' },
  draco:  { key: 'draco',  icon: 'draco',  name: 'DRACO MISSILES', desc: 'HOMING MISSILES LAUNCH',     color: '#5c6bc0' },
  warp:   { key: 'warp',   icon: 'warp',   name: 'SKY WARP',       desc: 'BALLS PHASE UP TO THE HIGH GROUND', color: '#80d8ff' },
  heal:   { key: 'heal',   icon: 'heart',  name: 'MAX POTION',     desc: 'RESTORES 1 HP',              color: '#ff6f91' },
};
// random drop tables can never hand out (or replace) a Rift Shard.
const RIFT_SHARD = {
  key: 'riftShard', icon: 'fairy', name: 'RIFT SHARD',
  desc: 'ONE OF THREE PIECES THAT REWRITES THE FINAL ROUND', color: '#d780ff',
};
// ---- starter partner lines, ENGINE half. starterLine is the shared
// constructor every skin's roster builds with; STARTER_KIT carries the
// balance numbers + numeric tier/mode copy for the 18 type keys. Identity
// class builder in aetherfall.js. Numbers here, lore there.
function starterLine(ids, names, ability, blurb, tiers, mods = {}, modeCopy = null) {
  const shared = { ability, blurb, tiers };
  return { ids, names, ability, blurb, tiers, mods,
    modeCopy: modeCopy || { classic: shared, blaster: shared, junkie: shared } };
}
// per type key: { tiers, mods, modeTiers: { classic, blaster, junkie } } —
// modeTiers[mode] is that mode's tier copy (defaults to the shared tiers).
function starterKit(tiers, mods = {}, modeTiers = null) {
  return { tiers, mods, modeTiers: modeTiers || { classic: tiers, blaster: tiers, junkie: tiers } };
}
const STARTER_KIT = {
  normal: starterKit(['+8% DAMAGE · +5% SCORE', '+15% DAMAGE · +10% SCORE', '+25% DAMAGE · +20% SCORE'],
    { damage: [1.08, 1.15, 1.25], score: [1.05, 1.1, 1.2] }),
  // AFT-023: the ignite identity burns in EVERY mode now — the shooter kit
  // was a bare +damage line (its ember branch was classic-only dead code)
  // and measured slowest in the vessel probes.
  fire: starterKit(['RETURNS IGNITE 1 HIT · +5% DAMAGE', 'IGNITES 2 HITS · +10% DAMAGE', 'IGNITES 3 HITS · +15% DAMAGE'],
    { damage: [1.05, 1.1, 1.15], emberEvery: [5, 4, 3] }, {
      classic: [
        'PADDLE RETURNS IGNITE THE NEXT HIT · +5% DAMAGE',
        'PADDLE RETURNS IGNITE THE NEXT 2 HITS · +10% DAMAGE',
        'PADDLE RETURNS IGNITE THE NEXT 3 HITS · +15% DAMAGE',
      ],
      blaster: ['EVERY 5TH HIT KINDLES THE TARGET · +5% DAMAGE', 'EVERY 4TH HIT KINDLES · +10% DAMAGE', 'EVERY 3RD HIT KINDLES HOTTER · +15% DAMAGE'],
      junkie: ['EVERY 5TH HIT KINDLES THE TARGET · +5% DAMAGE', 'EVERY 4TH HIT KINDLES · +10% DAMAGE', 'EVERY 3RD HIT KINDLES HOTTER · +15% DAMAGE'],
    }),
  water: starterKit([
      '20% COOLER · SHIELD EVERY 5 RETURNS',
      '24% COOLER · SHIELD EVERY 4 RETURNS',
      '28% COOLER · SHIELD EVERY 3 RETURNS',
    ],
    { heat: [0.8, 0.76, 0.72] }, {
      classic: [
        'SHOTS BUILD 20% LESS HEAT · SHIELD EVERY 5 RETURNS',
        'SHOTS BUILD 24% LESS HEAT · SHIELD EVERY 4 RETURNS',
        'SHOTS BUILD 28% LESS HEAT · SHIELD EVERY 3 RETURNS',
      ],
      blaster: [
        'SHOTS BUILD 20% LESS HEAT · WATER-TYPE DEFENSE',
        'SHOTS BUILD 24% LESS HEAT · WATER-TYPE DEFENSE',
        'SHOTS BUILD 28% LESS HEAT · WATER-TYPE DEFENSE',
      ],
      junkie: [
        'WATER OFFENSE/DEFENSE · SHOTS BUILD 20% LESS HEAT',
        'WATER OFFENSE/DEFENSE · SHOTS BUILD 24% LESS HEAT',
        'WATER OFFENSE/DEFENSE · SHOTS BUILD 28% LESS HEAT',
      ],
    }),
  // AFT-008 §9.4: the electric line is FAST CHAIN/SURGE TEMPO now, not raw
  // supremacy — the old 2.2×/0.58-cadence/75%-Surge inheritance defined the
  // whole campaign's ceiling before any path or matchup. Identity kept.
  electric: starterKit([
      '+15% DAMAGE · FASTER FIRE · 20% MEGA · CHAIN EVERY 8 HITS',
      '+25% DAMAGE · FASTER FIRE · 35% MEGA · CHAIN EVERY 7',
      '+40% DAMAGE · RAPID FIRE · 50% MEGA · CHAIN 2 EVERY 6',
    ],
    // AFT-021 P6: the deliberately-strong pick trims from the measured +45%
    // over the median vessel toward the ~+25% design band (damage and the
    // tier-III fire rate; the chain/Mega identity is untouched)
    { damage: [1.12, 1.2, 1.3], megaStart: [0.2, 0.35, 0.5], megaPassive: [0.006, 0.01, 0.015], fireRate: [0.95, 0.9, 0.82], chainEvery: [8, 7, 6], chainTargets: [1, 1, 2] }),
  grass: starterKit(['+20% DROPS · EXPANDED CATCH', '+35% DROPS · WIDER CATCH', '+50% DROPS · WIDEST CATCH'],
    { drop: [1.2, 1.35, 1.5], catchReach: [16, 22, 28] }),
  ice: starterKit(['EVERY 10 KOS SLOWS TIME 3s', 'EVERY 8 KOS SLOWS TIME 4s', 'EVERY 6 KOS SLOWS TIME 5s'],
    { chillEvery: [10, 8, 6], chillDur: [3, 4, 5] }),
  fighting: starterKit(['+16% DAMAGE PER MISSING HP', '+24% PER MISSING HP · +20% VS BOSSES', '+34% PER MISSING HP · +30% VS BOSSES'],
    { guts: [0.16, 0.24, 0.34], bossDamage: [1, 1.2, 1.3] }),
  // AFT-023: 0.12/0.2/0.3 → 0.10/0.17/0.24 — the per-target stack never
  // decays, so long boss fights converged on ×2.2 (measured −24% vs median).
  poison: starterKit(['REPEATED HITS STACK +6% DAMAGE', 'STACKS +11% DAMAGE', 'STACKS +16% DAMAGE'],
    { corrosion: [0.06, 0.11, 0.16] }),
  // AFT-023: trimmed 1.25/1.4/1.6 → 1.18/1.3/1.42 — a finale is nothing but
  // armored/boss targets, so this read as an unconditional multiplier there
  // (measured fastest vessel, −28% vs median).
  ground: starterKit(['+10% VS ARMOR/BOSSES · QUAKE EVERY 10 HITS', '+18% · QUAKE EVERY 8', '+26% · QUAKE EVERY 6'],
    { armorDamage: [1.10, 1.18, 1.26], quakeEvery: [10, 8, 6] }),
  flying: starterKit(['+12% WIDTH · +20% FOLLOW', '+20% WIDTH · +35% FOLLOW', '+30% WIDTH · +50% FOLLOW'],
    { paddle: [1.12, 1.2, 1.3], follow: [1.2, 1.35, 1.5], fireRate: [0.95, 0.9, 0.82] }),
  psychic: starterKit(['EVERY 8TH HIT DEALS 1.75×', 'EVERY 6TH HIT DEALS 2×', 'EVERY 5TH HIT DEALS 2.25×'],
    { critEvery: [8, 6, 5], critMul: [1.75, 2, 2.25] }),
  bug: starterKit(['EVERY 9 KOS HITS 1 EXTRA TARGET', 'EVERY 7 KOS HITS 2', 'EVERY 5 KOS HITS 3'],
    { swarmEvery: [9, 7, 5], swarmTargets: [1, 2, 3] }),
  rock: starterKit(['START WITH +1 HP', 'START WITH +2 HP', 'START WITH +3 HP'],
    { bonusHp: [1, 2, 3] }),
  ghost: starterKit(['15% DODGE CHANCE', '22% DODGE CHANCE', '30% DODGE CHANCE'],
    { dodge: [0.15, 0.22, 0.3] }),
  dragon: starterKit(['START 20% MEGA · +1s DURATION', 'START 35% · +2s', 'START 50% · +3s'],
    { megaStart: [0.2, 0.35, 0.5], megaPassive: [0.008, 0.012, 0.018], megaDur: [1, 2, 3] }),
  // AFT-023: dark gains its FINISHER half — combo damage is structurally
  // dead against bosses (kills reset on any hit), so weakened targets
  // (<35% HP) now take execute damage. Measured 2nd-slowest vessel before.
  dark: starterKit(['COMBOS +1.5% EACH · +15% VS WEAKENED', 'COMBOS +2.5% · +25% VS WEAKENED', 'COMBOS +4% · +40% VS WEAKENED'],
    { comboDamage: [0.015, 0.025, 0.04], comboScore: [0.01, 0.015, 0.025], execute: [1.15, 1.25, 1.4] }),
  steel: starterKit(['START WITH 1 SHIELD', 'START WITH 2 SHIELDS', 'START WITH 3 SHIELDS'],
    { shieldStart: [1, 2, 3] }),
  fairy: starterKit(['POTION PITY 7 · +20% CATCHES', 'PITY 5 · +35% CATCHES', 'PITY 4 · +55% CATCHES'],
    { healPity: [7, 5, 4], healChance: [1.25, 1.5, 1.8], catch: [1.2, 1.35, 1.55] }),
};

// Returns copy that describes what the starter actually does in the selected
// mode. `tier` is one-based (1–3); invalid modes fall back to classic.
function starterModeCopy(starter, mode = 'classic', tier = 1) {
  const mon = SKIN.starterMon[starter];
  if (!mon) return null;
  const copy = mon.modeCopy[mode] || mon.modeCopy.classic;
  const tierIndex = Math.max(0, Math.min(copy.tiers.length - 1, Math.floor(Number(tier) || 1) - 1));
  return {
    ability: copy.ability,
    blurb: copy.blurb,
    tiers: copy.tiers,
    tier: copy.tiers[tierIndex],
  };
}
// partner ability level: grows with total regions cleared (evolves at 4 & 7)
function starterStage(level, starter = SETTINGS.starter) {
  const regionsIn = Math.floor((level - 1) / STAGES);
  if (starter === 'electric') return regionsIn >= 6 ? 3 : regionsIn >= 4 ? 2 : 1;
  return regionsIn >= 6 ? 3 : regionsIn >= 3 ? 2 : 1;
}
function starterMod(key, fallback = 0) {
  const mon = SKIN.starterMon[G.starter];
  const value = mon && mon.mods && mon.mods[key];
  if (value == null) return fallback;
  return Array.isArray(value) ? (value[Math.max(0, Math.min(value.length - 1, G.starterLvl - 1))] ?? fallback) : value;
}
function starterPerk() { return SKIN.starterMon[G.starter]?.ability || null; }

// ---- species-aware motion: each skin lists per-species gait overrides in
// keeps the type-derived fallback families below.
// gait families by TYPE — the fallback when no species override exists
const GAIT_FLAP_T = new Set(['flying', 'dragon', 'bug']);
const GAIT_SWIM_T = new Set(['water', 'ice']);
const GAIT_HOVER_T = new Set(['ghost', 'psychic', 'fairy', 'poison']);
function motionProfile(poke) {
  const o = SKIN.motionById[poke.id];
  if (o) return o;
  if (GAIT_FLAP_T.has(poke.t)) return 'winged';
  if (GAIT_SWIM_T.has(poke.t)) return 'swim';
  if (GAIT_HOVER_T.has(poke.t)) return 'hover';
  return 'biped';
}

const POWER_BY_TYPE = {
  fire: 'fire',
  electric: 'laser',
  ghost: 'multi', dark: 'multi', poison: 'multi',
  water: 'slow', ice: 'slow',
  grass: 'shield', bug: 'shield',
  psychic: 'magnet', fairy: 'magnet',
  rock: 'wide', ground: 'wide', fighting: 'wide', steel: 'wide',
  normal: 'star',
  flying: 'warp', // bird ranks carry you to the high ground
  dragon: 'draco',
};
// attacking element → types it is super-effective against
const EFFECTIVE = {
  fire: ['grass', 'bug', 'ice', 'steel'],
  water: ['fire', 'rock', 'ground'],
  grass: ['water', 'rock', 'ground'],
  electric: ['water', 'flying'],
  ice: ['grass', 'ground', 'flying', 'dragon'],
  fighting: ['normal', 'rock', 'ice', 'dark', 'steel'],
  poison: ['grass', 'fairy'],
  ground: ['fire', 'electric', 'poison', 'rock', 'steel'],
  flying: ['grass', 'fighting', 'bug'],
  psychic: ['fighting', 'poison'],
  bug: ['grass', 'psychic', 'dark'],
  rock: ['fire', 'ice', 'flying', 'bug'],
  ghost: ['psychic', 'ghost'],
  dragon: ['dragon'],
  dark: ['psychic', 'ghost'],
  steel: ['ice', 'rock', 'fairy'],
  fairy: ['fighting', 'dragon', 'dark'],
  normal: [],
};
// attacking element → types that RESIST it (half damage)
const RESIST = {
  fire: ['fire', 'water', 'rock', 'dragon'],
  water: ['water', 'grass', 'dragon'],
  grass: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'],
  electric: ['electric', 'grass', 'dragon', 'ground'],
  ice: ['fire', 'water', 'ice', 'steel'],
  fighting: ['poison', 'flying', 'psychic', 'bug', 'fairy', 'ghost'],
  poison: ['poison', 'ground', 'rock', 'ghost', 'steel'],
  ground: ['grass', 'bug', 'flying'],
  flying: ['electric', 'rock', 'steel'],
  psychic: ['psychic', 'steel', 'dark'],
  bug: ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'],
  rock: ['fighting', 'ground', 'steel'],
  ghost: ['dark', 'normal'],
  dragon: ['steel', 'fairy'],
  dark: ['fighting', 'dark', 'fairy'],
  steel: ['fire', 'water', 'electric', 'steel'],
  fairy: ['fire', 'poison', 'steel'],
  normal: ['rock', 'steel', 'ghost'],
};

// ── ELEMENT FAMILIES (docs/ELEMENTS_PLAN.md) ───────────────────────────────
// A skin may collapse the 18 type keys into a few ELEMENT FAMILIES joined by
// ONE rule: each family beats the next one round `order` and is weak to the
// one behind it (`SKIN.elementFamilies` — { order, fams, of }). The keys stay
// engine keys; only the ANSWER to "does A beat B" changes. Every matchup
// question in the game goes through the four helpers below — never read
// EFFECTIVE/RESIST directly. No family table → the classic charts, which IS
function elementFams() { return (typeof SKIN !== 'undefined' && SKIN.elementFamilies) || null; }
// family key of a type ('ember' …), or null when the skin has no families
function typeFamily(t) { const F = elementFams(); return (F && t && F.of[t]) || null; }
function famInfo(f) { const F = elementFams(); return (F && f && F.fams[f]) || null; }
function famBeats(f) { // the family `f` beats (next round the ring)
  const F = elementFams(); if (!F || !f) return null;
  const i = F.order.indexOf(f); return i < 0 ? null : F.order[(i + 1) % F.order.length];
}
function famWeakTo(f) { // the family that beats `f` (the one behind it)
  const F = elementFams(); if (!F || !f) return null;
  const i = F.order.indexOf(f); return i < 0 ? null : F.order[(i + F.order.length - 1) % F.order.length];
}
// THE OPENING IS PLAIN: on a family skin the flight game's first stage SHOWS
// no element UI at all — no badges, no cues, no readout, no lesson
// (INTRO_SCHEDULE.matchups). Presentation only: the damage rule itself is
// live from the first shot, so the gate can never move the sim or a seed.
function elementsShown() {
  return !!elementFams() && (typeof G === 'undefined' || !G || introOpen('matchups'));
}
// does an attack of type `att` deal SUPER damage to a defender of type `def`?
function typeBeats(att, def) {
  if (!att || !def) return false;
  const F = elementFams();
  if (!F) return (EFFECTIVE[att] || []).includes(def);
  return !!F.of[att] && famBeats(F.of[att]) === F.of[def];
}
// is an attack of type `att` RESISTED by a defender of type `def`?
function typeResists(att, def) {
  if (!att || !def) return false;
  const F = elementFams();
  if (!F) return (RESIST[att] || []).includes(def);
  return !!F.of[def] && famBeats(F.of[def]) === F.of[att];
}
// the types an attack beats / is resisted by, for copy and for picking a
// counter. Family skins answer with ONE representative type per family.
function typeBeatsList(att) {
  const F = elementFams();
  if (!F) return EFFECTIVE[att] || [];
  const b = famBeats(F.of[att]); return b ? [F.fams[b].rep] : [];
}
function typeWeakList(att) {
  const F = elementFams();
  if (!F) return RESIST[att] || [];
  const w = famWeakTo(F.of[att]); return w ? [F.fams[w].rep] : [];
}
// every attack type that beats `def` (orb offers, counter-tuning). Family
// skins offer each beating family ONCE, as its representative type.
function typeCounters(def) {
  const F = elementFams();
  if (!F) return Object.keys(EFFECTIVE).filter(el => EFFECTIVE[el].includes(def));
  const w = famWeakTo(F.of[def]); return w ? [F.fams[w].rep] : [];
}
// the glyph that DRAWS a type: its family's glyph on a family skin
function typeGlyph(t) { const f = famInfo(typeFamily(t)); return f ? f.glyph : t; }

// ============================================================
//  WAVE MODIFIERS (announced twists, one-line multipliers)
// ============================================================
const MODIFIERS = [
  { key: 'winds',  icon: 'wind',   name: 'GUSTY WINDS', desc: 'THE BALL CURVES IN THE WIND', color: '#90a4ae' },
  { key: 'ambush', icon: 'target', name: 'AMBUSH',      desc: 'ENEMY FIRE IS DOUBLED',       color: '#ff5252' },
  { key: 'swift',  icon: 'swift',  name: 'SWIFT WAVE',  desc: 'FASTER DESCENT, MORE DROPS',  color: '#4dd0e1' },
  { key: 'bounty', icon: 'coin',   name: 'BOUNTY',      desc: 'DOUBLE POINTS, BOLDER FOES',  color: '#ffd54f' },
];

// Classic BREAKER regions introduce one readable brick rule at a time. These
// are still ordinary ball-breakable bricks: the icon and short intro explain
// the twist, while the region mapping makes learning predictable.
const BRICK_BEHAVIORS = {
  treasure: { icon: 'coin', color: '#ffd54f', name: 'TREASURE BRICKS', desc: 'BREAK THEM FOR A GUARANTEED ITEM' },
  bomb:     { icon: 'fire', color: '#ff7043', name: 'BOMB BRICKS', desc: 'BREAK THEM TO DAMAGE NEARBY BRICKS' },
  shift:    { icon: 'swift', color: '#80d8ff', name: 'SLIDER BRICKS', desc: 'THE MARKED ROWS GLIDE SIDE TO SIDE' },
  link:     { icon: 'laser', color: '#ce93d8', name: 'LINKED BRICKS', desc: 'DAMAGE ONE LINK TO DAMAGE ITS PARTNER' },
  split:    { icon: 'multi', color: '#90caf9', name: 'SPLITTER BRICKS', desc: 'THEY BREAK INTO TWO SMALLER TARGETS' },
  shield:   { icon: 'shield', color: '#66bb6a', name: 'SHIELD GENERATORS', desc: 'BREAK THE GENERATOR TO EXPOSE ITS NEIGHBORS' },
  regen:    { icon: 'heart', color: '#81c784', name: 'REGEN BRICKS', desc: 'DAMAGED BRICKS SLOWLY REPAIR THEMSELVES' },
  volatile: { icon: 'fire', color: '#ff5252', name: 'VOLATILE SLIDERS', desc: 'MOVING BOMBS CAN CLEAR A WHOLE CLUSTER' },
  reactor:  { icon: 'mega', color: '#ffd740', name: 'REACTOR BRICKS', desc: 'HARD TARGETS DROP ITEMS AND DETONATE' },
};
const BRICK_BEHAVIOR_ORDER = ['treasure', 'bomb', 'shift', 'link', 'split', 'shield', 'regen', 'volatile', 'reactor'];

// ============================================================
//  SKILL TREE — five paths, four tiers each. The two offense paths deliberately
//  solve different problems: VOLLEY covers space while IMPACT rewards a lined-
//  up shot. The remaining paths own survival, Mega tempo, and pickups/score.
//  Every tier has an in-play tell on the pilot rig; levels are permanent...
//  unless you are knocked out, which burns tree levels instead of ending the run.
// ============================================================
const PATHS = {
  arsenal: { name: 'VOLLEY', role: 'VOLUME FIRE', crole: 'BALL CONTROL & MULTIBALL', family: 'offense', color: '#80d8ff',
    summary: 'RATE OF FIRE · COVER MORE LANES', csummary: 'MORE BALLS · WIDER CONTROL', tell: 'CYAN MULTI-BARREL RIG', tiers: [
    { key: 'coolant',   icon: 'slow',   name: 'COOLANT', cname: 'CONTROL CORE',
      desc: 'BALL SPEED CAP −8% · EASIER RETURNS', sdesc: 'BLASTER HEAT PER SHOT −25%',
      visual: 'CYAN COOLANT HALO AROUND THE WEAPON CORE',
      see: 'YOUR BOLTS TRAIL COOL BLUE · THE HEAT RING GAINS A TEAL RESERVE' },
    { key: 'intercept', icon: 'target', name: 'INTERCEPTOR', cname: 'RALLY GUARD',
      desc: 'RALLY BARRIER +1 CHARGE', sdesc: 'BOLTS DESTROY +1 ENEMY SHOT BEFORE FADING',
      visual: 'CYAN TARGETING PRONGS FRAME THE MUZZLE' },
    { key: 'twin',      icon: 'twinbolt',  name: 'TWIN CANNON', cname: 'TWIN ORB',
      desc: 'MULTIBALL — SERVE WITH A SECOND BALL',
      sdesc: 'FIRE TWO BOLTS · EACH DEALS 60% DAMAGE', visual: 'TWO SEPARATE CYAN FIRING POINTS' },
    { key: 'hyper',     icon: 'swift',  name: 'HYPER CYCLE', cname: 'WIDE ARRAY',
      desc: 'PADDLE 15% WIDER · COVER MORE LANES', sdesc: 'FIRES 20% FASTER · HEAT PER SHOT −15%',
      visual: 'CYCLER FINS OPEN BESIDE THE TWIN MUZZLES' },
  ]},
  impact: { name: 'IMPACT', role: 'HEAVY & CHARGE', crole: 'BALL POWER', family: 'offense', color: '#ff8a65',
    summary: 'FEWER, HEAVIER SHOTS · CHARGED HITS DETONATE', csummary: 'HEAVIER BALL · BIGGER HITS', tell: 'AMBER HEAVY-BOLT CORE', tiers: [
    { key: 'heavy',   icon: 'shell', name: 'HEAVY BOLT', cname: 'HEAVY CORE',
      desc: 'BALL 18% LARGER · BRICK DAMAGE +15%',
      sdesc: 'BOLTS 30% WIDER · DAMAGE +15% · CHARGE FILLS IN 0.8s',
      visual: 'AMBER HEAVY-BORE RING AROUND THE MUZZLE' },
    { key: 'demo',    icon: 'blast',   name: 'SPLASH CHARGE', cname: 'IMPACT CHARGE',
      desc: 'BALL BRICK DAMAGE +25%', sdesc: 'CHARGED SHOTS DETONATE — SPLASH DAMAGE AROUND THE HIT',
      visual: 'TWO AMBER CHARGE MOTES ORBIT THE HEAVY BORE' },
    { key: 'pulse',   icon: 'pierce',  name: 'PULSE ROUND', cname: 'POWER CORE',
      desc: 'BALL BRICK DAMAGE +30%',
      sdesc: 'EVERY 5TH VOLLEY PIERCES 2 TARGETS', visual: 'FOUR AMBER PULSE NOTCHES MARK THE BARREL' },
    { key: 'impactX', icon: 'star',   name: 'NOVA ROUND', cname: 'SHATTER CORE',
      desc: 'BALL DAMAGE +30% · CRUSHES BRICKS & BOSSES',
      sdesc: 'PULSE EVERY 4TH VOLLEY · 2× DMG · BIGGER CHARGE BLAST',
      visual: 'A LARGE AMBER NOVA CROWN SURROUNDS THE WEAPON' },
  ]},
  prism: { name: 'PRISM', role: 'TYPE MASTERY', family: 'element', color: '#26c6da',
    summary: 'BEND TYPE MATCHUPS IN YOUR FAVOR', tell: 'TEAL PRISM FACETS', tiers: [
    { key: 'attune',    icon: 'psychic',  name: 'ATTUNE',    desc: 'ELEMENT PICKUPS LAST 50% LONGER',
      visual: 'ONE TEAL FACET LOCKS TO YOUR CURRENT ELEMENT',
      see: 'A BAND RINGS YOU AND DRAINS WHILE AN ELEMENT PICKUP LASTS' },
    { key: 'amplify',   icon: 'electric', name: 'AMPLIFY',   desc: 'SUPER-EFFECTIVE HITS DEAL +30% DAMAGE',
      visual: 'A SECOND PRISM FACET CREATES A SHARP STAR GLINT' },
    { key: 'transfuse', icon: 'fairy',    name: 'TRANSFUSE', desc: 'ELEMENT ORBS ARRIVE 40% SOONER · BAD MATCHUPS NEVER BURN YOUR ELEMENT OFF',
      visual: 'THREE FACETS TURN AS AN ELEMENT COMPASS' },
    { key: 'prismX',    icon: 'lens',   name: 'OMNI LENS', desc: 'RESISTANCES IGNORED — NOTHING SHRUGS OFF YOUR ELEMENT',
      visual: 'A COMPLETE FOUR-FACET OMNI LENS FRAMES THE PILOT' },
  ]},
  aegis: { name: 'AEGIS', role: 'SURVIVAL', family: 'defense', color: '#66bb6a',
    summary: 'SHIELDS ABSORB LETHAL HITS · RECHARGING DEFENSE', tell: 'GREEN ARMOR SOCKETS + SHIELD BUBBLE', tiers: [
    { key: 'guard',     icon: 'shield', name: 'HOME GUARD',   desc: 'START WAVES SHIELDED · SHIELDS SAVE BALLS & BLOCK HITS',
      sdesc: 'START WAVES SHIELDED · A SHIELD ABSORBS ONE HIT', visual: 'GREEN SHIELD SOCKET ABOVE THE PILOT' },
    { key: 'bulwark',   icon: 'bulwark', name: 'BULWARK',      desc: 'SHIELD CAPACITY 3 → 5',
      visual: 'SEGMENTED GREEN ARMOR PLATES WIDEN THE SHIELD ARC' },
    { key: 'wide',      icon: 'wide',   name: 'LONG FRAME',   desc: 'PADDLE PERMANENTLY 18% WIDER',
      sdesc: 'CATCH REACH +18% · YOUR HURTBOX STAYS SMALL', visual: 'GREEN SIDE WINGS EXTEND YOUR COLLECTION REACH' },
    { key: 'aegisX',    icon: 'shieldregen', name: 'SUPER SHIELD', desc: 'A SHIELD CHARGE REGROWS EVERY 10 SECONDS · +1 MAX LIFE NOW · A MISSING SEGMENT RESTORED EACH REGION',
      visual: 'A ROTATING REGENERATOR MARK TRAVELS THE SHIELD CROWN' },
  ]},
  surge: { name: 'SURGE', role: 'MEGA TEMPO', family: 'tempo', color: '#ffd54f',
    summary: 'CHARGE MEGA OFTEN · EVERY RANK: MEGA DAMAGE +10%', tell: 'GOLD OVERDRIVE CORE', tiers: [
    { key: 'momentum',  icon: 'mega', name: 'MOMENTUM',       desc: 'RETURNS +2% MEGA · BLASTER HITS +0.2%',
      sdesc: 'EVERY BLASTER HIT CHARGES +0.4% MEGA', visual: 'A GOLD POWER RING LIGHTS BENEATH THE PILOT',
      see: 'EVERY HIT SENDS A GOLD MOTE TO THE MEGA METER' },
    { key: 'rally',     icon: 'star', name: 'RALLY MASTER',   desc: 'KILLS CHARGE MEGA · BARRIER +1 · RALLY SCORE +50%',
      sdesc: 'KILLS CHARGE MEGA ×2.5 · COMBO SCORE +50%', visual: 'GOLD KILL SPARKS ORBIT THE POWER RING' },
    { key: 'blaze',     icon: 'fire', name: 'OVERDRIVE CORE', desc: 'MEGA LASTS 2s LONGER · FIRE BLASTS 35% LARGER',
      visual: 'GOLD POWER VEINS RUN INTO THE PILOT SILHOUETTE' },
    { key: 'megaX',     icon: 'mega', name: 'APEX MEGA',      desc: 'MEGA LASTS 4s LONGER · ATTACK DAMAGE +40%',
      visual: 'THE OVERDRIVE CORE GAINS A WHITE APEX CROWN' },
  ]},
  // AFT-007: the old pickup/score path is now a WEAPON — a returning relic
  // glaive. The path key and all four tier KEYS are storage-stable and ride
  // unchanged (an owned rank simply becomes the matching relic rank); the
  // old perks were rehomed: item magnet is baseline QoL, the catch score
  // bonus moved to mastery medals, FORTUNE's drop bonus moved to research,
  // and the periodic extra life lives on the AEGIS capstone now.
  bond: { name: 'RELIC', role: 'RETURNING GLAIVE', family: 'utility', color: '#ec407a',
    summary: 'A GLAIVE THAT FLIES OUT AND RETURNS · COVERS NEW LANES', tell: 'PINK RELIC BLADE RACK', tiers: [
    { key: 'magnetize', icon: 'glaive',   name: 'RELIC GLAIVE',  desc: 'EVERY 6TH BALL HIT LAUNCHES A RELIC ARC THAT SWEEPS ABOVE AND RETURNS',
      sdesc: 'EVERY 4TH SHOT ALSO LAUNCHES A RETURNING RELIC GLAIVE', visual: 'A CURVED RELIC BLADE RACKS BESIDE THE PILOT' },
    { key: 'bond',      icon: 'recall', name: 'RECALL EDGE',   desc: 'THE RETURN PASS DEALS DOUBLE DAMAGE',
      sdesc: 'THE RETURN PASS DEALS DOUBLE DAMAGE AND INTERCEPTS ONE ENEMY SHOT', visual: 'THE BLADE TRAILS A BRIGHT RECALL EDGE' },
    { key: 'fortune',   icon: 'orbit',     name: 'TWIN ORBIT',    desc: 'TWO RELICS FLY ON OFFSET ARCS',
      visual: 'A SECOND BLADE RACKS ON THE OTHER WING' },
    { key: 'revive',    icon: 'crown',    name: 'CROWNED RELIC', desc: 'MEGA IGNITION ALSO FANS OUT EVERY BANKED RELIC',
      sdesc: 'A FULL CHARGE ALSO FANS OUT EVERY BANKED RELIC', visual: 'A CROWN OF RELIC BLADES ORBITS THE RIG' },
  ]},
};
const PATH_KEYS = Object.keys(PATHS);
function junkieTierName(pathKey, tierIdx) {
  const tier = PATHS[pathKey].tiers[tierIdx];
  if (G.mode === 'junkie' && SKIN.junkieItems[pathKey] && SKIN.junkieItems[pathKey][tierIdx]) {
    return SKIN.junkieItems[pathKey][tierIdx];
  }
  return G.mode === 'classic' && tier.cname ? tier.cname : tier.name;
}
// Cards, the tree atlas, and pick confirmations all describe what a tier does
// IN THE CURRENT MODE — a shooter-mode player never reads about paddles/balls.
function tierDesc(pathKey, tierIdx) {
  const tier = PATHS[pathKey].tiers[tierIdx];
  return (G.mode !== 'classic' && tier.sdesc) ? tier.sdesc : tier.desc;
}
// WHAT YOU WILL SEE (pacing step 1): the one line a NEW draft card and the
// proving shot show under the effect — what changes ON SCREEN once this is
// installed. A tier's `see` (authored for the shooter modes, where a quiet
// first rank gained a visible rider) wins over its rig `visual`; a web node
// prefers its in-play `proc` tell. Copy only — a choice with none returns null.
function upgradeSeeLine(c) {
  if (!c || c.reforge || c.secret || c.stack) return null;
  if (c.web) return c.web.proc || c.web.visual || null;
  const t = c.tier || (c.pathKey && PATHS[c.pathKey] && PATHS[c.pathKey].tiers[c.tierIdx]);
  if (!t) return null;
  return (G.mode !== 'classic' && t.see) || t.visual || null;
}
function pathRole(pathKey) {
  const path = PATHS[pathKey];
  return G.mode === 'classic' && path.crole ? path.crole : path.role;
}
function pathSummary(pathKey) {
  const path = PATHS[pathKey];
  return G.mode === 'classic' && path.csummary ? path.csummary : path.summary;
}
function tierTags(pathKey, tierIdx) {
  const family = PATHS[pathKey].family;
  if (family === 'offense') {
    if (G.mode !== 'classic') return tierIdx === 0 ? ['BLASTER', 'CHARGE'] : ['BLASTER'];
    return ['BALL']; // classic offense is pure ball power now — no paddle gun
  }
  if (family === 'defense') return ['DEFENSE'];
  if (family === 'element') return [typeWord()];
  if (family === 'tempo') return [lex('MEGA')];
  return ['RELIC', 'WEAPON'];
}
function tierSynergy(pathKey, tierIdx) {
  const family = PATHS[pathKey].family;
  if (family === 'offense' && pathLvl('surge')) return lex('SYNERGY: MORE HITS CHARGE MEGA FASTER');
  if (family === 'defense' && pathLvl('bond')) return 'SYNERGY: A RETURNING RELIC COVERS THE SHIELD LANE';
  if (family === 'element' && G.starter) return 'SYNERGY: AMPLIFIES YOUR ' + SKIN.strings.partnerWord + ' ' + typeWord();
  if (family === 'tempo') return lex('SYNERGY: EVERY ' + PATHS.surge.name + ' RANK ADDS +10% MEGA DAMAGE');
  if (family === 'utility' && pathLvl('aegis')) return 'SYNERGY: THE RETURN PASS CAN GUARD YOUR LANE';
  return 'BUILDS TOWARD ' + PATHS[pathKey].tiers[Math.min(3, tierIdx + 1)].name;
}
function tierComparison(pathKey, tierIdx) {
  if (tierIdx <= 0) return 'NEW PATH · TIER I';
  return 'UPGRADES ' + junkieTierName(pathKey, tierIdx - 1) + ' · TIER ' + (tierIdx + 1);
}
// As authored paths cap, every mode fills empty offers with these small mastery
// stacks. In SPACE JUNKIE they are literal held items orbiting the pilot.
const STACK_ITEMS = [
  { key: 'orb',  name: 'LIFE ORB',       icon: 'mega',   color: '#b388ff', desc: 'ALL ATTACK DAMAGE +6% — STACKS FOREVER' },
  { key: 'ice',  name: 'NEVER-MELT ICE', icon: 'slow',   color: '#80deea', desc: 'BLASTER HEAT −6% PER SHOT — STACKS FOREVER' },
  { key: 'bell', name: 'SOOTHE BELL',    icon: 'bell',  color: '#f48fb1', desc: 'ALL SCORE +6% — STACKS FOREVER' },
  // ---- AFFINITY satellites (Round S6). A skin with SKIN.affinities lets
  // the player pick LIGHT or DARK at setup; the pick swaps which trio fills
  // empty draft slots (activeSatellites) — same machinery, same slot rules,
  // the 50-node web and its caps untouched. Keys are additive G.stacks keys.
  { key: 'dawn',  affinity: 'light', name: 'DAWNLIGHT CHARM', icon: 'star',  color: '#ffe082', desc: 'POWER-UP DROPS +8% — STACKS FOREVER' },
  { key: 'halo',  affinity: 'light', name: 'HALO WARD',       icon: 'shield', color: '#fff59d', desc: 'EVERY 25 KILLS RAISES A SHIELD — STACKS QUICKEN IT' },
  { key: 'grace', affinity: 'light', name: 'GRACE LIGHT',     icon: 'heart', color: '#ffd54f', desc: 'POTIONS ALSO BANK 15% MEGA — STACKS FOREVER' },
  { key: 'fang',  affinity: 'dark',  name: 'VOID FANG',       icon: 'dark',  color: '#b388ff', desc: 'ALL DAMAGE +7% · SCORE −3% — STACKS FOREVER' },
  { key: 'tithe', affinity: 'dark',  name: 'BLOOD TITHE',     icon: 'mega',  color: '#ce93d8', desc: 'EVERY KILL BANKS +0.9% MEGA — STACKS FOREVER' },
  { key: 'hex',   affinity: 'dark',  name: 'UMBRAL HEX',      icon: 'ghost', color: '#9575cd', desc: 'CHARGED SHOTS +9% DAMAGE — STACKS FOREVER' },
];
const AFFINITIES = {
  light: { key: 'light', name: 'LIGHT', color: '#ffd97a', tag: 'WARD · MEND · SHINE',
    desc: 'RADIANT SATELLITES: DROPS, SHIELDS, MEGA FROM MENDING' },
  dark: { key: 'dark', name: 'DARK', color: '#b388ff', tag: 'DRAIN · CRIT · RISK',
    desc: 'VOID SATELLITES: DAMAGE, KILL-FED MEGA, CHARGED CRUELTY' },
};
function stackN(k) { return (G.stacks && G.stacks[k]) || 0; }
function freshStacks() {
  const s = {}; for (const it of STACK_ITEMS) s[it.key] = 0; return s;
}
function affinityColor() {
  return (SKIN.affinities && AFFINITIES[SETTINGS.affinity]) ? AFFINITIES[SETTINGS.affinity].color : null;
}
// upgrades never enter the ordinary tree or reroll pool.
const SECRET_UPGRADES = [
  { key: 'heart', name: 'PARADOX HEART', icon: 'heart', color: '#ff80ab',
    desc: '+1 MAX HP · FULLY HEAL · FILL THE MEGA METER' },
  { key: 'lens', name: 'RIFT LENS', icon: 'psychic', color: '#80d8ff',
    desc: '+15% ALL DAMAGE · ATTACKS IGNORE TYPE RESISTANCE' },
  { key: 'echo', name: 'ECHO RELAY', icon: 'electric', color: '#d780ff',
    desc: 'EVERY 7TH DAMAGE HIT CHAINS TO TWO OTHER TARGETS' },
];
// ============================================================
//  THE UPGRADE WEB — bridges, superskills, mastery satellites
//  The 24 authored tiers above stay the save-stable ANCHOR nodes; everything
//  here is ADDITIVE (new G.upg keys only, never renamed). Bridges live between
//  ADJACENT constellation wedges, superskills cap each spoke, and the three
//  mastery stacks dock as satellites on their home wedge. Evolution ("Form")
//  gates read the pilot's ACTUAL tier: G.starterLvl (NO PARTNER's training
// ============================================================
// Wedge display order for the constellation map. Chosen so that every bridge
// connects two ADJACENT wedges (the bridge cycle arsenal–impact–prism–surge–
// aegis–bond is a Hamiltonian cycle through the six paths). PATH_KEYS order
// is untouched — this is presentation + adjacency data only.
const WEB_SPOKE_ORDER = ['arsenal', 'impact', 'prism', 'surge', 'aegis', 'bond'];
// FORM II bridge synergies: each connects the two wedges it sits between,
// costs one stage-clear pick, requires at least one owned node on EACH side,
// and is a real two-system mechanic — never a free shortcut. `desc` is the
// classic (ball-first) adapter; `sdesc` is the shooter-mode behaviour.
const WEB_BRIDGES = [
  { key: 'calibrated', name: 'CALIBRATED BARRAGE', icon: 'target', color: '#ffcc80', paths: ['arsenal', 'impact'],
    desc: 'EVERY 4TH PADDLE RETURN PRIMES THE BALL — NEXT HIT +60%',
    sdesc: 'A SPENT CHARGED SHOT PRIMES YOUR NEXT 3 VOLLEYS — +60% DAMAGE',
    visual: 'TWIN CALIBRATION RAILS BRIDGE THE MUZZLE HARDWARE',
    proc: 'PRIMED SHOTS RUN WHITE-HOT · "CALIBRATED!" FLASH' },
  { key: 'singularity', name: 'SINGULARITY LENS', icon: 'implode', color: '#b388ff', paths: ['impact', 'prism'],
    desc: 'EVERY 5TH BRICK BROKEN IMPLODES — TYPED SPLASH DAMAGE AROUND IT',
    sdesc: 'CHARGED DETONATIONS LEAVE A TYPED IMPLOSION THAT KEEPS BURNING',
    visual: 'A DARK PRISM ORB SEATS INSIDE THE HEAVY BORE',
    proc: 'AN IMPLODING ELEMENT-COLORED VORTEX RING AT THE BLAST' },
  { key: 'aurora', name: 'AURORA DRIVE', icon: 'psychic', color: '#69f0ae', paths: ['prism', 'surge'],
    desc: 'SUPER-EFFECTIVE HITS CHARGE +1.5% MEGA · MEGA OPENS WITH A TYPED NOVA',
    visual: 'AN AURORA RIBBON ARCS BETWEEN LENS AND POWER RING',
    proc: 'GOLD MOTES STREAM TO THE CORE ON EVERY SUPER-EFFECTIVE HIT' },
  { key: 'reactive', name: 'REACTIVE OVERDRIVE', icon: 'electric', color: '#dce775', paths: ['surge', 'aegis'],
    desc: 'A SHIELD ABSORB CHARGES +15% MEGA · ENTERING MEGA REGROWS 1 SHIELD',
    visual: 'GREEN-GOLD FEED LINES LINK THE SHIELD ARC TO THE CORE',
    proc: 'A GOLD SURGE RUNS THE FEED LINES WHEN EITHER SIDE TRIGGERS' },
  { key: 'rescue', name: 'WARDING ORBIT', icon: 'heart', color: '#ff8a80', paths: ['aegis', 'bond'],
    desc: 'MAX POTIONS ALSO RESTORE +1 SHIELD · EVERY 6 RELIC RETURNS GROW +1 SHIELD',
    visual: 'A PINK-GREEN LIFELINE COILS AROUND THE RELIC RACK',
    proc: 'A SHIELD PIP LIGHTS WITH A HEARTBEAT RING ON EACH WARD' },
  { key: 'salvage', name: 'ESCORT DRONES', icon: 'drones', color: '#ea80fc', paths: ['bond', 'arsenal'],
    desc: 'EVERY 3 RELIC LAUNCHES: DRONES INTERCEPT THE NEXT ENEMY SHOT (STORES 2)',
    sdesc: 'EVERY 3 RELIC LAUNCHES: DRONES FIRE A SEEKING COUNTER-VOLLEY',
    visual: 'TWO SMALL ESCORT DRONES DOCK OFF THE RELIC RACK',
    proc: 'DRONE BOLTS TRAIL CYAN-PINK · INTERCEPTS FLASH A HEX' },
];
// MERGES (owner, 2026-12-22: worlds two and three were "more of the same";
// the reference is Ball x Pit — level two things, merge them, and the merge
// opens a slot for something new). Two families at RANK 2 combine into one
// weapon that keeps both. AETHERFALL's flight game only (`mergesOn`). Every
// family can be merged ONCE, and a merged pair counts as ONE family against
// the four-path cap, so a merge always makes room. Behaviour + drawing live
// in js/merges.js; these are the shared copy, recipe and identity.
const WEB_MERGES = [
  { key: 'scatter', name: 'SCATTER CANNON', icon: 'scatter', color: '#ffb35c', paths: ['arsenal', 'impact'], role: 'UP CLOSE',
    desc: 'EVERY SHOT IS A WIDE BLAST · HITS HARDEST UP CLOSE',
    visual: 'A FLARED BRONZE CANNON REPLACES THE MUZZLE',
    proc: 'A CONE OF HOT PELLETS · FLY CLOSER FOR BIGGER HITS' },
  { key: 'chainbolt', name: 'CHAIN BOLT', icon: 'chain', color: '#7de8ff', paths: ['arsenal', 'prism'], role: 'CROWDS',
    desc: 'HITS JUMP TO 2 NEARBY ENEMIES · A LONE TARGET TAKES THE SPARK TWICE',
    visual: 'TWO LIVE COILS ARC ACROSS THE WINGS',
    proc: 'LIGHTNING LEAPS FROM EVERY ENEMY YOU HIT' },
  { key: 'bladering', name: 'BLADE RING', icon: 'bladering', color: '#ff7fbf', paths: ['bond', 'aegis'], role: 'GUARD',
    desc: '3 GLAIVES CIRCLE YOU AND CUT DOWN SHOTS · EVERY 8 CUTS THE RING STRIKES',
    visual: 'THREE GLAIVES ORBIT THE HULL',
    proc: 'BLADES SNAP AT INCOMING SHOTS, THEN FLY AT THE ENEMY' },
];
// FUSION POWERS — the progression spine's late-game identity layer
// (FUSION_APEX_PLAN.md). All 15 two-path combinations exist EXACTLY ONCE:
// the six ADJACENT pairs ride their Form II bridge (the original superskills,
// keys unchanged so shipped saves grandfather cleanly); the nine CROSS-WEB
// pairs need no bridge but the same deep investment. Recipe (fusionEligible):
// Final Form + >=3 ranks in BOTH paths + a capstone in EITHER + the bridge
// (adjacent pairs only) + a free Fusion slot. MAX TWO Fusions per run — the
// structural safeguard that keeps late runs specialized instead of complete.
const WEB_FUSIONS = [
  // ---- the six adjacent (bridge-backed) fusions ----
  { key: 'meteor', name: 'METEOR MATRIX', icon: 'meteor', color: '#40c4ff', paths: ['arsenal', 'impact'], bridge: 'calibrated',
    role: 'CROWD BURST',
    desc: 'LINED-UP HITS FILL THE MATRIX — MEGA EVOLUTION UNLEASHES A 6-STRIKE METEOR RAIN',
    sdesc: 'BASIC HITS FILL THE MATRIX — A FULL CHARGE UNLEASHES A 6-STRIKE METEOR RAIN',
    ready: 'THE SIDE-RACK MOTES BRIGHTEN AS THE MATRIX FILLS',
    visual: 'DEPLOYED SIDE RACKS FLANK THE MUZZLES, MOTES ORBITING',
    proc: 'ELEMENT-COLORED METEORS STREAK DOWN ONTO TARGETS',
    limit: 'THE RAIN NEEDS A FULL MATRIX — NEVER EVERY CHARGE' },
  { key: 'horizon', name: 'EVENT HORIZON', icon: 'vortex', color: '#ff7043', paths: ['impact', 'prism'], bridge: 'singularity',
    role: 'GROUPING & CONTROL',
    desc: 'YOUR IMPLOSIONS BECOME GRAVITY WELLS THAT ERASE ENEMY FIRE — EACH TARGET BURNS ONCE',
    ready: 'THE ACCRETION RIM STAYS LIT WHILE A WELL CAN FORM',
    visual: 'THE SINGULARITY ORB GROWS A BRIGHT ACCRETION RIM',
    proc: 'A DARK WELL LINGERS AT THE BLAST, ERASING ENEMY SHOTS',
    limit: 'WELL DAMAGE HITS EACH TARGET ONCE · BOSSES RESIST 4-FOLD' },
  { key: 'ascension', name: 'ELEMENTAL ASCENSION', icon: 'star', color: '#18ffff', paths: ['prism', 'surge'], bridge: 'aurora',
    role: 'TYPE MASTERY',
    desc: 'DURING MEGA YOUR ELEMENT RETUNES EVERY 1.5s TO COUNTER THE WAVE',
    ready: 'THE RAINBOW HALO TURNS WHILE MEGA IS BANKED',
    visual: 'A RAINBOW LENS HALO CROWNS THE OMNI LENS',
    proc: 'THE LIVE TYPE GLYPH SWAPS WITH A PRISM FLASH EACH RETUNE',
    limit: 'NEVER EXTENDS TOTAL MEGA DURATION' },
  { key: 'immortal', name: 'IMMORTAL REACTOR', icon: 'mega', color: '#ffea00', paths: ['surge', 'aegis'], bridge: 'reactive',
    role: 'EMERGENCY SURVIVAL',
    desc: 'ONCE PER WAVE: A LETHAL HIT DRAINS YOUR WHOLE MEGA METER (25%+ BANKED) INSTEAD OF A LIFE',
    ready: 'THE ARMORED SHELL RINGS SOLID WHILE THE REACTOR IS ARMED',
    visual: 'A GOLD-GREEN ARMORED REACTOR SHELL RINGS THE CORE',
    proc: 'THE SHELL CRACKS, FLARES, AND A COUNTERBURST CLEARS ENEMY FIRE',
    limit: 'SHIELD REGROWTH STALLS 6s AFTER IT FIRES' },
  { key: 'guardian', name: 'GUARDIAN ANGEL', icon: 'fairy', color: '#b9f6ca', paths: ['aegis', 'bond'], bridge: 'rescue',
    role: 'RECOVERY',
    desc: 'POTIONS, RELIC INTERCEPTS + SHIELD SAVES CHARGE THE PULSE (8) — AT FULL: CLEAR ENEMY FIRE, HEAL +1 HP',
    ready: 'EIGHT SIGIL PIPS FILL BEHIND YOU',
    visual: 'A COMPANION SIGIL WITH PINK-GREEN PULSE WINGS RIDES BEHIND YOU',
    proc: 'THE SIGIL FLARES AND A WING-SHAPED PULSE SWEEPS THE SCREEN',
    limit: 'AT MOST ONE PULSE PER WAVE' },
  { key: 'acewing', name: 'ACE INTERCEPTOR WING', icon: 'flying', color: '#ff80ab', paths: ['bond', 'arsenal'], bridge: 'salvage',
    role: 'COMPANION OFFENSE',
    desc: 'TWO PERMANENT WINGMATES INTERCEPT ENEMY FIRE ON PATROL',
    sdesc: 'TWO PERMANENT WINGMATES FIRE SEEKING BOLTS + INTERCEPT ENEMY FIRE',
    ready: 'THE FORMATION LIGHTS HOLD STATION WHENEVER THE WING IS LIVE',
    visual: 'TWO FORMATION LIGHTS HOLD STATION OFF YOUR WINGS',
    proc: 'WINGMATE BOLTS TRAIL YOUR ELEMENT COLOR AT LOWER BRIGHTNESS',
    limit: 'WINGMATES STAY WELL BELOW YOUR OWN SUSTAINED FIRE' },
  // ---- the nine cross-web fusions (no bridge — pure deep investment) ----
  { key: 'prismstorm', name: 'PRISMSTORM ARRAY', icon: 'laser', color: '#64ffda', paths: ['arsenal', 'prism'],
    role: 'TUNED VOLUME FIRE',
    desc: 'EVERY 12TH HIT PRIMES A FIVE-LANE PRISM VOLLEY, EACH LANE TUNED AGAINST THE WAVE',
    ready: 'THE LENS FACETS FILL AS HITS LINE UP (0-12)',
    visual: 'A FACETED LENS UNFOLDS ACROSS THE MUZZLES',
    proc: 'FIVE COLORED LIGHT RAILS FAN OUT OF THE LENS',
    limit: 'BOSS DAMAGE CAPPED NEAR 1.25 NORMAL VOLLEYS' },
  { key: 'hypernova', name: 'HYPERNOVA CYCLE', icon: 'swift', color: '#ffff8d', paths: ['arsenal', 'surge'],
    role: 'MEGA SUSTAIN',
    desc: 'DURING MEGA, AN UNBROKEN STREAM SPINS THROUGH 3 CADENCE STAGES · INTERCEPTIONS RELEASE ECHO BOLTS',
    ready: 'HEAT RINGS AROUND THE BARRELS SHOW THE ACTIVE STAGE',
    visual: 'CYAN BARRELS SPIN INSIDE A GOLD MEGA CROWN',
    proc: 'ECHO BOLTS SNAP OUT OF EVERY INTERCEPTION',
    limit: 'PEAK +30% SUSTAIN · STAGE THREE RUNS DANGEROUSLY HOT' },
  { key: 'battery', name: 'BULWARK BATTERY', icon: 'hexwall', color: '#a5d6a7', paths: ['arsenal', 'aegis'],
    role: 'FORTIFIED FIRE',
    desc: 'INTERCEPTIONS BUILD A 3-SEGMENT HEX WALL AHEAD OF YOU · A FULL WALL TURNS YOUR NEXT RELEASE INTO A COUNTERBEAM',
    ready: 'WALL SEGMENTS FLOAT AHEAD OF THE PILOT (0-3)',
    visual: 'A TRANSLUCENT HEX WALL RIDES FORWARD OF THE PILOT',
    proc: 'THE WALL FOLDS INTO A HORIZONTAL RAIL AND FIRES',
    limit: '12s REBUILD FLOOR AFTER THE BEAM' },
  { key: 'cataclysm', name: 'CATACLYSM CORE', icon: 'fire', color: '#ffab40', paths: ['impact', 'surge'],
    role: 'SCREEN CLEAR',
    desc: 'MEGA EVOLUTION MAY DETONATE A SCREEN-CLEARING NOVA (20s COOLDOWN)',
    sdesc: 'A FULL CHARGE MAY CONSUME 50% BANKED MEGA — A SCREEN-CLEARING NOVA',
    ready: 'THE COLLAPSED RING GLOWS WHEN THE COST IS BANKED',
    visual: 'A COLLAPSED REACTOR RING ORBITS THE CHARGE CHAMBER',
    proc: 'THE SCREEN DIMS, THEN A GOLD-ORANGE RING SWEEPS IT',
    limit: '20s COOLDOWN · BOSSES TAKE ONLY A SLIVER' },
  { key: 'lance', name: 'AEGIS LANCE', icon: 'lance', color: '#d4e157', paths: ['impact', 'aegis'],
    role: 'ARMOR BREAKER',
    desc: 'MEGA + A SHIELD: YOUR ATTACKS BECOME THE LANCE FOR THE WINDOW — PIERCING, ARMOR-BREAKING',
    sdesc: 'WHILE SHIELDED, A FULL CHARGE CONSUMES ONE SHIELD — AN UNSTOPPABLE ARMOR-BREAKING LANCE',
    ready: 'SHIELD PLATES ROTATE FORWARD WHILE A CHARGE IS BANKED',
    visual: 'SHIELD PLATES FORM AN ARMORED BARREL AROUND THE BORE',
    proc: 'THE LANCE PIERCES EVERYTHING ON ITS LINE',
    limit: 'COSTS A REAL SHIELD CHARGE EVERY TIME' },
  { key: 'shepherd', name: 'COMET SHEPHERD', icon: 'comet', color: '#ffab91', paths: ['impact', 'bond'],
    role: 'ECONOMY BURST',
    desc: 'RELIC RETURNS BANK COMET SEEDS (MAX 3) — YOUR NEXT RELEASE SENDS THEM AT SEPARATE TARGETS',
    ready: 'SEED STARS ORBIT THE REAR RIG (0-3)',
    visual: 'HELD-ITEM GLYPHS BECOME SMALL ORBITING SEED STARS',
    proc: 'CURVED COMET TRAILS PEEL AWAY TOWARD TARGETS',
    limit: 'SEEDS HIT ELITES AND BOSSES SOFTLY' },
  { key: 'mirror', name: 'MIRROR SPECTRUM', icon: 'mirror', color: '#80cbc4', paths: ['prism', 'aegis'],
    role: 'REFLECTED DEFENSE',
    desc: 'DEFLECTED SHOTS AND SHIELD SAVES STORE FACETS (MAX 3) — YOUR NEXT RELEASE FIRES THEM BACK, TYPED',
    ready: 'COLORED PRISM PLATES RING THE SHIELD (0-3)',
    visual: 'THE SHIELD DIVIDES INTO COLORED PRISM PLATES',
    proc: 'A REFLECTED FAN FIRES IN THE CAPTURED TYPES',
    limit: 'THREE FACETS · REFLECTIONS NEVER RE-CHARGE IT' },
  { key: 'chorus', name: 'BESTIARY CHORUS', icon: 'sound', color: '#f48fb1', paths: ['prism', 'bond'],
    role: 'COMPANION STRIKE',
    desc: 'YOUR RELIC RECORDS 3 DIFFERENT TYPES IT STRIKES — A FAVORABLE-TYPE COMPANION STRIKE ANSWERS',
    ready: 'THREE CONSTELLATION OUTLINES FILL BEHIND THE CREST',
    visual: 'FAINT MON CONSTELLATIONS ORBIT THE RELIC CREST',
    proc: 'THE OUTLINES CONVERGE INTO ONE ATTACK GLYPH',
    limit: 'ONCE PER WAVE' },
  { key: 'formation', name: 'VICTORY FORMATION', icon: 'squadron', color: '#ffd180', paths: ['surge', 'bond'],
    role: 'SQUADRON CALL',
    desc: 'RELIC LAUNCHES FILL SYNC (8) — MEGA AT FULL SYNC CALLS A PARTNER SQUADRON FOR 8s',
    ready: 'THE SYNC METER RIDES YOUR POWER RING',
    visual: 'TWO LIGHT SILHOUETTES HOLD A V OFF YOUR WINGS',
    proc: 'THE SQUADRON LAUNCHES SYNCHRONIZED SEEKING ATTACKS',
    limit: 'EIGHT SECONDS · THE SQUAD HUNTS ADDS FIRST' },
];
// APEX POWERS — the rare three-path transformations. Recipe (apexEligible):
// stage 24+, TWO compatible installed Fusions (both inside the apex's three
// paths), nine total ranks across those paths, and the single Apex slot.
// Apexes change how the rig FLOWS, never just its numbers.
const WEB_APEXES = [
  { key: 'warmachine', name: 'WAR MACHINE', icon: 'gatling', color: '#ff6e40', paths: ['arsenal', 'impact', 'surge'], mapSlot: 0.5,
    role: 'FLUID WEAPON FORMS',
    desc: 'THE RIG FOLDS BETWEEN GATLING AND RAIL: BASIC HITS BUILD RAIL PRESSURE · SPENDING IT RUNS COOLER AND NEVER RESETS YOUR CADENCE',
    ready: 'THE PRESSURE GAUGE CLIMBS ALONG THE BARREL',
    visual: 'THE WHOLE WEAPON RIG FOLDS BETWEEN TWO SILHOUETTES',
    proc: 'A FOLD FLASH AND A DEEPER RAIL REPORT ON THE SPEND',
    limit: 'BOTH FORMS SHARE ONE HEAT BAR' },
  { key: 'celestial', name: 'CELESTIAL GUARDIAN', icon: 'star', color: '#b388ff', paths: ['prism', 'aegis', 'bond'], mapSlot: 4.5,
    role: 'CONSTELLATION WARD',
    desc: 'TYPE, SHIELD AND RELIC EVENTS FILL THREE HALO SECTORS — AT FULL: A TYPED WAVE CLEARS FIRE, CRACKS ARMOR, RESTORES 1 SHIELD OR 1 HP',
    ready: 'THREE HALO SECTORS FILL BEHIND THE PILOT',
    visual: 'A SIX-POINT HALO WITH THREE COLORED SECTORS',
    proc: 'THE HALO EXPANDS AS TRANSLUCENT WINGS',
    limit: 'RESTORES A SHIELD OR HP — NEVER BOTH' },
];
// Mastery satellites: the SAME forever-stacking items (G.stacks keys are
// storage-stable) docked onto their home wedge as revisitable web nodes.
// Offered once the wedge's path caps — never crowding out an authored node.
const WEB_SATELLITES = [
  { stackKey: 'orb', path: 'impact' },   // LIFE ORB — damage mastery
  { stackKey: 'ice', path: 'arsenal' },  // NEVER-MELT ICE — cooling mastery
  { stackKey: 'bell', path: 'bond' },    // SOOTHE BELL — score mastery
];
// affinity trios dock on the same three-satellite frame (same slots, same
// caps); the pick simply swaps WHICH mastery items fill empty offers
const AFFINITY_SATELLITES = {
  light: [
    { stackKey: 'dawn', path: 'bond' },
    { stackKey: 'halo', path: 'aegis' },
    { stackKey: 'grace', path: 'surge' },
  ],
  dark: [
    { stackKey: 'fang', path: 'impact' },
    { stackKey: 'tithe', path: 'surge' },
    { stackKey: 'hex', path: 'arsenal' },
  ],
};
function activeSatellites() {
  if (SKIN.affinities && AFFINITY_SATELLITES[SETTINGS.affinity]) return AFFINITY_SATELLITES[SETTINGS.affinity];
  return WEB_SATELLITES;
}
const WEB_MERGE_KEYS = WEB_MERGES.map(m => m.key);
const WEB_BRIDGE_KEYS = WEB_BRIDGES.map(b => b.key);
const WEB_FUSION_KEYS = WEB_FUSIONS.map(f => f.key);
const WEB_APEX_KEYS = WEB_APEXES.map(x => x.key);
function webMerge(key) { return WEB_MERGES.find(m => m.key === key) || null; }
function webBridge(key) { return WEB_BRIDGES.find(b => b.key === key) || null; }
function webFusion(key) { return WEB_FUSIONS.find(f => f.key === key) || null; }
function webApex(key) { return WEB_APEXES.find(x => x.key === key) || null; }
function satelliteForPath(pk) { return WEB_SATELLITES.find(s => s.path === pk) || null; }
// AFT-008 §9.9: forever-stacks keep their stored integers but their
// EFFECTIVE value diminishes — full value for five, half for the next
// five, nothing beyond ten. Combat math reads through this everywhere.
function effStacks(n) {
  n = Math.max(0, n | 0);
  return Math.min(5, n) + Math.max(0, Math.min(10, n) - 5) * 0.5;
}
function stackItem(stackKey) { return STACK_ITEMS.find(s => s.key === stackKey) || null; }
// the pilot's evolution Form (1-3) — the web's ring gate. NO PARTNER's drone
// and every starter line advance G.starterLvl on the journey's act boundaries
function webForm() { return Math.max(1, Math.min(3, G.starterLvl || 1)); }
function webNodeDesc(node) { return (G.mode !== 'classic' && node.sdesc) ? node.sdesc : node.desc; }
function bridgeEligible(b) {
  return !upgN(b.key) && webForm() >= 2 && pathLvl(b.paths[0]) >= 1 && pathLvl(b.paths[1]) >= 1;
}
// ---- MERGES: where they exist, and what a pair needs
const MERGE_RANK = 2;
function mergesOn() { return aetherRules() && G.mode === 'junkie'; }
function activeMerges() { return mergesOn() ? WEB_MERGES : []; }
function mergesOwnedCount() { return WEB_MERGE_KEYS.reduce((a, k) => a + (upgN(k) ? 1 : 0), 0); }
function mergeOfPath(pk) { return WEB_MERGES.find(m => upgN(m.key) && m.paths.includes(pk)) || null; }
// still possible this run: neither family has gone into another merge
function mergeOpen(m) { return mergesOn() && !upgN(m.key) && !m.paths.some(mergeOfPath); }
function mergeEligible(m) { return mergeOpen(m) && m.paths.every(pk => pathLvl(pk) >= MERGE_RANK); }
// a merged pair is ONE family against the four-path cap
function familySlotsUsed() { return PATH_KEYS.filter(k => pathLvl(k) > 0).length - (mergesOn() ? mergesOwnedCount() : 0); }
// the great fusions arrive at Form II where merges exist (realm 4; realm 5
// for the storm line), at the Final Form everywhere else
function fusionForm() { return mergesOn() ? 2 : 3; }
function fusionFormWord() { return fusionForm() === 2 ? 'FORM II' : 'FINAL FORM'; }
function fusionsOwnedCount() { return WEB_FUSION_KEYS.reduce((a, k) => a + (upgN(k) ? 1 : 0), 0); }
function apexOwnedCount() { return WEB_APEX_KEYS.reduce((a, k) => a + (upgN(k) ? 1 : 0), 0); }
// a Fusion node stays a compact silhouette on the map until the player has
// two ranks in both of its paths (then it expands and reveals its recipe)
function fusionVisible(f) {
  return upgN(f.key) || (pathLvl(f.paths[0]) >= 2 && pathLvl(f.paths[1]) >= 2);
}
function fusionEligible(f) {
  return !upgN(f.key) && webForm() >= fusionForm() && fusionsOwnedCount() < 2 &&
    pathLvl(f.paths[0]) >= 3 && pathLvl(f.paths[1]) >= 3 &&
    f.paths.some(pk => pathLvl(pk) >= 4) &&
    (!f.bridge || upgN(f.bridge));
}
function apexCompatFusions(x) {
  return WEB_FUSIONS.filter(f => f.paths.every(pk => x.paths.includes(pk)));
}
function apexRankSum(x) { return x.paths.reduce((a, pk) => a + pathLvl(pk), 0); }
function apexEligible(x) {
  return !upgN(x.key) && apexOwnedCount() < 1 && G.level >= 24 &&
    apexCompatFusions(x).filter(f => upgN(f.key)).length >= 2 &&
    apexRankSum(x) >= 9;
}
// exact lock reasons for the detail panel — the player should never need a
// guide to see why a node is unavailable
function webLockReason(node, kind) {
  const reasons = [];
  if (kind === 'bridge') {
    if (webForm() < 2) reasons.push('REQUIRES FORM II (PARTNER EVOLUTION · REGION 4)');
    for (const pk of node.paths) if (pathLvl(pk) < 1) reasons.push('REQUIRES ANY ' + PATHS[pk].name + ' NODE');
  } else if (kind === 'fusion') {
    if (webForm() < fusionForm()) reasons.push(fusionForm() === 2 ? 'REQUIRES FORM II (REGION 4)' : 'REQUIRES FINAL FORM (REGION 7)');
    for (const pk of node.paths) if (pathLvl(pk) < 3) reasons.push('REQUIRES 3 RANKS IN ' + PATHS[pk].name + ' (' + pathLvl(pk) + '/3)');
    if (!node.paths.some(pk => pathLvl(pk) >= 4)) reasons.push('REQUIRES A CAPSTONE IN EITHER PATH');
    if (node.bridge && !upgN(node.bridge)) reasons.push('REQUIRES BRIDGE: ' + webBridge(node.bridge).name);
    if (!upgN(node.key) && fusionsOwnedCount() >= 2) reasons.push('FUSION SLOTS FULL (2/2)');
  } else if (kind === 'merge') {
    for (const pk of node.paths) {
      const m = mergeOfPath(pk);
      if (m && m.key !== node.key) reasons.push(skinPathName(pk) + ' IS ALREADY IN ' + m.name);
      else if (pathLvl(pk) < MERGE_RANK) reasons.push('REQUIRES ' + skinPathName(pk) + ' RANK ' + MERGE_RANK + ' (' + pathLvl(pk) + '/' + MERGE_RANK + ')');
    }
  } else if (kind === 'apex') {
    if (G.level < 24) reasons.push('REQUIRES STAGE 24+ (NOW AT ' + G.level + ')');
    const compat = apexCompatFusions(node), owned = compat.filter(f => upgN(f.key)).length;
    if (owned < 2) reasons.push('REQUIRES 2 OF: ' + compat.map(f => f.name).join(' / ') + ' (' + owned + '/2)');
    if (apexRankSum(node) < 9) reasons.push('REQUIRES 9 RANKS ACROSS ITS PATHS (' + apexRankSum(node) + '/9)');
    if (!upgN(node.key) && apexOwnedCount() >= 1) reasons.push('THE APEX SLOT IS TAKEN (1/1)');
  } else if (kind === 'sat') {
    if (pathLvl(node.path) < 4) reasons.push('UNLOCKS WHEN ' + PATHS[node.path].name + ' IS MASTERED (4/4)');
  }
  return reasons;
}
// THE ROUTE (2026-12-12, owner: "use the unused space on the chooser to
// orient the user with a useful subset of the upgrade tree, so they know
// which one to get to help guide a future decision"). For ONE draft offer:
// what it leads to — the next rank on its path and the nearest
// transformation(s) it moves toward, each with the SHORT list of what is
// still missing, judged by the REAL gate logic AS IF the offer were already
// installed. The hypothetical is applied to G.path / G.upg inside a
// try/finally and undone before returning: the route reads state, it never
// installs, never touches gameRand, and never changes what a hand deals.
function webRouteNeeds(node, kind) {
  const n = [], nm = pk => skinPathName(pk);
  if (kind === 'bridge') {
    if (webForm() < 2) n.push('FORM II');
    for (const pk of node.paths) if (pathLvl(pk) < 1) n.push('ANY ' + nm(pk));
  } else if (kind === 'fusion') {
    if (webForm() < fusionForm()) n.push(fusionFormWord());
    for (const pk of node.paths) if (pathLvl(pk) < 3) n.push(nm(pk) + ' ' + pathLvl(pk) + '/3');
    if (!node.paths.some(pk => pathLvl(pk) >= 4)) n.push('A CAPSTONE');
    if (node.bridge && !upgN(node.bridge)) n.push('BRIDGE: ' + webBridge(node.bridge).name);
    if (fusionsOwnedCount() >= 2) n.push('FUSION SLOTS FULL');
  } else if (kind === 'merge') {
    for (const pk of node.paths) if (pathLvl(pk) < MERGE_RANK) n.push(nm(pk) + ' ' + pathLvl(pk) + '/' + MERGE_RANK);
  } else if (kind === 'apex') {
    if (G.level < 24) n.push('STAGE 24+');
    const own = apexCompatFusions(node).filter(f => upgN(f.key)).length;
    if (own < 2) n.push('FUSIONS ' + own + '/2');
    if (apexRankSum(node) < 9) n.push('RANKS ' + apexRankSum(node) + '/9');
    if (apexOwnedCount() >= 1) n.push('APEX SLOT TAKEN');
  }
  return n;
}
function webRouteStep(node, kind) {
  const needs = webRouteNeeds(node, kind);
  const hidden = kind === 'fusion' && !fusionDiscovered(node); // the journal's ??? rule
  return {
    kind, key: node.key, needs, state: needs.length ? 'locked' : 'ready',
    label: kind === 'merge' ? 'MERGE' : kind === 'bridge' ? 'BRIDGE' : kind === 'fusion' ? '★ FUSION' : '★★ APEX',
    name: hidden ? '???' : node.name, icon: hidden ? 'mystery' : node.icon, color: hidden ? '#78909c' : node.color,
  };
}
function fusionDiscovered(f) { return !!upgN(f.key) || f.paths.every(pk => pathLvl(pk) >= 2); }
function webRouteFor(c) {
  if (!c || c.reforge || c.secret) return null;
  if (c.stack) return { steps: [], note: 'MASTERY · STACKS FOREVER · FULL VALUE TO ×5, HALF TO ×10' };
  if (!G.path) G.path = {};
  const undo = [];
  const setPath = (k, v) => { const o = G.path[k]; undo.push(() => { if (o === undefined) delete G.path[k]; else G.path[k] = o; }); G.path[k] = v; };
  const setUpg = k => { const o = G.upg[k]; undo.push(() => { if (o === undefined) delete G.upg[k]; else G.upg[k] = o; }); G.upg[k] = 1; };
  const rank = { merge: -1, bridge: 0, fusion: 1, apex: 2 };
  const best = (cands, n) => cands
    .map(x => webRouteStep(x.node, x.kind))
    .sort((a, b) => a.needs.length - b.needs.length || rank[a.kind] - rank[b.kind])
    .slice(0, n);
  try {
    const steps = [];
    let note = null;
    if (c.pathKey && c.tierIdx != null && !c.web && !c.stack) {
      const k = c.pathKey, t = c.tierIdx;
      setPath(k, t + 1);
      if (t + 1 <= 3) {
        steps.push({ kind: 'tier', label: t + 1 === 3 ? 'CAPSTONE' : 'RANK ' + (t + 2), state: 'next', needs: [],
          name: junkieTierName(k, t + 1), icon: PATHS[k].tiers[t + 1].icon, color: PATHS[k].color });
      } else {
        const sat = activeSatellites().find(s => s.path === k), it = sat && stackItem(sat.stackKey);
        if (it) steps.push({ kind: 'sat', label: 'MASTERY', state: 'ready', needs: [], name: it.name, icon: it.icon, color: it.color });
      }
      // a FULL slot closes its whole tier of the web — say so once instead
      // of listing transformations that can never be taken (MAX 2 / MAX 1)
      const fusOpen = fusionsOwnedCount() < 2, apxOpen = apexOwnedCount() < 1;
      // the nearest thing worth steering toward leads: a merge still open
      const mg = best(WEB_MERGES.filter(m => mergeOpen(m) && m.paths.includes(k)).map(node => ({ node, kind: 'merge' })), 1);
      steps.push(...mg);
      const cands = [
        ...WEB_BRIDGES.filter(b => !upgN(b.key) && b.paths.includes(k)).map(node => ({ node, kind: 'bridge' })),
        ...(fusOpen ? WEB_FUSIONS.filter(f => !upgN(f.key) && f.paths.includes(k)).map(node => ({ node, kind: 'fusion' })) : []),
        // an apex is on the route only while its two compatible fusions can
        // still be held (owned ones + the free fusion slots ≥ 2)
        ...(apxOpen && fusionsOwnedCount() ? WEB_APEXES.filter(x => !upgN(x.key) && x.paths.includes(k)
          && apexCompatFusions(x).filter(f => upgN(f.key)).length + (2 - fusionsOwnedCount()) >= 2).map(node => ({ node, kind: 'apex' })) : []),
      ];
      steps.push(...best(cands, 2 - mg.length));
      if (!fusOpen) note = 'FUSION SLOTS 2/2' + (apxOpen ? '' : ' · APEX 1/1');
    } else if (c.web) {
      const key = c.web.key;
      setUpg(key);
      // a transformation's route continues on the PATHS that feed what it
      // leads to: the next rank on each one still short of the recipe
      const rankStep = pk => pathLvl(pk) >= 4 ? null : { kind: 'tier', label: pathLvl(pk) === 3 ? 'CAPSTONE' : 'RANK ' + (pathLvl(pk) + 1),
        state: 'next', needs: [], name: junkieTierName(pk, pathLvl(pk)), icon: PATHS[pk].tiers[pathLvl(pk)].icon, color: PATHS[pk].color, pk };
      if (c.webKind === 'merge') {
        // both families keep growing after a merge — and a slot has opened
        for (const pk of c.web.paths) { const r = rankStep(pk); if (r) steps.push(r); }
        note = 'A NEW SLOT OPENS';
      } else if (c.webKind === 'bridge') {
        const f = WEB_FUSIONS.find(ff => ff.bridge === key);
        if (f && !upgN(f.key)) {
          steps.push(webRouteStep(f, 'fusion'));
          const cap = f.paths.some(pk => pathLvl(pk) >= 4);
          for (const pk of f.paths.slice().sort((a, b) => pathLvl(a) - pathLvl(b))) {
            if (pathLvl(pk) < 3 || (!cap && pathLvl(pk) < 4)) { const r = rankStep(pk); if (r) steps.push(r); }
          }
        }
      } else if (c.webKind === 'fusion') {
        const apx = best(WEB_APEXES.filter(x => !upgN(x.key) && apexCompatFusions(x).some(f => f.key === key))
          .map(node => ({ node, kind: 'apex' })), 2);
        steps.push(...apx);
        const x0 = apx.length && WEB_APEXES.find(x => x.key === apx[0].key);
        if (x0 && apexRankSum(x0) < 9) {
          for (const pk of x0.paths.slice().sort((a, b) => pathLvl(a) - pathLvl(b))) { const r = rankStep(pk); if (r) { steps.push(r); break; } }
        }
        note = 'FUSION SLOT ' + fusionsOwnedCount() + '/2';
      } else {
        note = 'THE ONE APEX — NOTHING SITS ABOVE IT';
      }
    }
    if (!steps.length && !note) note = 'THE END OF THIS LINE';
    return { steps, note };
  } finally {
    for (let i = undo.length - 1; i >= 0; i--) undo[i]();
  }
}
function ownedWebNodeCount() {
  return [...WEB_MERGE_KEYS, ...WEB_BRIDGE_KEYS, ...WEB_FUSION_KEYS, ...WEB_APEX_KEYS]
    .reduce((a, k) => a + (upgN(k) ? 1 : 0), 0);
}
// total burnable build (knockouts consume this; game over only when it's 0)
function totalBuildLevels() { return totalPathLevels() + ownedWebNodeCount(); }
// ---- knockout regression, graph-aware and SIMULATED: a candidate removal is
// a leaf only if the remaining build still satisfies every owned node's
// recipe (bridges keep a node each side; fusions keep 3/3 ranks + an either-
// side capstone + their bridge; apexes keep two compatible fusions + nine
// ranks). Apexes are always leaves. A grandfathered save that STARTS illegal
// burns freely — never soft-lock the knockout loop.
function webBuildLegal() {
  for (const m of WEB_MERGES) if (upgN(m.key) && m.paths.some(pk => pathLvl(pk) < MERGE_RANK)) return false;
  for (const b of WEB_BRIDGES) if (upgN(b.key) && b.paths.some(pk => pathLvl(pk) < 1)) return false;
  for (const f of WEB_FUSIONS) {
    if (!upgN(f.key)) continue;
    if (f.paths.some(pk => pathLvl(pk) < 3)) return false;
    if (!f.paths.some(pk => pathLvl(pk) >= 4)) return false;
    if (f.bridge && !upgN(f.bridge)) return false;
  }
  for (const x of WEB_APEXES) {
    if (!upgN(x.key)) continue;
    if (apexCompatFusions(x).filter(f => upgN(f.key)).length < 2) return false;
    if (apexRankSum(x) < 9) return false;
  }
  return true;
}
function webRegressibleLeaves() {
  const leaves = [];
  const baseline = webBuildLegal();
  const tryLeaf = (mutate, undo, leaf) => {
    mutate();
    if (webBuildLegal() || !baseline) leaves.push(leaf);
    undo();
  };
  for (const k of WEB_APEX_KEYS) if (upgN(k)) leaves.push({ kind: 'apex', key: k });
  for (const f of WEB_FUSIONS) {
    if (upgN(f.key)) tryLeaf(() => { delete G.upg[f.key]; }, () => { G.upg[f.key] = 1; }, { kind: 'fusion', key: f.key });
  }
  for (const b of WEB_BRIDGES) {
    if (upgN(b.key)) tryLeaf(() => { delete G.upg[b.key]; }, () => { G.upg[b.key] = 1; }, { kind: 'bridge', key: b.key });
  }
  for (const pk of PATH_KEYS) {
    const lvl = pathLvl(pk);
    if (lvl) tryLeaf(() => { G.path[pk] = lvl - 1; }, () => { G.path[pk] = lvl; }, { kind: 'tier', pathKey: pk });
  }
  return leaves;
}
function regressWebLeaf(leaf) {
  if (leaf.kind === 'tier') {
    const t = regressPath(leaf.pathKey);
    return t ? t.name : null;
  }
  delete G.upg[leaf.key];
  const def = leaf.kind === 'apex' ? webApex(leaf.key)
    : leaf.kind === 'fusion' ? webFusion(leaf.key) : webBridge(leaf.key);
  return def ? def.name : null;
}

function upgN(k) { return G.upg[k] || 0; }
function pathLvl(p) { return (G.path && G.path[p]) || 0; }
function totalPathLevels() { return PATH_KEYS.reduce((a, k) => a + pathLvl(k), 0); }
function advancePath(p) {
  const lvl = pathLvl(p);
  if (lvl >= 4) return null;
  const tier = PATHS[p].tiers[lvl];
  G.path[p] = lvl + 1;
  G.upg[tier.key] = 1;
  // AFT-007: the extra-life perk lives on the AEGIS capstone now (the old
  // `revive` key is the CROWNED RELIC weapon tier and grants no life)
  if (tier.key === 'aegisX') { G.livesMax++; G.lives++; statsLifeGain('aegisX'); } // +1 MAX once, restored once (§9.7)
  return tier;
}
function regressPath(p) {
  const lvl = pathLvl(p);
  if (lvl <= 0) return null;
  const tier = PATHS[p].tiers[lvl - 1];
  G.path[p] = lvl - 1;
  delete G.upg[tier.key];
  if (tier.key === 'aegisX') G.lives = Math.max(1, G.lives - 1); // inverse of advancePath
  return tier;
}

function isBossOnlyPokemon(id) { return SKIN.bossOnlyIds.has(id); }
// habitat clusters: types that share terrain in the show — the fallback
// theme when a wave doesn't draw a curated pack
const TYPE_CLUSTERS = [
  ['water', 'ice'], ['grass', 'bug', 'poison'], ['rock', 'ground', 'steel'],
  ['psychic', 'ghost', 'fairy'], ['fire', 'dragon'], ['electric', 'steel'],
  ['dark', 'ghost', 'poison'], ['flying', 'normal', 'bug'],
  ['fighting', 'rock', 'ground'],
];
// pick a wave THEME — squads in one wave draw from the same ecology
function pickWaveTheme(genIdx) {
  const packs = SKIN.habitatPacks[genIdx] || [];
  if (packs.length && gameRand() < 0.6) {
    const p = packs[Math.floor(gameRand() * packs.length)];
    return { name: p.n, ids: new Set(p.ids), types: null };
  }
  const cl = SKIN.typeClusters[Math.floor(gameRand() * SKIN.typeClusters.length)];
  return { name: cl.map(t => t.toUpperCase()).join('/') + ' HABITAT', ids: null, types: new Set(cl) };
}
// one tier's pool filtered to the theme; falls back to the full tier so a
// narrow pack can never produce an empty (crashing) pool
function themedPool(gen, tier, theme) {
  const full = gen.tiers[tier];
  const ordinary = full.filter(([id]) => !isBossOnlyPokemon(id));
  const pool = ordinary.length ? ordinary
    : Object.values(gen.tiers).flat().filter(([id]) => !isBossOnlyPokemon(id));
  if (!theme) return pool;
  const f = theme.ids ? pool.filter(([id]) => theme.ids.has(id))
    : pool.filter(([, t]) => theme.types.has(t));
  return f.length ? f : pool;
}

// ---- 3-stage journey: every region is ARRIVAL → CHALLENGE → LEGENDARY ----
const STAGES = 3;
const STAGE_NAMES = ['ARRIVAL', 'CHALLENGE', 'LEGENDARY'];
function regionIdx(lvl) { return Math.floor((lvl - 1) / STAGES) % SKIN.gens.length; }
function stageIdx(lvl) { return (lvl - 1) % STAGES; } // 0 arrival · 1 challenge · 2 boss
function genFor(level) { return SKIN.gens[regionIdx(level)]; }
function actIdx(lvl) { return Math.min(2, Math.floor(regionIdx(lvl) / 3)); }

// ============================================================
// AFT-020 FINALE SCHEMAS — locked in Phase 0; the finale director (Phase 1)
// builds on these. ENGINE-ONLY: format keys, beat names, attack states,
// counter verbs, and budget shapes. Skin-owned casts, titles, and copy live
// in SKIN.finaleProfiles / SKIN.stageTitles (aetherfall authors first; the
// Format keys are engine identifiers — storage/trial-stable, NEVER rename.
// ============================================================
const FINALE_FORMATS = {
  ladder:    { beats: ['opening', 'core', 'coda'] },        // R1 only: group → sovereign → mastery coda
  relay:     { beats: ['relay', 'descent', 'coda'] },       // continuous pursuit, carrier passes
  siege:     { beats: ['stations', 'weather', 'coda'] },    // sovereign present from the start
  hourglass: { beats: ['awaken', 'regent', 'stolenHour'] }, // protect → linked dual timeline
  circuit:   { beats: ['duel', 'grid', 'victoryFlame'] },   // branching duel → redirectable grid
  hunt:      { beats: ['shedding', 'shadow', 'rescue'] },   // hunt → main boss → rescue climax
  rite:      { beats: ['rites', 'eclipse', 'reclaim'] },    // non-HP tests → saboteured sovereign
  raid:      { beats: ['assembly', 'crown', 'window'] },    // simultaneous fight, one shared meter
  chase:     { beats: ['route', 'pursuit', 'fusion'] },     // route choice → chase → linked climax
};
// Every major authored action passes through these states, in order. 'teach'
// is harmless, 'tell' is the unmistakable cue, 'commit' locks the actor,
// 'resolve' evaluates once, 'recover' opens the punish/relief window.
const ATTACK_STATES = ['teach', 'tell', 'commit', 'resolve', 'recover'];
// How a committed action is answered. The counter-answer budget (no more
// than three finales lean on chargeBreak as the PRIMARY answer) is a suite
// assertion once profiles land, not a per-fight switch.
const COUNTER_VERBS = ['sustain', 'chargeBreak', 'move', 'bait', 'protect', 'order', 'aspect', 'intercept'];
// Ledger vocabulary for counter outcomes (statsAttack in the director).
const COUNTER_RESULTS = ['taught', 'committed', 'countered', 'failed', 'skipped'];
// Budget shape carried by each finale beat (BE = the realm's Sovereign HP
// unit already stamped per-wave as L.beUnit): { work: BE fraction, threat:
// multiplier vs starThreatCap while the beat runs, recovery: authored calm
// seconds on completion }. Mastery payload is non-persistent inside the
// finale: 'clear' → 'countered' (fifth offer) → 'mastered' (pin + reroll).
function finaleProfile(rIdx2) {
  return (SKIN.finaleProfiles && SKIN.finaleProfiles[rIdx2]) || null;
}
// Optional realm-authored display titles (SKIN.stageTitles[region][stage]);
// the structural ARRIVAL / CHALLENGE / finale subtitle stays for orientation.
function stageTitle(lvl) {
  const t = SKIN.stageTitles && SKIN.stageTitles[regionIdx(lvl)];
  return (t && t[stageIdx(lvl)]) || null;
}
// A realm may NAME a shared condition in its own words — the mechanics stay
// the engine's MODIFIERS; only the player-facing label and clause reskin.
function conditionInfo(mod, rIdx2) {
  if (!mod) return null;
  const t = SKIN.conditionNames && SKIN.conditionNames[rIdx2] && SKIN.conditionNames[rIdx2][mod.key];
  return t ? { ...mod, name: t.name || mod.name, desc: t.desc || mod.desc } : mod;
}

// ---- CHEAT CODES (pause screen): grant any power-up combination. Using
// one marks the run G.cheated — best score won't be recorded that run.
const CHEAT_ITEMS = [
  { k: 'fire',  label: 'FIREBALL' },  { k: 'laser', label: 'LASER' },
  { k: 'wide',  label: 'WIDE' },      { k: 'slow',  label: 'SLOW-MO' },
  { k: 'multi', label: 'MULTIBALL' }, { k: 'star',  label: 'STAR' },
  { k: 'draco', label: 'DRACO' },     { k: 'magnet', label: 'MAGNET' },
  { k: '_shield', label: 'SHIELD +1', icon: 'shield' },
  { k: '_mega',   label: 'FULL MEGA', icon: 'mega' },
  { k: '_life',   label: '+1 LIFE',   icon: 'heart' },
  { k: '_element', label: 'ELEMENT',  icon: 'fairy' },
];

// ============================================================
//  ENEMY PROJECTILE LANGUAGE
// ============================================================
// Size, collision and interception are deliberately independent. A TITAN
// shot may fill a large part of the sky without owning an equally enormous
// invisible hitbox, and a charged player bolt can still cancel it in one hit.
// `threat` is consumed by Starfighter's attack director; a swarm and a single
// siege shot can therefore create very different spectacle at similar danger.
const SHOT_CLASSES = Object.freeze({
  // Small stays small in danger/collision terms, but eight visible pixels plus
  // a long tracer keeps a Caterpie stinger readable against every biome.
  micro:    { visualR: 8,  hitR: 3.5, threat: 0.25, interceptHP: 1, tail: 22 },
  standard: { visualR: 11, hitR: 7.5, threat: 1.0,  interceptHP: 1, tail: 24 },
  heavy:    { visualR: 24, hitR: 14,  threat: 2.5,  interceptHP: 2, tail: 34, heavy: true },
  massive:  { visualR: 46, hitR: 22,  threat: 4.5,  interceptHP: 3, tail: 48, heavy: true },
});

// Ordinary enemies inherit a readable silhouette from their type. Boss-only
// species override it below so their attacks can be recognised before the
// nameplate is read. These keys are renderer-native procedural sprites — no
// network assets and no per-frame gradient allocation.
const TYPE_PROJECTILE_KIND = Object.freeze({
  normal: 'pellet', fire: 'ember', water: 'droplet', electric: 'needle', grass: 'leaf',
  ice: 'crystal', fighting: 'fist', poison: 'toxic', ground: 'boulder', flying: 'feather',
  psychic: 'prism', bug: 'stinger', rock: 'boulder', ghost: 'wisp', dragon: 'comet',
  dark: 'crescent', steel: 'lance', fairy: 'star',
});

function projectileKindFor(id, type) {
  return SKIN.bossProjectileKind[id] || TYPE_PROJECTILE_KIND[type] || 'pellet';
}
// SPACE JUNKIE gauntlets are authored as 27 distinct arrival beats: one
// sentinel formation, one legendary entrance, and one mythical entrance per
// region. The keys are read by update.js for motion and render.js for the
// matching arena effect; they deliberately do not affect Breaker/Blaster.
const SENTINEL_ENTRANCE_STYLES = [
  'prism', 'stampede', 'monolith', 'orbit', 'swords', 'cocoon', 'totem', 'stormfront', 'shrine',
];
function gauntletEntranceName(style) { return SKIN.gauntletEntranceNames[style] || 'BOSS ARRIVAL'; }

function regionRoster(g) {
  const ids = new Set();
  Object.values(g.tiers).flat().forEach(([id]) => ids.add(id));
  ids.add(g.boss.id);
  return [...ids].sort((a, b) => a - b);
}
function dexTotal() { return SKIN.gens.reduce((n, g) => n + regionRoster(g).length, 0); }

const spriteCache = {};
function getSprite(id, shiny) {
  // procedural skins bake their own drawables (same synchronous contract:
  // .complete / .naturalWidth are set on the returned canvas) and must
  if (SKIN.spriteMaker) return SKIN.spriteMaker(id, shiny);
  const key = (shiny ? 's' : '') + id;
  if (!spriteCache[key]) {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // lets us render tinted silhouettes for the dex
    if (!shiny && id > 0) {
      img.src = `assets/sprites/${id}.png`;
      img.onerror = () => { img.onerror = null; img.src = `${SPRITE_REMOTE}${id}.png`; };
    } else {
      img.src = `${SPRITE_REMOTE}${shiny ? 'shiny/' : ''}${id}.png`;
    }
    spriteCache[key] = img;
  }
  return spriteCache[key];
}
// flat-tinted silhouette of a sprite — used for uncaught dex entries (dark navy)
const silCache = {};
function getSilhouette(id, color = '#141a33') {
  const key = id + '|' + color;
  if (silCache[key]) return silCache[key];
  const img = getSprite(id);
  if (!img.complete || !img.naturalWidth) return null;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const cc = c.getContext('2d');
    cc.drawImage(img, 0, 0, 96, 96);
    cc.globalCompositeOperation = 'source-in';
    cc.fillStyle = color;
    cc.fillRect(0, 0, 96, 96);
    silCache[key] = c;
    return c;
  } catch (e) { return null; } // tainted canvas fallback: caller draws a placeholder
}
function preloadGen(g) {
  Object.values(g.tiers).flat().forEach(([id]) => getSprite(id));
  getSprite(g.boss.id);
}

// AFT-011: one small, shared image loader makes the art stream observable.
// Production art is optional at runtime: every caller already has a live
// procedural/vector fallback, so a slow or missing file must be reported but
// may never block play. Bundles let the loading panel tell the truth about the
// assets requested for THIS screen/realm instead of showing a lifetime total.
const AETHER_ART_STREAM = (() => {
  const bundles = [];
  const entries = new Map();
  const bootT = performance.now();
  let active = null, firstPaintMs = null, firstFrameMs = null, peakPending = 0, totalFailed = 0;
  function begin(label, foreground = true) {
    const b = { label, foreground, requested: 0, settled: 0, failed: 0,
      started: performance.now(), finished: 0 };
    bundles.push(b);
    if (bundles.length > 12) bundles.shift();
    active = b;
    return b;
  }
  function withBundle(label, foreground, fn) {
    const prev = active, b = begin(label, foreground);
    try { fn(); } finally {
      active = prev;
      if (!b.requested) b.finished = performance.now();
    }
    return b;
  }
  function load(src, kind, ready) {
    const img = new Image();
    if (!src) return img;
    const b = active || begin('ON-DEMAND ART', false);
    b.requested++;
    entries.set(src, { status: 'loading', kind: kind || 'art', started: performance.now() });
    const pending = [...entries.values()].filter(e => e.status === 'loading').length;
    peakPending = Math.max(peakPending, pending);
    const settle = ok => {
      const e = entries.get(src);
      if (!e || e.status !== 'loading') return;
      e.status = ok ? 'ready' : 'failed'; e.settled = performance.now();
      b.settled++;
      if (!ok) { b.failed++; totalFailed++; }
      if (b.settled >= b.requested) b.finished = performance.now();
    };
    img.onload = () => { settle(true); if (ready) ready(img); };
    img.onerror = () => { settle(false); };
    img.src = src;
    return img;
  }
  function summary() {
    const pendingBundles = bundles.filter(b => b.requested > b.settled);
    const b = pendingBundles.filter(x => x.foreground).slice(-1)[0]
      || pendingBundles.slice(-1)[0]
      || bundles.filter(x => x.failed && performance.now() - x.finished < 6000).slice(-1)[0]
      || null;
    return b ? { label: b.label, requested: b.requested, settled: b.settled,
      failed: b.failed, pending: Math.max(0, b.requested - b.settled),
      elapsedMs: performance.now() - b.started, foreground: b.foreground } : null;
  }
  function metrics() {
    const vals = [...entries.values()];
    return {
      firstPaintMs, firstFrameMs, requests: vals.length,
      ready: vals.filter(e => e.status === 'ready').length,
      pending: vals.filter(e => e.status === 'loading').length,
      failed: totalFailed, peakPending,
      artSettledMs: vals.length && vals.every(e => e.status !== 'loading')
        ? Math.max(...vals.map(e => e.settled || bootT)) - bootT : null,
    };
  }
  return {
    withBundle, load, summary, metrics,
    markFirstPaint() {
      if (firstPaintMs == null) {
        firstFrameMs = performance.now(); // navigation-relative cold-start proxy
        firstPaintMs = firstFrameMs - bootT; // module-ready → first canvas frame
      }
    },
  };
})();
function loadAetherImage(src, kind, ready) { return AETHER_ART_STREAM.load(src, kind, ready); }
function withAetherArtBundle(label, foreground, fn) {
  return AETHER_ART_STREAM.withBundle(label, foreground, fn);
}

// Includes every combat/reveal actor a realm can request. Used both for
// current-first preloading and for the decoded-canvas retention boundary.
function realmArtIds(rIdx2) {
  const g = SKIN.gens && SKIN.gens[rIdx2];
  const ids = new Set();
  if (!g) return ids;
  regionRoster(g).forEach(id => ids.add(id));
  if (g.gauntlet) {
    for (const [id] of g.gauntlet.subs || []) ids.add(id);
    if (g.gauntlet.myth) ids.add(g.gauntlet.myth[0]);
  }
  if (rIdx2 === 0 && SKIN.secret) ids.add(SKIN.secret.id);
  return ids;
}

const DEX = new Set((v => Array.isArray(v) ? v : [])(loadStore(storeKey('dex'), '[]')));
const DEXS = new Set((v => Array.isArray(v) ? v : [])(loadStore(storeKey('dexs'), '[]')));
function dexRewardActive(key) {
  const r = SKIN.dexRewards.find(x => x.key === key);
  return !!r && DEX.size >= r.at;
}
function dexRewardAt(n) { return SKIN.dexRewards.find(r => r.at === n) || null; }
function nextDexReward() { return SKIN.dexRewards.find(r => DEX.size < r.at) || null; }
function addToDex(id, shiny) {
  const isNew = !DEX.has(id) || (shiny && !DEXS.has(id));
  DEX.add(id);
  saveStore(storeKey('dex'), [...DEX]);
  if (shiny) { DEXS.add(id); saveStore(storeKey('dexs'), [...DEXS]); }
  return isNew;
}

// per-stage-type STAGE MASTERY defaults — evaluated at stage clear from the
// balance ledger; used when the active skin has no authored objective set
// for a stage (see stageObjectives / SKIN.stageObjectiveSets).
const DEFAULT_OBJECTIVE_SETS = [
  [ // arrival stages
    { key: 'untouched', name: 'UNTOUCHED', desc: 'CLEAR WITHOUT TAKING A HIT',
      check: L => Object.values(L.dmgInBy).reduce((a, b) => a + b, 0) === 0 },
    { key: 'swift', name: 'SWIFT CLEAR', desc: 'CLEAR IN UNDER 90 SECONDS', ace: true,
      check: L => L.t > 0 && L.t < 90 },
  ],
  [ // challenge stages
    { key: 'coolhands', name: 'COOL HANDS', desc: 'CLEAR WITHOUT OVERHEATING', check: L => L.overheats === 0 },
    { key: 'interceptor', name: 'INTERCEPTOR', desc: 'SHOOT DOWN 6 ENEMY SHOTS', ace: true,
      check: L => (L.intercepts || 0) >= 6 },
  ],
  [ // legendary stages
    { key: 'nokd', name: 'IRON WILL', desc: 'WIN THE GAUNTLET WITHOUT A KNOCKOUT', check: L => !L.knockout },
    { key: 'flawless', name: 'FLAWLESS DUEL', desc: 'TAKE NO HITS IN THE GAUNTLET', ace: true,
      check: L => Object.values(L.dmgInBy).reduce((a, b) => a + b, 0) === 0 },
  ],
];
function stageObjectives(lvl) {
  return SKIN.stageObjectiveSets[regionIdx(lvl) + ':' + stageIdx(lvl)] || DEFAULT_OBJECTIVE_SETS[stageIdx(lvl)];
}

function stageFlavor(lvl) { return SKIN.stageFlavor[regionIdx(lvl) + ':' + stageIdx(lvl)] || null; }
// (ENCOUNTER DIRECTOR region grammar appended below — see REGION_GRAMMAR)

// ============================================================
// ENCOUNTER DIRECTOR (Milestone 3) — every non-boss STARFIGHTER stage runs
// an authored BEAT SCRIPT, giving it pacing and identity beyond enemy counts.
// A beat fires ONCE when its trigger is met — `p` (alive/baseline progress
// threshold) or `afterPrev` (seconds after the previous beat fired) — and
// runs a typed action (runBeat, update.js). Each region has its own grammar,
// so regions read differently; the director owns a live THREAT MULTIPLIER so
// a recovery beat is a real breather and an escalation is a real spike,
// never blind stacking. Boss stages keep their gauntlet choreography.
const REGION_GRAMMAR = [
  // genuine breather. Gentle and legible, one idea at a time.
  { arrival: [{ p: 0.5, type: 'bonusFlock' }],
    challenge: [{ p: 0.55, type: 'raid' }, { afterPrev: 4.4, type: 'recovery' }] },
  // through a raid, a breather, then a relentless final push.
  { arrival: [{ p: 0.5, type: 'surge' }],
    challenge: [{ p: 0.55, type: 'raid' }, { afterPrev: 4.0, type: 'recovery' }, { p: 0.2, type: 'finalPush' }] },
  // late; the challenge keeps the proven raid→breather shape because the
  // MIGRATION objective owns its drama (never stack blind danger on it).
  { arrival: [{ p: 0.65, type: 'surge' }, { afterPrev: 6.5, type: 'surge' }],
    challenge: [{ p: 0.5, type: 'raid' }, { afterPrev: 4.2, type: 'recovery' }] },
  // traveler is the story). The challenge is mountain pressure: two raids
  // rolling down like avalanche fronts with one thin ledge between.
  { arrival: [],
    challenge: [{ p: 0.6, type: 'raid' }, { afterPrev: 4.6, type: 'recovery' }, { p: 0.3, type: 'raid' }] },
  // raid, and the last block is a hard commute all the way down.
  { arrival: [{ p: 0.55, type: 'surge' }],
    challenge: [{ p: 0.6, type: 'surge' }, { afterPrev: 3.6, type: 'raid' }, { p: 0.22, type: 'finalPush' }] },
  // skies; the challenge stays default-shaped because DEFEND THE RELAY
  // supplies its own split-attention pressure.
  { arrival: [{ p: 0.5, type: 'bonusFlock' }],
    challenge: [{ p: 0.5, type: 'raid' }, { afterPrev: 4.2, type: 'recovery' }] },
  // welcome), then the trial turns serious — a raid that surges before
  // it ends. Hospitality first, trials second.
  { arrival: [{ p: 0.55, type: 'recovery' }],
    challenge: [{ p: 0.6, type: 'raid' }, { afterPrev: 3.8, type: 'surge' }, { afterPrev: 5.0, type: 'recovery' }] },
  // brief rope-a-dope breather, raid again, and a championship finish.
  { arrival: [{ p: 0.5, type: 'surge' }],
    challenge: [{ p: 0.62, type: 'raid' }, { afterPrev: 3.4, type: 'recovery' }, { afterPrev: 5.5, type: 'raid' }, { p: 0.18, type: 'finalPush' }] },
  // arrival, then the challenge runs the full journey in miniature —
  // surge, one last breath, and everything at once.
  { arrival: [{ p: 0.62, type: 'raid' }],
    challenge: [{ p: 0.58, type: 'surge' }, { afterPrev: 4.0, type: 'recovery' }, { p: 0.24, type: 'finalPush' }] },
];
// Any region without an authored grammar gets a calm arrival and a single
// escalation → recovery challenge arc — never an empty stage, pending each
// region's Milestone 9 authoring pass.
const REGION_GRAMMAR_DEFAULT = {
  arrival: [],
  challenge: [{ p: 0.5, type: 'raid' }, { afterPrev: 4.2, type: 'recovery' }],
};
function encounterScript(lvl) {
  const g = REGION_GRAMMAR[regionIdx(lvl)] || REGION_GRAMMAR_DEFAULT;
  return (stageIdx(lvl) === 0 ? g.arrival : g.challenge) || [];
}
function encounterObjective(lvl) { return SKIN.encounterObjectives[regionIdx(lvl) + ':' + stageIdx(lvl)] || null; }

// ============================================================
// THE INTRODUCTION SCHEDULE (owner, 2026-12-12: "fewer things interrupting
// the game and coming on screen as explanations towards the beginning…
// a lot of people will just be playing it for the first time").
// ONE table says at which stage (absolute level) each thing may FIRST
// appear in the flight game. The opening stages are a plain, readable fight
// with fast upgrades; after that a stage adds at most ONE new mechanic (and
// at most one new pickup kind), reaching today's full variety at the start
// of realm 5 (every core system is in by realm 4). To retune the on-ramp, edit the numbers here — nothing else.
//
//   stage  mechanic introduced            pickup introduced
//   L1     fly + fire, the quick pick     shield, potion
//   L2     SHELL ARMOR + the charged shot (peel-off dives start, unannounced)
//   L3     the first Sovereign (three rounds)
//   L4     (the round call-out becomes a  support lasers
//          named strip; the quick pick)
//   L5     the warned RAID (+ its breather) score ×2, binding sigils
//   L6     the second Sovereign
//   L7     SPECTRAL VEIL                  fireball
//   L8     the first OBJECTIVE            slow-mo, aspect orbs
//   L10    ROCK TOMB cover                wide catch
//   L11    the realm CONDITION            draco missiles
//   L13    the SURGE beat; rolled arrival conditions
//   L14    the FINAL PUSH
//   L16    the bonus flock
//
// RULES. (1) The schedule belongs to the STAGE, not the player: a trial of
// level 2, a resumed checkpoint and the journey all meet the same level 2,
// so seeds stay comparable. BOSS RUSH only plays finales and nothing in a
// finale is gated. The TIME SPIRAL (28+) is past every entry. (2) It gates
// the FLIGHT game only — BREAKER, BLASTER and the daily are unchanged.
// (3) A gate never moves a gameRand() draw: gated code still consumes the
// draws it always did and then declines to act (see each call site).
// (4) The secret Rift is the one thing gated by the PLAYER instead: its
// shards and courier wait for a returning player (`G.riftOpen`, resetRun).
// (5) `introNewAt(lvl)` lists what a stage introduces — the Field Guide can
// read it to know which single lesson a stage owns.
const INTRO_SCHEDULE = {
  // mechanics
  coachCharge: 2,      // the first-flight coach's HOLD-TO-CHARGE step (L1 teaches fly + fire only)
  matchups: 2,         // ELEMENT badges, cues, readout + lesson (family skins; presentation only — see elementsShown)
  armor: 2,            // SHELL ARMOR (and its tutorial card)
  dives: 2,            // peel-off dives — motion only, never announced
  barriers: 10,        // ROCK TOMB cover (it used to stand from level 5)
  reinforceCard: 4,    // "REINFORCEMENTS!" as a named strip (before this: a small call-out)
  raid: 5,             // director beat: the warned raid
  recovery: 5,         // director beat: the breather that follows it
  veil: 7,             // SPECTRAL VEIL
  objective: 8,        // win-condition objectives (the first is SURVIVE THE MIGRATION)
  condition: 11,       // the Challenge stage's realm condition (CONVEYOR SHIFT, GRID SURGE…)
  arrivalCondition: 13, // the 25% rolled condition on a realm's arrival stage
  surge: 13,           // director beat: the flock bolts
  finalPush: 14,       // director beat: the last stand
  bonusFlock: 16,      // director beat: the reward flock
  // pickups (a locked kind simply does not drop; potions and shields always do)
  'drop:heal': 1, 'drop:shield': 1,
  'drop:laser': 4,
  'drop:star': 5, catch: 5,
  'drop:fire': 7,
  'drop:slow': 8, orbs: 8,
  'drop:wide': 10,
  'drop:draco': 11,
};
function introOpen(key, lvl) {
  if (typeof G !== 'undefined' && G.mode !== 'junkie') return true; // the flight game's on-ramp only
  if (SKIN.introMute && SKIN.introMute.has(key)) return false;
  const at = INTRO_SCHEDULE[key];
  return at == null || (lvl == null ? G.level : lvl) >= at;
}
// what a stage introduces (keys whose first stage is exactly `lvl`)
function introNewAt(lvl) {
  return Object.keys(INTRO_SCHEDULE).filter(k => INTRO_SCHEDULE[k] === lvl);
}

// ---- discipline lexicon (Round S2): a skin may voice the six path names
// per class discipline (SKIN.treeLexicon). Node keys/effects never change —
// this is presentation only; skins without a lexicon read PATHS[k].name.
// The 18 type KEYS are engine vocabulary (storage-stable, shared). What the
// player READS is skin voice: a skin may rename every type (SKIN.typeNames —
// aetherfall's aspect lexicon: EMBER/TIDE/GROVE/…) and the word "TYPE" itself
// (SKIN.strings.typeWord — "ASPECT" on aetherfall). No table → the raw
function typeLabel(t) {
  if (!t) return 'NEUTRAL';
  const fam = famInfo(typeFamily(t));
  if (fam) return fam.name; // a family skin speaks its few ELEMENTS, never 18 names
  return (SKIN.typeNames && SKIN.typeNames[t]) || t.toUpperCase();
}
// one identity line for a type: "FIRE TYPE" classically; on a family skin the
// element AND the one thing worth knowing about it — "EMBER · BEATS GROVE"
function typeLine(t) {
  const f = typeFamily(t);
  if (!f) return typeLabel(t) + ' ' + typeWord();
  return famInfo(f).name + ' · BEATS ' + famInfo(famBeats(f)).name;
}
function typeWord() { return (SKIN.strings && SKIN.strings.typeWord) || 'TYPE'; }

// ── THE COPY LEXICON ───────────────────────────────────────────────────────
// Same contract as typeLabel, one level up: a skin may rename a whole PHRASE
// of shared copy. `SKIN.lexicon` is an ORDERED [regex, replacement] list —
// order is load-bearing, because the long authored phrases must fire before
// the bare word (so "KILLS CHARGE MEGA" becomes "KILLS BUILD SURGE", not the
// ungrammatical "KILLS CHARGE SURGE").
//
// TWO TRAPS, both real, both why this is a phrase table and not a replace():
//   1. CHARGE is a DIFFERENT SYSTEM (the held weapon shot). Only the rules
//      that also match MEGA may touch the word — "A FULL CHARGE MAY CONSUME
//      50% BANKED MEGA" must keep its CHARGE and lose only its MEGA.
//   2. Substrings. Every rule is \b-anchored so the OMEGA SERAPH (an
//      aetherfall boss) and Meganium never get rewritten mid-word.
function lex(s) {
  const rules = SKIN.lexicon;
  if (!rules || typeof s !== 'string') return s;
  for (const [re, to] of rules) s = s.replace(re, to);
  return s;
}
// Shared copy lives in frozen-at-load engine tables, so the skin rewrites them
// ONCE at boot rather than every consumer remembering to call lex(). Only
// COPY keys are walked — never `key`/`k`/`icon`/`family`, which are engine
// identifiers that must survive verbatim (renaming one forks the runtime).
const LEX_COPY_KEYS = ['name', 'desc', 'sdesc', 'summary', 'role', 'visual', 'see',
  'ready', 'limit', 'label', 'tell'];
function applyLexicon(roots) {
  if (!SKIN.lexicon) return;
  const seen = new Set();
  const walk = (o) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    if (Array.isArray(o)) { for (const v of o) walk(v); return; }
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') {
        if (LEX_COPY_KEYS.includes(k)) { const n = lex(v); if (n !== v) o[k] = n; }
      } else if (Array.isArray(v) && v.every(x => typeof x === 'string')) {
        // string arrays are always copy (starter-kit tier lines)
        for (let i = 0; i < v.length; i++) v[i] = lex(v[i]);
      } else walk(v);
    }
  };
  for (const r of roots) walk(r);
}
// codex gallery: locate a recorded unit's home region, type and tier
function dexEntryInfo(id) {
  for (const g of SKIN.gens) {
    for (const tier of [1, 2, 3]) {
      const hit = (g.tiers[tier] || []).find(([tid]) => tid === id);
      if (hit) return { gen: g, t: hit[1], tier };
    }
  }
  return null;
}
function skinPathName(k) {
  const lex = SKIN.treeLexicon && SKIN.treeLexicon[k];
  if (!lex) return (PATHS[k] || {}).name || k.toUpperCase();
  const cls = SKIN.classes && SKIN.classes[(G && G.starter) || SETTINGS.starter];
  return lex[cls ? cls.d : 'magitech'] || PATHS[k].name;
}
