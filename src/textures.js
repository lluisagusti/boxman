// ---------------------------------------------------------------------------
// Procedural canvas textures for BOXMAN: OPERATION STARFALL.
// No external image files: every surface, sign, decal and glow is painted here.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

const TAU = Math.PI * 2;
const rnd = (seed) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

export function canvasTexture(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  return t;
}

function blob(ctx, x, y, r, color, alpha = 0.3) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}

// --- tileable ground tops --------------------------------------------------
export function groundTopTexture(style, th) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const r = rnd((style.length * 733 + th.topBase.charCodeAt(1) * 77 + th.topBase.charCodeAt(3) * 31) | 0);
    ctx.fillStyle = th.topBase;
    ctx.fillRect(0, 0, w, h);

    if (style === 'sand') {
      for (let i = 0; i < 14; i++) blob(ctx, r() * w, r() * h, 30 + r() * 50, th.topAlt, 0.22);
      ctx.strokeStyle = th.topLine; ctx.lineWidth = 2; ctx.globalAlpha = 0.35;
      for (let i = 0; i < 9; i++) {
        const y = r() * h;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin((x + i * 31) * 0.05) * 5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = r() > 0.5 ? th.topLine : th.topAlt;
        ctx.globalAlpha = 0.35 + r() * 0.3;
        ctx.fillRect(r() * w, r() * h, 2, 2);
      }
    } else if (style === 'grass') {
      for (let i = 0; i < 16; i++) blob(ctx, r() * w, r() * h, 25 + r() * 45, th.topAlt, 0.28);
      for (let i = 0; i < 240; i++) {
        const x = r() * w, y = r() * h, l = 4 + r() * 8;
        ctx.strokeStyle = r() > 0.45 ? th.topLine : th.topAlt;
        ctx.globalAlpha = 0.45 + r() * 0.35; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 6, y - l); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 7; i++) {
        const x = r() * w, y = r() * h;
        ctx.fillStyle = th.flower || '#fff1a8';
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          ctx.arc(x + Math.cos(k * 1.256) * 4, y + Math.sin(k * 1.256) * 4, 2.8, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = '#f7a23b';
        ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill();
      }
    } else if (style === 'snow') {
      for (let i = 0; i < 14; i++) blob(ctx, r() * w, r() * h, 30 + r() * 60, th.topAlt, 0.35);
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 160; i++) ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
      ctx.globalAlpha = 0.2; ctx.strokeStyle = th.topLine; ctx.lineWidth = 1.5;
      for (let i = 0; i < 10; i++) {
        const x = r() * w, y = r() * h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20 + r() * 30, y + (r() - 0.5) * 24); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (style === 'ice') {
      for (let i = 0; i < 10; i++) blob(ctx, r() * w, r() * h, 40 + r() * 50, th.topAlt, 0.5);
      ctx.globalAlpha = 0.65; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      for (let i = 0; i < 11; i++) {
        let x = r() * w, y = r() * h;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (style === 'moss') {
      for (let i = 0; i < 16; i++) blob(ctx, r() * w, r() * h, 30 + r() * 45, th.topAlt, 0.4);
      ctx.globalAlpha = 0.35; ctx.strokeStyle = th.topLine; ctx.lineWidth = 2.5;
      for (let i = 0; i < 12; i++) {
        let x = r() * w, y = r() * h; ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (r() - 0.3) * 42; y += (r() - 0.5) * 42; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = r() > 0.5 ? th.glow : th.glow2 || th.glow;
        ctx.globalAlpha = 0.5 + r() * 0.4;
        ctx.beginPath(); ctx.arc(r() * w, r() * h, 1.2 + r() * 2.2, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (style === 'basalt') {
      for (let i = 0; i < 12; i++) blob(ctx, r() * w, r() * h, 35 + r() * 50, th.topAlt, 0.45);
      ctx.strokeStyle = th.glow; ctx.lineWidth = 3; ctx.globalAlpha = 0.75; ctx.shadowColor = th.glow; ctx.shadowBlur = 8;
      for (let i = 0; i < 7; i++) {
        let x = r() * w, y = r() * h; ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      ctx.fillStyle = th.topLine;
      for (let i = 0; i < 100; i++) { ctx.globalAlpha = 0.3 + r() * 0.4; ctx.fillRect(r() * w, r() * h, 2, 2); }
      ctx.globalAlpha = 1;
    } else if (style === 'temple') {
      // Stone tiles with glowing circuitry
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3;
      for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.strokeStyle = th.glow || '#41f5d5'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.8; ctx.shadowColor = th.glow || '#41f5d5'; ctx.shadowBlur = 10;
      for (let i = 0; i < 5; i++) {
        const x = 32 + (i % 2) * 96 + r() * 20, y = 32 + Math.floor(i / 2) * 80;
        ctx.strokeRect(x, y, 40, 40);
        ctx.beginPath(); ctx.moveTo(x + 40, y + 20); ctx.lineTo(x + 72, y + 20); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 20, y + 20, 7, 0, TAU); ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      for (let i = 0; i < 10; i++) blob(ctx, r() * w, r() * h, 30, th.topAlt || '#000', 0.18);
    } else if (style === 'metal') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let x = 0; x <= w; x += 128) ctx.fillRect(x, 0, 3, h);
      for (let y = 0; y <= h; y += 128) ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let x = 0; x < w; x += 128) for (let y = 32; y < h; y += 128) { ctx.beginPath(); ctx.arc(x + 16, y, 3, 0, TAU); ctx.fill(); }
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.5, 'rgba(0,0,0,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0.06)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    } else if (style === 'wood') {
      ctx.fillStyle = th.topBase; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 42) {
        ctx.fillStyle = y % 84 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
        ctx.fillRect(0, y, w, 3);
        ctx.strokeStyle = 'rgba(60,35,12,0.35)'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 5; k++) {
          const yy = y + 8 + k * 7, off = r() * 80;
          ctx.beginPath(); ctx.moveTo(off, yy); ctx.lineTo(off + 60 + r() * 90, yy + (r() - 0.5) * 3); ctx.stroke();
        }
      }
      for (let x = 20; x < w; x += 64) {
        ctx.fillStyle = 'rgba(30,20,10,0.55)';
        ctx.beginPath(); ctx.arc(x, 21, 2.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(x, 63, 2.5, 0, TAU); ctx.fill();
      }
    } else if (style === 'hazard') {
      ctx.fillStyle = th.topBase; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 4);
      for (let i = -w; i < w; i += 64) { ctx.fillStyle = th.topAlt; ctx.fillRect(i, -h, 32, h * 2); }
      ctx.restore();
    } else {
      // generic speckled stone / dirt
      for (let i = 0; i < 18; i++) blob(ctx, r() * w, r() * h, 25 + r() * 45, th.topAlt, 0.3);
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = r() > 0.5 ? th.topLine : th.topAlt; ctx.globalAlpha = 0.3 + r() * 0.4;
        ctx.fillRect(r() * w, r() * h, 2 + r() * 2, 2 + r() * 2);
      }
      ctx.globalAlpha = 1;
    }

    // Subtle vignette at tile edges to hide seams
    const v = ctx.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(0,0,0,0.06)'); v.addColorStop(0.1, 'rgba(0,0,0,0)');
    v.addColorStop(0.9, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  });
}

