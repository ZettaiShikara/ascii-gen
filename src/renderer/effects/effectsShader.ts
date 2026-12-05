import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tAscii;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uTransparentBg;

  uniform float uScanlinesEnabled;
  uniform float uScanlinesStrength;
  uniform float uBloomEnabled;
  uniform float uBloomStrength;
  uniform float uVignetteEnabled;
  uniform float uVignetteStrength;
  uniform float uChromaticEnabled;
  uniform float uChromaticStrength;
  uniform float uFlickerEnabled;
  uniform float uFlickerStrength;
  uniform float uGrainEnabled;
  uniform float uGrainStrength;
  uniform float uPixelateEnabled;
  uniform float uPixelateStrength;
  uniform float uSepiaEnabled;
  uniform float uSepiaStrength;
  uniform float uPosterizeEnabled;
  uniform float uPosterizeStrength;
  uniform float uInvertEnabled;
  uniform float uInvertStrength;
  uniform float uGlitchEnabled;
  uniform float uGlitchStrength;
  uniform float uBarrelEnabled;
  uniform float uBarrelStrength;
  uniform float uHueRotateEnabled;
  uniform float uHueRotateStrength;
  uniform float uSharpenEnabled;
  uniform float uSharpenStrength;
  uniform float uExtraNoiseEnabled;
  uniform float uExtraNoiseStrength;
  uniform float uCrtCurveEnabled;
  uniform float uCrtCurveStrength;

  varying vec2 vUv;

  vec4 sampleColor(vec2 uv) {
    return texture2D(tAscii, clamp(uv, 0.0, 1.0));
  }

  float hashN(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 sampleUv = vUv;

    // CRT curvature
    if (uCrtCurveEnabled > 0.5 && uCrtCurveStrength > 0.0) {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      sampleUv = 0.5 + c * (1.0 + uCrtCurveStrength * r2 * 1.2);
    }

    // Barrel / fisheye distortion
    if (uBarrelEnabled > 0.5 && uBarrelStrength > 0.0) {
      vec2 c = sampleUv - 0.5;
      float r2 = dot(c, c);
      sampleUv = 0.5 + c * (1.0 + uBarrelStrength * r2 * 1.5);
    }

    // Glitch slices
    if (uGlitchEnabled > 0.5 && uGlitchStrength > 0.0) {
      float band = floor(sampleUv.y * 24.0);
      float n = hashN(vec2(band, floor(uTime * 18.0)));
      if (n > 0.7) sampleUv.x += (hashN(vec2(band, 3.0)) - 0.5) * uGlitchStrength * 0.15;
    }

    // Pixelate
    if (uPixelateEnabled > 0.5 && uPixelateStrength > 0.0) {
      vec2 px = max(vec2(1.0), uResolution * (1.0 - uPixelateStrength * 0.97));
      sampleUv = (floor(sampleUv * px) + 0.5) / px;
    }

    vec4 base = sampleColor(sampleUv);

    // Chromatic aberration
    if (uChromaticEnabled > 0.5 && uChromaticStrength > 0.0) {
      float offset = (vUv.x - 0.5) * 0.009 * uChromaticStrength + 0.0022 * uChromaticStrength;
      vec4 rSample = sampleColor(vUv + vec2(offset, 0.0));
      vec4 bSample = sampleColor(vUv - vec2(offset, 0.0));
      base.r = rSample.r;
      base.b = bSample.b;
      base.a = max(base.a, max(rSample.a, bSample.a));
    }

    // Glow / Bloom halo
    if (uBloomEnabled > 0.5 && uBloomStrength > 0.0) {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec4 glow = vec4(0.0);
      float r1 = 2.5;
      float r2 = 5.5;

      glow += sampleColor(vUv + vec2( r1,  0.0) * texel);
      glow += sampleColor(vUv + vec2(-r1,  0.0) * texel);
      glow += sampleColor(vUv + vec2( 0.0,  r1) * texel);
      glow += sampleColor(vUv + vec2( 0.0, -r1) * texel);

      glow += sampleColor(vUv + vec2( r2,  r2) * texel) * 0.7;
      glow += sampleColor(vUv + vec2(-r2,  r2) * texel) * 0.7;
      glow += sampleColor(vUv + vec2( r2, -r2) * texel) * 0.7;
      glow += sampleColor(vUv + vec2(-r2, -r2) * texel) * 0.7;

      glow /= 6.8;
      float glowLuma = dot(glow.rgb, vec3(0.299, 0.587, 0.114));
      vec3 bloomAdd = glow.rgb * smoothstep(0.08, 0.9, glowLuma) * uBloomStrength * 1.45;
      base.rgb += bloomAdd;
      if (uTransparentBg > 0.5) {
        base.a = clamp(base.a + glow.a * uBloomStrength * 0.7, 0.0, 1.0);
      }
    }

    // CRT Scanlines
    if (uScanlinesEnabled > 0.5 && uScanlinesStrength > 0.0) {
      float scan = 0.5 + 0.5 * sin(vUv.y * uResolution.y * 1.5707963);
      float factor = mix(1.0, 0.35 + 0.65 * scan, uScanlinesStrength);
      base.rgb *= factor;
    }

    // Flicker
    if (uFlickerEnabled > 0.5 && uFlickerStrength > 0.0) {
      float wave = sin(uTime * 37.0) * 0.5 + sin(uTime * 19.3) * 0.3 + sin(uTime * 5.7) * 0.2;
      float flickerFactor = 1.0 + wave * 0.12 * uFlickerStrength;
      base.rgb *= flickerFactor;
    }

    // Film Grain
    if (uGrainEnabled > 0.5 && uGrainStrength > 0.0) {
      float n = hashN(vUv * uResolution + uTime * 137.0);
      base.rgb += (n - 0.5) * uGrainStrength * 0.35;
    }

    // Sepia
    if (uSepiaEnabled > 0.5 && uSepiaStrength > 0.0) {
      float luma = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 sepia = vec3(luma * 1.07 + 0.06, luma * 0.92 + 0.04, luma * 0.72 + 0.02);
      base.rgb = mix(base.rgb, sepia, clamp(uSepiaStrength, 0.0, 1.0));
    }

    // Posterize
    if (uPosterizeEnabled > 0.5 && uPosterizeStrength > 0.0) {
      float levels = mix(16.0, 2.0, clamp(uPosterizeStrength, 0.0, 1.0));
      base.rgb = floor(base.rgb * levels + 0.5) / levels;
    }

    // Color invert
    if (uInvertEnabled > 0.5 && uInvertStrength > 0.0) {
      base.rgb = mix(base.rgb, vec3(1.0) - base.rgb, clamp(uInvertStrength, 0.0, 1.0));
    }

    // Sharpen (unsharp mask)
    if (uSharpenEnabled > 0.5 && uSharpenStrength > 0.0) {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec3 blur = (
        sampleColor(sampleUv + vec2(texel.x, 0.0)).rgb +
        sampleColor(sampleUv - vec2(texel.x, 0.0)).rgb +
        sampleColor(sampleUv + vec2(0.0, texel.y)).rgb +
        sampleColor(sampleUv - vec2(0.0, texel.y)).rgb
      ) * 0.25;
      base.rgb += (base.rgb - blur) * uSharpenStrength * 1.5;
    }

    // Hue rotate
    if (uHueRotateEnabled > 0.5 && uHueRotateStrength > 0.0) {
      float a = uHueRotateStrength * 6.2831853;
      float c = cos(a), s = sin(a);
      mat3 hue = mat3(
        0.299 + 0.701 * c + 0.168 * s, 0.587 - 0.587 * c + 0.330 * s, 0.114 - 0.114 * c - 0.497 * s,
        0.299 - 0.299 * c - 0.328 * s, 0.587 + 0.413 * c + 0.035 * s, 0.114 - 0.114 * c + 0.292 * s,
        0.299 - 0.300 * c + 1.250 * s, 0.587 - 0.588 * c - 1.050 * s, 0.114 + 0.886 * c - 0.203 * s
      );
      base.rgb = clamp(hue * base.rgb, 0.0, 1.0);
    }

    // Extra noise
    if (uExtraNoiseEnabled > 0.5 && uExtraNoiseStrength > 0.0) {
      float n = hashN(vUv * uResolution * 1.7 + 3.0 + uTime * 53.0);
      base.rgb += (n - 0.5) * uExtraNoiseStrength * 0.5;
    }

    // Vignette
    if (uVignetteEnabled > 0.5 && uVignetteStrength > 0.0) {
      vec2 centered = vUv - 0.5;
      float dist = length(centered) * 1.41421356;
      float vig = 1.0 - smoothstep(0.35, 1.05, dist) * uVignetteStrength * 0.85;
      if (uTransparentBg > 0.5) {
        base.rgb *= mix(1.0, vig, base.a);
      } else {
        base.rgb *= vig;
      }
    }

    gl_FragColor = vec4(clamp(base.rgb, 0.0, 1.0), base.a);
  }
