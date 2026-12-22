import * as THREE from 'three';

const texCache = new Map<string, THREE.CanvasTexture>();

function cached(key: string, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = 512): THREE.CanvasTexture {
  const existing = texCache.get(key);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

/** Woven fabric texture with subtle twill grain, vertical folds & optional gold border for capes. */
export function getCapeTexture(color: string, style: 'cape' | 'batcape'): THREE.CanvasTexture {
  return cached(`cape-${style}-${color}`, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);

    // Subtle fabric twill weave pattern
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h * 0.5, h);
      ctx.stroke();
    }

    // Soft draped cloth fold shading
    const folds = ctx.createLinearGradient(0, 0, w, 0);
    folds.addColorStop(0.0, 'rgba(0,0,0,0.22)');
    folds.addColorStop(0.18, 'rgba(255,255,255,0.08)');
    folds.addColorStop(0.36, 'rgba(0,0,0,0.16)');
    folds.addColorStop(0.5, 'rgba(255,255,255,0.1)');
    folds.addColorStop(0.64, 'rgba(0,0,0,0.16)');
    folds.addColorStop(0.82, 'rgba(255,255,255,0.08)');
    folds.addColorStop(1.0, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = folds;
    ctx.fillRect(0, 0, w, h);

    if (style === 'cape') {
      // Gold embroidered trim band near bottom hem + subtle crest
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, h - 54, w, 18);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, h - 36, w, 5);
      ctx.fillRect(0, h - 59, w, 5);
    } else {
      // Subtle bat-wing rib lines fanning downward
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.lineWidth = 8;
      for (const tx of [w * 0.25, w * 0.5, w * 0.75]) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 0);
        ctx.lineTo(tx, h);
        ctx.stroke();
      }
    }
  });
}

/** Chunky ribbed knit wool texture for the scarf. */
export function getScarfTexture(color: string): THREE.CanvasTexture {
  const tex = cached(`scarf-${color}`, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);

    // Contrasting warm cozy stripes
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let x = 32; x < w; x += 128) {
      ctx.fillRect(x, 0, 22, h);
    }
    ctx.fillStyle = '#facc15';
    for (let x = 58; x < w; x += 128) {
      ctx.fillRect(x, 0, 12, h);
    }

    // Knit V-stitch ribs
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    for (let y = 8; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 8, y + 8);
        ctx.lineTo(x + 16, y);
        ctx.stroke();
      }
    }
  }, 256, 256);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Stitched canvas backpack front texture with zipper, buckles & reflective strip. */
export function getBackpackTexture(color: string): THREE.CanvasTexture {
  return cached(`pack-${color}`, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);

    // Canvas weave
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 2);
    for (let x = 0; x < w; x += 8) ctx.fillRect(x, 0, 2, h);

    // Top flap seam & twin leather buckle straps
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 152, w, 16);

    for (const sx of [112, 344]) {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx, 0, 56, 240);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 6;
      ctx.strokeRect(sx, 0, 56, 240);
      // Silver buckle
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(sx - 6, 150, 68, 48);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(sx - 6, 150, 68, 48);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx + 10, 164, 36, 20);
    }

    // Lower zipped front pocket
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.roundRect(62, 266, 388, 198, 28);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Zipper track & reflective tab
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(88, 296, 336, 16);
    ctx.fillStyle = '#cbd5e1';
    for (let x = 96; x < 414; x += 16) ctx.fillRect(x, 299, 8, 10);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(240, 292, 32, 34);

    // Reflective safety patch
    ctx.fillStyle = '#bef264';
    ctx.fillRect(146, 372, 220, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(146, 384, 220, 20);
  });
}