// --- side / cliff textures -------------------------------------------------
export function groundSideTexture(style, th) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const r = rnd((style.length * 911 + th.sideBase.charCodeAt(1) * 53 + th.sideBase.charCodeAt(3) * 17) | 0);
    ctx.fillStyle = th.sideBase; ctx.fillRect(0, 0, w, h);
    // horizontal strata
    for (let i = 0; i < 8; i++) {
      const y = r() * h;
      ctx.globalAlpha = 0.25 + r() * 0.25;
      ctx.fillStyle = i % 2 ? th.sideAlt : '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 22) ctx.lineTo(x, y + Math.sin(x * 0.07 + i) * 7 + (r() - 0.5) * 8);
      ctx.lineTo(w, y + 26); ctx.lineTo(0, y + 26); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // vertical cracks / geometric facets
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      let x = r() * w, y = r() * h * 0.5;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 26; y += 18 + r() * 26; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // top lip catches light
    const lip = ctx.createLinearGradient(0, 0, 0, 64);
    lip.addColorStop(0, 'rgba(255,255,255,0.3)'); lip.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lip; ctx.fillRect(0, 0, w, 64);
    if (style === 'basalt') {
      ctx.strokeStyle = th.glow; ctx.globalAlpha = 0.6; ctx.shadowColor = th.glow; ctx.shadowBlur = 7; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        let x = r() * w, y = r() * h; ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 50; y += 24 + r() * 30; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    if (style === 'moss') {
      // hanging roots
      ctx.strokeStyle = 'rgba(40,190,160,0.55)'; ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const x = r() * w, len = 30 + r() * 90;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 14, len * 0.5, x - 6, len); ctx.stroke();
      }
    }
  });
}