`;

export function createEffectsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tAscii: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uTime: { value: 0 },
      uTransparentBg: { value: 0 },
      uScanlinesEnabled: { value: 0 },
      uScanlinesStrength: { value: 0.45 },
      uBloomEnabled: { value: 0 },
      uBloomStrength: { value: 0.55 },
      uVignetteEnabled: { value: 0 },
      uVignetteStrength: { value: 0.5 },
      uChromaticEnabled: { value: 0 },
      uChromaticStrength: { value: 0.4 },
      uFlickerEnabled: { value: 0 },
      uFlickerStrength: { value: 0.3 },
      uGrainEnabled: { value: 0 },
      uGrainStrength: { value: 0.3 },
      uPixelateEnabled: { value: 0 },
      uPixelateStrength: { value: 0.4 },
      uSepiaEnabled: { value: 0 },
      uSepiaStrength: { value: 0.8 },
      uPosterizeEnabled: { value: 0 },
      uPosterizeStrength: { value: 0.5 },
      uInvertEnabled: { value: 0 },
      uInvertStrength: { value: 1 },
      uGlitchEnabled: { value: 0 },
      uGlitchStrength: { value: 0.4 },
      uBarrelEnabled: { value: 0 },
      uBarrelStrength: { value: 0.4 },
      uHueRotateEnabled: { value: 0 },
      uHueRotateStrength: { value: 0.5 },
      uSharpenEnabled: { value: 0 },
      uSharpenStrength: { value: 0.5 },
      uExtraNoiseEnabled: { value: 0 },
      uExtraNoiseStrength: { value: 0.4 },
      uCrtCurveEnabled: { value: 0 },
      uCrtCurveStrength: { value: 0.5 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  });
}