/** Medieval heraldic heater-shield front texture with metallic trim, rivets & emblem. */
export function getShieldTexture(color: string): THREE.CanvasTexture {
  return cached(`shield-${color}`, (ctx, w, h) => {
    // Rich quartered heraldic background
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);

    // Metallic brushed diagonal sheen
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Royal gold cross & chevron bands
    ctx.fillStyle = '#facc15';
    ctx.fillRect(w / 2 - 34, 0, 68, h);
    ctx.fillRect(0, h * 0.38 - 32, w, 64);

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 8;
    ctx.strokeRect(w / 2 - 34, 0, 68, h);
    ctx.strokeRect(0, h * 0.38 - 32, w, 64);

    // Center royal crown / lion crest medallion
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.38, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stylized gold crown icon inside medallion
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 46, h * 0.38 + 28);
    ctx.lineTo(w / 2 - 54, h * 0.38 - 22);
    ctx.lineTo(w / 2 - 20, h * 0.38 + 2);
    ctx.lineTo(w / 2, h * 0.38 - 36);
    ctx.lineTo(w / 2 + 20, h * 0.38 + 2);
    ctx.lineTo(w / 2 + 54, h * 0.38 - 22);
    ctx.lineTo(w / 2 + 46, h * 0.38 + 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

/** Starry indigo constellation print for the wizard hat cone & brim. */
export function getWizardHatTexture(color: string): THREE.CanvasTexture {
  const tex = cached(`wizard-${color}`, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);

    // Subtle fabric gradient
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Sparkling golden stars & crescent moons
    const stars = [
      [78, 96, 26], [230, 140, 20], [390, 88, 28],
      [148, 270, 22], [326, 240, 24], [450, 310, 18],
      [86, 400, 24], [268, 390, 28], [412, 430, 20],
    ];
    ctx.fillStyle = '#fde047';
    for (const [cx, cy, r] of stars) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? r : r * 0.42;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Crescent moons
    for (const [mx, my, mr] of [[168, 128, 24], [344, 360, 22]]) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mx + mr * 0.42, my - mr * 0.12, mr * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Spider-Man top dome web print so the dome blends seamlessly into the webbed mask decal! */
export function getSpiderDomeTexture(color: string): THREE.CanvasTexture {
  return cached(`spider-dome-${color}`, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;

    // Vertical meridian web lines converging at the pole
    for (let x = 0; x <= w; x += w / 12) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Horizontal concentric web rings
    for (let y = 42; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
}

/** Crisp emblem badge decals for firefighter shield, pirate hat, and police cap. */
export function getHatBadgeTexture(kind: 'fire' | 'police' | 'pirate' | 'hardhat'): THREE.CanvasTexture {
  return cached(`badge-${kind}`, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;

    if (kind === 'fire') {
      // Classic red fire shield with gold border & Maltese cross
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx, 24);
      ctx.lineTo(w - 30, 62);
      ctx.lineTo(w - 42, h - 64);
      ctx.lineTo(cx, h - 22);
      ctx.lineTo(42, h - 64);
      ctx.lineTo(30, 62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold Maltese cross
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'police') {
      // Gold 7-point police star shield
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const r = i % 2 === 0 ? 100 : 58;
        const a = (i * Math.PI) / 7 - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'pirate') {
      // Crisp toy Jolly-Roger skull & crossed bones
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(46, 56);
      ctx.lineTo(w - 46, h - 46);
      ctx.moveTo(w - 46, 56);
      ctx.lineTo(46, h - 46);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy - 14, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(cx - 28, cy + 20, 56, 36);

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - 20, cy - 14, 14, 0, Math.PI * 2);
      ctx.arc(cx + 20, cy - 14, 14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Hardhat warning stripe / gear badge
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cx, 32);
      ctx.lineTo(w - 32, h - 36);
      ctx.lineTo(32, h - 36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx, 56);
      ctx.lineTo(w - 52, h - 48);
      ctx.lineTo(52, h - 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 10, 108, 20, 52);
      ctx.beginPath();
      ctx.arc(cx, 182, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256, 256);
}

/** Jetpack technical gauge / brushed panel texture. */
export function getJetpackPanelTexture(color: string): THREE.CanvasTexture {
  return cached(`jetpack-${color}`, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);

    // Metallic panel frame & rivets
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Warning stripes along bottom
    ctx.fillStyle = '#facc15';
    ctx.fillRect(24, h - 78, w - 48, 52);
    ctx.fillStyle = '#0f172a';
    for (let x = 24; x < w - 24; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, h - 78);
      ctx.lineTo(x + 28, h - 78);
      ctx.lineTo(x + 8, h - 26);
      ctx.lineTo(x - 20, h - 26);
      ctx.closePath();
      ctx.fill();
    }

    // Central circular pressure gauge
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(w / 2, 118, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(w / 2, 118, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w / 2, 118);
    ctx.lineTo(w / 2 + 28, 92);
    ctx.stroke();
  }, 256, 256);
}

/** Front printed leg decal textures (knee pads, armor plates, spider webs, utility straps). */
export function getLegDecalTexture(legStyle: string, baseColor: string, partId: string): THREE.CanvasTexture | null {
  const key = `leg-${partId}-${legStyle}-${baseColor}`;
  if (partId === 'pants-trooper') {
    return cached(key, (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      // Black knee undersuit cutout + white armored thigh & shin plates
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 126, w, 46);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, w - 36, 98);
      ctx.strokeRect(18, 184, w - 36, 152);
      // Knee armor cap
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(58, 120, w - 116, 56);
      ctx.strokeRect(58, 120, w - 116, 56);
    }, 256, 384);
  }
  if (legStyle === 'spider') {
    return cached(key, (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      // Red webbed lower boots!
      ctx.fillStyle = '#e3000b';
      ctx.fillRect(0, 200, w, 184);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 200);
      ctx.lineTo(w, 200);
      ctx.stroke();
      for (let x = 42; x < w; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, 200);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 248; y < h; y += 54) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }, 256, 384);
  }
  if (legStyle === 'armor') {
    return cached(key, (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      // Riveted steel greave seams + gold knee cop
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 8;
      ctx.strokeRect(20, 18, w - 40, 118);
      ctx.strokeRect(20, 198, w - 40, 166);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.roundRect(38, 134, w - 76, 66, 16);
      ctx.fill();
      ctx.stroke();
    }, 256, 384);
  }
  if (partId === 'pants-wolverine') {
    return cached(key, (ctx, w, h) => {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, w, h);
      // Iconic blue cuffed wolverine boots with winged top edge!
      ctx.fillStyle = '#0055bf';
      ctx.beginPath();
      ctx.moveTo(0, 178);
      ctx.lineTo(w / 2, 224);
      ctx.lineTo(w, 178);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 8;
      ctx.stroke();
    }, 256, 384);
  }
  return null;
}
