import * as THREE from 'three';

/**
 * Lightweight, mobile-smooth GLSL shaders for the Magicompte wizard duel arena.
 * Zero heavy post-processing — pure ALU magic for crisp 60fps on phones!
 */

export function createRuneCircleShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uColorA: { value: new THREE.Color('#38bdf8') },
      uColorB: { value: new THREE.Color('#f59e0b') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float a = atan(vUv.y, vUv.x);

        // Rotating concentric rune rings
        float outerRing = smoothstep(0.03, 0.008, abs(r - 0.90));
        float midRing = smoothstep(0.025, 0.007, abs(r - 0.68));
        float innerRing = smoothstep(0.022, 0.006, abs(r - 0.40));

        // Segmented rune ticks rotating opposite directions
        float ticksOuter = smoothstep(0.55, 0.9, sin(a * 16.0 + uTime * 0.45)) * smoothstep(0.075, 0.015, abs(r - 0.79));
        float ticksInner = smoothstep(0.45, 0.88, sin(a * 8.0 - uTime * 0.65)) * smoothstep(0.06, 0.015, abs(r - 0.54));

        // 6-point arcane star spokes
        float star = pow(max(0.0, cos(a * 6.0 + uTime * 0.2)), 14.0) * smoothstep(0.92, 0.4, r) * smoothstep(0.18, 0.36, r);

        // Soft glowing center nebula
        float glow = exp(-r * 2.4) * (0.28 + 0.12 * sin(uTime * 2.4)) + uPulse * exp(-r * 1.4) * 0.45;

        float mask = outerRing + midRing * 0.9 + innerRing * 0.85 + ticksOuter * 0.8 + ticksInner * 0.75 + star * 0.55;
        float colMix = 0.5 + 0.5 * sin(a * 3.0 - uTime * 1.2 + r * 4.0);
        vec3 col = mix(uColorA, uColorB, colMix * 0.55 + uPulse * 0.35);

        vec3 finalCol = col * (mask * 1.25 + glow);
        float alpha = clamp(mask * 0.82 + glow * 0.55, 0.0, 0.94);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createFieryTextShaderMaterial(texture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: texture },
      uBoost: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uMap;
      uniform float uBoost;
      varying vec2 vUv;

      void main() {
        // Subtle rising heat shimmer warp
        vec2 uv = vUv;
        float wave = sin(uv.y * 22.0 - uTime * 8.5 + uv.x * 9.0) * 0.0028;
        uv.x += wave;

        vec4 tex = texture2D(uMap, uv);
        if (tex.a < 0.02) discard;

        // Animated vertical fire gradient across the glowing letters
        float flicker = 0.88 + 0.12 * sin(uTime * 14.0 + vUv.x * 16.0 - vUv.y * 10.0);
        float heat = clamp(1.0 - vUv.y * 0.55 + 0.18 * sin(uTime * 9.0 + vUv.x * 12.0), 0.0, 1.0);

        vec3 deepOrange = vec3(1.0, 0.28, 0.04);
        vec3 brightGold = vec3(1.0, 0.78, 0.14);
        vec3 whiteHot = vec3(1.0, 0.98, 0.84);

        vec3 fireTint = heat > 0.58
          ? mix(brightGold, whiteHot, (heat - 0.58) / 0.42)
          : mix(deepOrange, brightGold, heat / 0.58);

        // Preserve dark/warm fiery halo from canvas alpha while brightening letter core
        float core = smoothstep(0.35, 0.92, tex.a);
        vec3 col = mix(tex.rgb * fireTint * 1.15, fireTint * (1.12 + uBoost * 0.45), core * 0.58) * flicker;
        gl_FragColor = vec4(col, tex.a);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

export function createTorchFlameShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;

      void main() {
        float flicker = 0.78 + 0.22 * sin(uTime * 16.0 + uSeed * 6.0 + vUv.y * 10.0);
        float t = clamp((1.0 - vUv.y) * flicker, 0.0, 1.0);
        vec3 outer = vec3(1.0, 0.22, 0.02);
        vec3 mid = vec3(1.0, 0.76, 0.1);
        vec3 core = vec3(1.0, 0.98, 0.85);
        vec3 col = t > 0.58 ? mix(mid, core, (t - 0.58) / 0.42) : mix(outer, mid, t / 0.58);
        float alpha = smoothstep(0.0, 0.25, 1.0 - vUv.y) * smoothstep(0.0, 0.22, vUv.y);
        gl_FragColor = vec4(col, alpha * 0.96);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createSpellBeamShaderMaterial(
  colorA: string,
  colorB: string,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec2 vUv;

      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewPos))), 0.0, 1.0);
        float core = pow(ndotv, 1.4);
        float swirl = 0.5 + 0.5 * sin(vUv.y * 14.0 - uTime * 22.0 + vUv.x * 6.2831);
        vec3 col = mix(uColorB, uColorA, core * 0.72 + swirl * 0.28);
        col += vec3(1.0) * pow(core, 3.0) * 0.65;
        gl_FragColor = vec4(col, 0.96);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