// --- crate / metal / hazard materials --------------------------------------
export function crateTexture(base = '#c98a4b', accent = '#ff5a2c', label = 'BOX') {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    // planks
    ctx.globalAlpha = 0.14; ctx.fillStyle = '#000';
    for (let x = 0; x < w; x += 42) ctx.fillRect(x, 0, 3, h);
    ctx.globalAlpha = 1;
    // frame
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, w, 18); ctx.fillRect(0, h - 18, w, 18);
    ctx.fillRect(0, 0, 18, h); ctx.fillRect(w - 18, 0, 18, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    // diagonal braces
    ctx.strokeStyle = 'rgba(30,18,8,0.55)'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(24, 24); ctx.lineTo(w - 24, h - 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w - 24, 24); ctx.lineTo(24, h - 24); ctx.stroke();
    // stencil panel
    ctx.save(); ctx.translate(w / 2, h / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-74, -40, 148, 80);
    ctx.fillStyle = accent; ctx.fillRect(-70, -36, 140, 72);
    ctx.fillStyle = '#fff7e4'; ctx.font = '700 38px Space Grotesk, Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -6);
    ctx.font = '700 13px "Press Start 2P", monospace';
    ctx.fillStyle = 'rgba(20,20,25,0.8)'; ctx.fillText('CRATEWORKS', 0, 23);
    ctx.restore();
    // corner bolts
    ctx.fillStyle = '#3a2a1a';
    for (const [x, y] of [[28, 28], [w - 28, 28], [28, h - 28], [w - 28, h - 28]]) {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
    }
  });
}

export function metalTexture(base = '#5b6472', accent = '#ffcf3e') {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.5, 'rgba(0,0,0,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x <= w; x += 128) ctx.fillRect(x - 2, 0, 4, h);
    for (let y = 0; y <= h; y += 128) ctx.fillRect(0, y - 2, w, 4);
    // rivets
    for (let x = 12; x < w; x += 128) for (let y = 12; y < h; y += 128) {
      for (const [dx, dy] of [[0, 0], [104, 0], [0, 104], [104, 104]]) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(x + dx, y + dy, 3, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(x + dx + 1, y + dy + 1.5, 2, 0, TAU); ctx.fill();
      }
    }
    // hazard strip
    ctx.save(); ctx.beginPath(); ctx.rect(0, h - 36, w, 36); ctx.clip();
    ctx.fillStyle = accent; ctx.fillRect(0, h - 36, w, 36);
    ctx.fillStyle = '#1b1d24';
    for (let i = -36; i < w; i += 44) {
      ctx.beginPath(); ctx.moveTo(i, h); ctx.lineTo(i + 22, h); ctx.lineTo(i + 44, h - 36); ctx.lineTo(i + 22, h - 36); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  });
}

