import * as THREE from 'three';

/** High-resolution 512×512 front & back printed torso decals for all classic & hero looks. */
export function createHeroShirtTexture(
  style: string,
  baseColor: string,
  side: 'front' | 'back' = 'front',
): THREE.CanvasTexture | null {
  const heroStyles = new Set([
    'trooper',
    'fireman',
    'spider',
    'bat',
    'police',
    'worker',
    'wolverine',
  ]);
  if (!heroStyles.has(style)) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle plastic depth shading
  const sheen = ctx.createLinearGradient(0, 0, 512, 512);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  if (style === 'trooper') {
    // Classic white armored chestplate, black undersuit waist & utility belt pouches
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 10;

    // Collar / neck undersuit
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(256, 16, 110, 48, 0, 0, Math.PI);
    ctx.fill();

    if (side === 'front') {
      // Sculpted chest plates
      ctx.fillStyle = '#ffffff';
      for (const sx of [46, 268]) {
        ctx.beginPath();
        ctx.roundRect(sx, 78, 198, 148, 22);
        ctx.fill();
        ctx.stroke();
      }
      // Subtle lower bevel shading
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(58, 188, 174, 24);
      ctx.fillRect(280, 188, 174, 24);

      // Abdominal control box with tiny grey/blue buttons
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(154, 250, 204, 108);
      ctx.strokeRect(154, 250, 204, 108);
      ctx.fillStyle = '#64748b';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(172 + i * 26, 272, 16, 30);
      }
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(292, 272, 18, 24);
      ctx.fillRect(318, 272, 18, 24);
    } else {
      // Back armor pack (classic "OII" panel)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(80, 66, 352, 286, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(118, 110, 118, 180);
      ctx.strokeRect(118, 110, 118, 180);
      ctx.fillRect(276, 110, 118, 180);
      ctx.strokeRect(276, 110, 118, 180);
      // Thermal canister silhouette
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(96, 304, 320, 60);
      ctx.strokeRect(96, 304, 320, 60);
    }

    // Utility belt
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 392, 512, 82);
    ctx.fillStyle = '#ffffff';
    for (const bx of [24, 128, 226, 328, 424]) {
      ctx.fillRect(bx, 404, 62, 56);
      ctx.strokeRect(bx, 404, 62, 56);
    }
  } else if (style === 'fireman') {
    // Dark navy turnout coat with hi-vis lime-yellow & silver reflective safety stripes
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 512);

    // Reflective safety bands across chest & hem
    ctx.fillStyle = '#bef264';
    ctx.fillRect(0, 290, 512, 68);
    ctx.fillRect(0, 412, 512, 62);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 308, 512, 32);
    ctx.fillRect(0, 427, 512, 32);

    if (side === 'front') {
      // High collar + center heavy storm flap & clasps
      ctx.fillStyle = '#334155';
      ctx.fillRect(198, 0, 116, 480);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 8;
      ctx.strokeRect(198, 0, 116, 480);
      // Metal coat clasps
      ctx.fillStyle = '#94a3b8';
      for (const cy of [140, 232, 324, 418]) {
        ctx.fillRect(220, cy, 72, 22);
        ctx.strokeRect(220, cy, 72, 22);
      }
      // Pocket radio + gold shield badge
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(88, 128, 66, 98);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 5;
      ctx.strokeRect(88, 128, 66, 98);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(106, 148, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(394, 124);
      ctx.lineTo(432, 144);
      ctx.lineTo(422, 198);
      ctx.lineTo(394, 214);
      ctx.lineTo(366, 198);
      ctx.lineTo(356, 144);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Vertical reflective back stripe
      ctx.fillStyle = '#bef264';
      ctx.fillRect(218, 68, 76, 410);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(236, 68, 40, 410);
    }
  } else if (style === 'spider') {
    // Classic red & blue web-patterned superhero suit
    ctx.fillStyle = '#0055bf';
    ctx.fillRect(0, 0, 512, 512);

    // Red chest/back center panel tapering down to belt
    ctx.fillStyle = '#e3000b';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(512, 0);
    ctx.lineTo(440, 210);
    ctx.lineTo(372, 340);
    ctx.lineTo(396, 512);
    ctx.lineTo(116, 512);
    ctx.lineTo(140, 340);
    ctx.lineTo(72, 210);
    ctx.closePath();
    ctx.fill();

    // Crisp black webbing grid across red area
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    for (let x = 256 - 240; x <= 256 + 240; x += 56) {
      ctx.beginPath();
      ctx.moveTo(256, 195);
      ctx.lineTo(x, 0);
      ctx.moveTo(256, 195);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (const r of [66, 126, 188, 250, 312]) {
      ctx.beginPath();
      ctx.ellipse(256, 195, r * 0.9, r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Bold black border along red/blue seam
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(72, 210);
    ctx.lineTo(140, 340);
    ctx.lineTo(116, 512);
    ctx.moveTo(440, 210);
    ctx.lineTo(372, 340);
    ctx.lineTo(396, 512);
    ctx.stroke();

    // Stylized geometric spider emblem (front small black / back bold round emblem)
    ctx.fillStyle = side === 'front' ? '#0f172a' : '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(256, 195, side === 'front' ? 24 : 38, side === 'front' ? 36 : 48, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const yy = 166 + i * 20;
        ctx.beginPath();
        ctx.moveTo(256 + dir * 18, yy);
        ctx.quadraticCurveTo(256 + dir * 68, yy - 18 + i * 8, 256 + dir * 82, yy - 34 + i * 28);
        ctx.stroke();
      }
    }
  } else if (style === 'bat') {
    // Charcoal armored bat-hero torso with yellow oval bat emblem & gold utility belt
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle dark armor muscle seams
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(92, 92);
    ctx.quadraticCurveTo(256, 152, 420, 92);
    ctx.moveTo(132, 232);
    ctx.lineTo(380, 232);
    ctx.moveTo(256, 132);
    ctx.lineTo(256, 392);
    ctx.moveTo(156, 300);
    ctx.lineTo(356, 300);
    ctx.stroke();

    if (side === 'front') {
      // Classic yellow oval crest + black bat silhouette
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(256, 156, 120, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(256, 124);
      ctx.lineTo(270, 140);
      ctx.lineTo(298, 126);
      ctx.lineTo(350, 156);
      ctx.lineTo(306, 174);
      ctx.lineTo(276, 170);
      ctx.lineTo(256, 194);
      ctx.lineTo(236, 170);
      ctx.lineTo(206, 174);
      ctx.lineTo(162, 156);
      ctx.lineTo(214, 126);
      ctx.lineTo(242, 140);
      ctx.closePath();
      ctx.fill();
    }

    // Iconic golden utility belt with capsule pouches
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 396, 512, 74);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 7;
    for (const bx of [22, 114, 210, 306, 404]) {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(bx, 408, 72, 50);
      ctx.strokeRect(bx, 408, 72, 50);
    }
  } else if (style === 'police') {
    // Classic blue uniform shirt with dark navy tie, gold badge, pockets & duty belt
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, 512, 512);

    if (side === 'front') {
      // Dark collar + necktie
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(222, 0);
      ctx.lineTo(290, 0);
      ctx.lineTo(274, 250);
      ctx.lineTo(256, 290);
      ctx.lineTo(238, 250);
      ctx.closePath();
      ctx.fill();

      // White shirt collar wings
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(160, 0);
      ctx.lineTo(256, 70);
      ctx.lineTo(190, 108);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(352, 0);
      ctx.lineTo(256, 70);
      ctx.lineTo(322, 108);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold star badge on right chest
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const r = i % 2 === 0 ? 44 : 24;
        const a = (i * Math.PI) / 6;
        const px = 374 + Math.cos(a) * r;
        const py = 186 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Breast pocket left
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.fillRect(74, 178, 120, 108);
      ctx.strokeRect(74, 178, 120, 108);
    }

    // Black duty belt + silver buckle + handcuffs pouch
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 398, 512, 74);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(212, 408, 88, 54);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(232, 422, 48, 26);
  } else if (style === 'worker') {
    // High-vis safety orange vest over blue denim shirt + tool belt
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, 512, 512);

    // Orange hi-vis vest
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 8;
    ctx.fillRect(38, 0, 436, 408);
    ctx.strokeRect(38, 0, 436, 408);

    // Bright reflective lime/silver X-stripes
    ctx.fillStyle = '#bef264';
    ctx.fillRect(38, 292, 436, 52);
    ctx.fillRect(108, 0, 52, 344);
    ctx.fillRect(352, 0, 52, 344);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(38, 306, 436, 24);
    ctx.fillRect(122, 0, 24, 344);
    ctx.fillRect(366, 0, 24, 344);

    if (side === 'front') {
      // Blue V-neck shirt showing in middle
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(190, 0);
      ctx.lineTo(322, 0);
      ctx.lineTo(256, 170);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 8;
      ctx.stroke();

      // Vertical zipper
      ctx.beginPath();
      ctx.moveTo(256, 170);
      ctx.lineTo(256, 408);
      ctx.stroke();
    }

    // Brown leather tool belt
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 396, 512, 76);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(68, 408, 86, 62);
    ctx.fillRect(358, 408, 86, 62);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(216, 408, 80, 54);
  } else if (style === 'wolverine') {
    // Classic bright yellow & blue striped mutant suit with red belt X-buckle!
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 512, 512);

    // Blue shoulder/side wedges
    ctx.fillStyle = '#0055bf';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(136, 0);
    ctx.lineTo(82, 220);
    ctx.lineTo(0, 260);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(512, 0);
    ctx.lineTo(376, 0);
    ctx.lineTo(430, 220);
    ctx.lineTo(512, 260);
    ctx.closePath();
    ctx.fill();

    // Bold curved black tiger stripes sweeping in from both sides
    ctx.fillStyle = '#0f172a';
    for (const sy of [118, 212, 306]) {
      // Left stripe
      ctx.beginPath();
      ctx.moveTo(0, sy - 20);
      ctx.lineTo(180, sy + 4);
      ctx.lineTo(0, sy + 28);
      ctx.closePath();
      ctx.fill();
      // Right stripe
      ctx.beginPath();
      ctx.moveTo(512, sy - 20);
      ctx.lineTo(332, sy + 4);
      ctx.lineTo(512, sy + 28);
      ctx.closePath();
      ctx.fill();
    }

    // Iconic red belt with bold yellow X-buckle
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 392, 512, 78);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(0, 392, 512, 78);

    if (side === 'front') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(256, 431, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(222, 397);
      ctx.lineTo(290, 465);
      ctx.moveTo(290, 397);
      ctx.lineTo(222, 465);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Special front cylinder face decal textures for masked heroes (spider, bat, wolverine, trooper). */
export function createMaskedFaceDecalTexture(maskStyle: string): THREE.CanvasTexture | null {
  if (!['spider', 'bat', 'wolverine', 'trooper'].includes(maskStyle)) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 250;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;

  if (maskStyle === 'spider') {
    ctx.fillStyle = '#e3000b';
    ctx.fillRect(0, 0, 512, 250);
    // Crisp radial web lines
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, 125);
      ctx.lineTo(cx + Math.cos(ang) * 320, 125 + Math.sin(ang) * 200);
      ctx.stroke();
    }
    for (const r of [56, 112, 168, 224]) {
      ctx.beginPath();
      ctx.ellipse(cx, 125, r, r * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Iconic angled bold white lenses with thick black rims
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + dir * 82, 102);
      ctx.rotate(dir * -0.22);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(-dir * 52, 26);
      ctx.quadraticCurveTo(0, -48, dir * 56, -24);
      ctx.quadraticCurveTo(dir * 38, 46, -dir * 52, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (maskStyle === 'bat') {
    ctx.clearRect(0, 0, 512, 250);
    // Upper cowl black band + fierce white slit eyes
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 134);
    ctx.fillStyle = '#f8fafc';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 32, 92);
      ctx.lineTo(cx + dir * 102, 72);
      ctx.lineTo(cx + dir * 92, 108);
      ctx.closePath();
      ctx.fill();
    }
    // Determined mouth grin on lower jaw
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 48, 184);
    ctx.quadraticCurveTo(cx, 174, cx + 48, 184);
    ctx.stroke();
  } else if (maskStyle === 'wolverine') {
    ctx.clearRect(0, 0, 512, 250);
    // Bold curved black mask cheeks framing iconic white eyes
    ctx.fillStyle = '#0f172a';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 20, 128);
      ctx.lineTo(cx + dir * 170, 20);
      ctx.lineTo(cx + dir * 185, 136);
      ctx.lineTo(cx + dir * 48, 148);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(cx + dir * 36, 98);
      ctx.lineTo(cx + dir * 116, 62);
      ctx.lineTo(cx + dir * 102, 110);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
    }
    // Determined grin with white teeth
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(cx - 56, 170, 112, 34, 10);
    ctx.fill();
    ctx.stroke();
  } else if (maskStyle === 'trooper') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 250);
    // Top brow line
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 12, 512, 26);
    // Iconic rounded black angled eyes
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + dir * 68, 86);
      ctx.rotate(dir * 0.16);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 44, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Frown mouth grille with vertical teeth vents
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, 212, 82, 1.18 * Math.PI, 1.82 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(cx + i * 24 - 4, 126, 8, 22);
    }
    // Blue cheek vents
    ctx.fillStyle = '#38bdf8';
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(cx + dir * (132 + i * 16) - 4, 146, 8, 36);
      }
    }
    // Dark chin aerators
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(cx - 102, 206, 20, 0, Math.PI * 2);
    ctx.arc(cx + 102, 206, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
