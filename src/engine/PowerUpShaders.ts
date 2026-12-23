import * as THREE from 'three';

/**
 * Lightweight, texture-free GLSL shaders designed to run smoothly on mobile GPUs
 * while giving power-ups, lasers, and jetpack flames a crisp glowing look.
 */

export function createPowerOrbShaderMaterial(
  accentHex: string,
  secondaryHex: string,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(accentHex) },
      uColorB: { value: new THREE.Color(secondaryHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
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
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vNormalV);
        vec3 V = normalize(vViewPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.2);

        // Moving diagonal energy bands across the orb surface
        float band = 0.5 + 0.5 * sin(vLocalPos.y * 9.0 + vLocalPos.x * 4.5 - uTime * 4.6);
        float shimmer = pow(band, 3.0);

        // Subtle animated hue blend between accent and secondary color
        float mixT = 0.5 + 0.5 * sin(uTime * 3.0 + vLocalPos.y * 2.5);
        vec3 col = mix(uColorA, uColorB, mixT * 0.55 + shimmer * 0.35);
        col += vec3(1.0) * (fresnel * 0.55 + shimmer * 0.25);

        float alpha = clamp(0.14 + fresnel * 0.72 + shimmer * 0.24, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

export function createEnergyRingShaderMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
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
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float pulse1 = 0.5 + 0.5 * sin(vUv.x * 12.56637 - uTime * 6.0);
        float pulse2 = 0.5 + 0.5 * sin(vUv.x * 6.28318 + uTime * 4.0);
        float glow = 0.35 + pow(pulse1, 3.0) * 0.65 + pulse2 * 0.2;
        vec3 col = mix(uColor, vec3(1.0), pow(pulse1, 4.0) * 0.65);
        gl_FragColor = vec4(col, clamp(glow * 0.95, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createLaserBoltShaderMaterial(
  coreHex = '#ffffff',
  rimHex = '#ff2d55',
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(coreHex) },
      uRim: { value: new THREE.Color(rimHex) },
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
      uniform vec3 uCore;
      uniform vec3 uRim;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec2 vUv;

      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewPos))), 0.0, 1.0);
        float core = pow(ndotv, 1.5);
        float streak = 0.65 + 0.35 * sin(vUv.y * 18.0 - uTime * 28.0);
        vec3 col = mix(uRim, uCore, core) * (0.95 + streak * 0.45);
        gl_FragColor = vec4(col, 0.96);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createJetpackFlameShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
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
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        // vUv.y = 1 at nozzle tip (hot white/yellow), 0 at flame tail (orange/red fading out)
        float flicker = 0.8 + 0.2 * sin(uTime * 38.0 + vUv.y * 14.0);
        float heat = clamp(vUv.y * flicker, 0.0, 1.0);
        vec3 tipCol = vec3(1.0, 0.22, 0.04);
        vec3 midCol = vec3(1.0, 0.82, 0.14);
        vec3 coreCol = vec3(1.0, 1.0, 0.92);
        vec3 col = heat > 0.62
          ? mix(midCol, coreCol, (heat - 0.62) / 0.38)
          : mix(tipCol, midCol, heat / 0.62);
        float alpha = smoothstep(0.0, 0.38, vUv.y) * clamp(uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