export function woodTexture(base = '#9a6b3f') {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const r = rnd(9173);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, i * 42, w, 2);
    }
    for (let i = 0; i < 30; i++) {
      const y = r() * h, off = r() * w;
      ctx.strokeStyle = 'rgba(50,28,8,0.3)'; ctx.lineWidth = 1 + r() * 1.5;
      ctx.beginPath(); ctx.moveTo(off, y); ctx.bezierCurveTo(off + 40, y + 3, off + 80, y - 3, off + 120 + r() * 40, y); ctx.stroke();
    }
    for (let x = 24; x < w; x += 80) { ctx.fillStyle = 'rgba(25,15,5,0.6)'; ctx.beginPath(); ctx.arc(x, 18, 3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x, 228, 3, 0, TAU); ctx.fill(); }
  });
}

// --- sprites and labels ----------------------------------------------------
export function glowTexture(color = '#ffd24a') {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, color); g.addColorStop(0.6, color + '66'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

export function softCircleTexture(color = '#ffffff') {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#fff'); g.addColorStop(0.4, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

export function beamTexture(color = '#ffd24a') {
  return canvasTexture(32, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, color + 'ff'); g.addColorStop(0.25, color + '88'); g.addColorStop(1, color + '00');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const s = ctx.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(0.5, 'rgba(255,255,255,0.5)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = s; ctx.fillRect(0, 0, w, h);
  });
}

export function textTexture(text, opts = {}) {
  const { w = 512, h = 128, bg = 'rgba(12,16,26,0.88)', color = '#fff4dc', accent = '#ff5a2c', font = '700 52px Space Grotesk, Arial', sub = '', border = true } = opts;
  return canvasTexture(w, h, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
    if (border) {
      ctx.strokeStyle = accent; ctx.lineWidth = 8; ctx.strokeRect(8, 8, W - 16, H - 16);
      ctx.fillStyle = accent; ctx.fillRect(0, 0, 16, H); ctx.fillRect(W - 16, 0, 16, H);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.font = font;
    ctx.fillText(text, W / 2, sub ? H * 0.4 : H * 0.52);
    if (sub) { ctx.font = '700 20px "Press Start 2P", monospace'; ctx.fillStyle = accent; ctx.fillText(sub, W / 2, H * 0.74); }
  });
}

export const FACE_MASK_TEXTURE = canvasTexture(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#e9b48f'; ctx.fillRect(0, 0, w, h);
  // tired human face paint
  ctx.fillStyle = '#2a1c16';
  ctx.beginPath(); ctx.arc(42, 52, 6, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(86, 52, 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2a1c16'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(38, 38); ctx.lineTo(56, 42); ctx.moveTo(90, 38); ctx.lineTo(72, 42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(48, 86); ctx.quadraticCurveTo(64, 92, 80, 84); ctx.stroke();
  ctx.fillStyle = '#c5c5c5'; ctx.fillRect(30, 98, 68, 24);
  ctx.fillStyle = '#444'; for (let i = 0; i < 5; i++) ctx.fillRect(36 + i * 12, 98, 3, 24);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, w - 2, h - 2);
});

export const ROBOT_FACE_TEXTURE = canvasTexture(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#2b303c'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0e1118'; ctx.fillRect(12, 38, 104, 34);
  ctx.fillStyle = '#ff3b30'; ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 12;
  ctx.fillRect(26, 48, 32, 12); ctx.fillRect(70, 48, 32, 12);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffcf3e'; ctx.lineWidth = 4; ctx.strokeRect(12, 86, 104, 22);
  ctx.fillStyle = '#ffcf3e'; for (let i = 0; i < 7; i++) ctx.fillRect(22 + i * 13, 92, 7, 10);
  ctx.fillStyle = '#ff5a2c'; ctx.fillRect(8, 8, 20, 8); ctx.fillRect(100, 8, 20, 8);
});

export const CHECKER_TEXTURE = canvasTexture(128, 128, (ctx, w, h) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    ctx.fillStyle = (x + y) % 2 ? '#f4efdf' : '#23262f';
    ctx.fillRect(x * 16, y * 16, 16, 16);
  }
});

export const STAR_TEXTURE = null;

export { TAU };
