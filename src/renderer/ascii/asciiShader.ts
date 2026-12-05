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

  uniform sampler2D tScene;
  uniform sampler2D tAtlas;

  uniform vec2 uGrid;
  uniform vec2 uAtlasGrid;
  uniform float uRampCount;
  uniform float uEdgeOffset;

  uniform float uInvert;
  uniform float uContrast;
  uniform float uBrightness;
  uniform float uGamma;
  uniform float uDitherMode;     // 0 = none, 1 = bayer4, 2 = bayer8, 3 = noise
  uniform float uDitherStrength; // dithering intensity 0..1
  uniform float uEdgeDetection;  // 0 = off, 1 = on
  uniform float uEdgeThreshold;

  uniform float uPaletteMode;    // 0 = solid, 1 = gradient, 2 = original
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uBgColor;
  uniform float uBgAlpha;

  uniform float uViewMode;       // 0 = ascii, 1 = raw 3D, 2 = split screen
  uniform float uSplitPos;
  uniform vec3 uAccentColor;

  uniform float uLumaMode;     // 0 rec709,1 rec601,2 max,3 min,4 alpha,5 red,6 green,7 blue,8 average
  uniform float uColorChannel; // 0 luma,1 red,2 green,3 blue,4 alpha,5 saturation
  uniform float uEdgeStrength;
  uniform vec3 uEdgeColor;
  uniform float uGlyphScale;
  uniform float uHue;
  uniform float uSaturation;
  uniform float uBlackPoint;
  uniform float uWhitePoint;
  uniform float uTemperature;
  uniform float uTint;
  uniform float uGrayscale;
  uniform float uOriginalBlend;
  uniform float uPaletteReverse;
  uniform float uColorQuantization;
  uniform float uColorDithering;
  uniform vec3 uBgColorB;
  uniform float uBgGradient;

  varying vec2 vUv;

  float luma(vec3 c, float alpha, float mode) {
    if (mode < 0.5) return dot(c, vec3(0.2126, 0.7152, 0.0722));
    if (mode < 1.5) return dot(c, vec3(0.299, 0.587, 0.114));
    if (mode < 2.5) return max(max(c.r, c.g), c.b);
    if (mode < 3.5) return min(min(c.r, c.g), c.b);
    if (mode < 4.5) return alpha;
    if (mode < 5.5) return c.r;
    if (mode < 6.5) return c.g;
    if (mode < 7.5) return c.b;
    return (c.r + c.g + c.b) / 3.0;
  }

  float sat(vec3 c) {
    float mx = max(max(c.r, c.g), c.b);
    float mn = min(min(c.r, c.g), c.b);
    return mx <= 0.0001 ? 0.0 : (mx - mn) / mx;
  }

  float getLuminance(vec3 c) {
    return luma(c, 1.0, uLumaMode);
  }

  float bayer2(vec2 a) {
    a = mod(floor(a), 2.0);
    return fract(a.x * 0.5 + a.y * a.y * 0.75);
  }

  float bayer4(vec2 a) {
    return bayer2(a) + bayer2(floor(a * 0.5)) * 0.25;
  }

  float bayer8(vec2 a) {
    return bayer2(a) + bayer2(floor(a * 0.5)) * 0.25 + bayer2(floor(a * 0.25)) * 0.0625;
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float sampleCellLuma(vec2 uv) {
    vec4 s = texture2D(tScene, clamp(uv, 0.0, 1.0));
    return getLuminance(s.rgb) * s.a + s.a * 0.15;
  }

  vec4 renderRaw() {
    vec4 raw = texture2D(tScene, vUv);
    vec3 rgb = mix(uBgColor, raw.rgb, raw.a);
    float alpha = mix(uBgAlpha, 1.0, raw.a);
    return vec4(rgb, alpha);
  }

  vec4 renderAscii() {
    vec2 cellIndex = floor(vUv * uGrid);
    vec2 cellUv = (cellIndex + 0.5) / uGrid;
    vec2 cellLocal = fract(vUv * uGrid);

    vec2 stepUv = 0.22 / uGrid;
    vec4 s0 = texture2D(tScene, clamp(cellUv + vec2(-stepUv.x, -stepUv.y), 0.0, 1.0));
    vec4 s1 = texture2D(tScene, clamp(cellUv + vec2( stepUv.x, -stepUv.y), 0.0, 1.0));
    vec4 s2 = texture2D(tScene, clamp(cellUv + vec2(-stepUv.x,  stepUv.y), 0.0, 1.0));
    vec4 s3 = texture2D(tScene, clamp(cellUv + vec2( stepUv.x,  stepUv.y), 0.0, 1.0));
    vec4 sceneSample = (s0 + s1 + s2 + s3) * 0.25;

    // Channel / luma selection
    float base01;
    if (uColorChannel < 0.5) base01 = luma(sceneSample.rgb, sceneSample.a, uLumaMode);
    else if (uColorChannel < 1.5) base01 = sceneSample.r;
    else if (uColorChannel < 2.5) base01 = sceneSample.g;
    else if (uColorChannel < 3.5) base01 = sceneSample.b;
    else if (uColorChannel < 4.5) base01 = sceneSample.a;
    else base01 = sat(sceneSample.rgb);
    float rawLuma = base01 * sceneSample.a;

    float luma = rawLuma;
    // Hue rotate + saturation on source color is approximated in luma space for ASCII shading.
    if (uGamma > 0.0) {
      luma = pow(max(luma, 0.0), 1.0 / uGamma);
    }
    luma = clamp((luma - 0.5) * uContrast + 0.5 + uBrightness, 0.0, 1.0);
    // Saturation approximation around mid gray.
    luma = clamp(0.5 + (luma - 0.5) * uSaturation, 0.0, 1.0);
    // Black / white point.
    float bp = clamp(uBlackPoint, 0.0, 0.5);
    float wp = clamp(uWhitePoint, 0.5, 1.0);
    luma = clamp((luma - bp) / max(0.0001, wp - bp), 0.0, 1.0);
    if (uInvert > 0.5) {
      luma = 1.0 - luma;
    }

    // Dithering before quantization
    float dithered = luma;
    if (uDitherMode > 0.5) {
      float threshold = 0.5;
      if (uDitherMode < 1.5) {
        threshold = bayer4(cellIndex) + 0.03125;
      } else if (uDitherMode < 2.5) {
        threshold = bayer8(cellIndex) + 0.0078125;
      } else {
        threshold = hash12(cellIndex);
      }
      float spread = 1.0 / max(1.0, uRampCount - 1.0);
      dithered = clamp(luma + (threshold - 0.5) * spread * uDitherStrength, 0.0, 1.0);
    }

    float glyphIdx = floor(dithered * (uRampCount - 0.001) + 0.5);
    glyphIdx = clamp(glyphIdx, 0.0, uRampCount - 1.0);

    // Optional edge detection using / \ | - _ glyphs
    float edgeFlag = 0.0;
    if (uEdgeDetection > 0.5) {
      vec2 texel = 1.0 / uGrid;
      float tl = sampleCellLuma(cellUv + vec2(-texel.x,  texel.y));
      float tc = sampleCellLuma(cellUv + vec2(0.0,       texel.y));
      float tr = sampleCellLuma(cellUv + vec2( texel.x,  texel.y));
      float ml = sampleCellLuma(cellUv + vec2(-texel.x, 0.0));
      float mr = sampleCellLuma(cellUv + vec2( texel.x, 0.0));
      float bl = sampleCellLuma(cellUv + vec2(-texel.x, -texel.y));
      float bc = sampleCellLuma(cellUv + vec2(0.0,      -texel.y));
      float br = sampleCellLuma(cellUv + vec2( texel.x, -texel.y));

      float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
      float gy = -bl - 2.0 * bc - br + tl + 2.0 * tc + tr;
      float mag = length(vec2(gx, gy));

      if (mag * uEdgeStrength > uEdgeThreshold) {
        float angle = atan(gy, gx); // [-PI, PI]
        float absA = abs(angle);
        float edgeChar = 2.0; // '|'

        if (absA < 0.3927 || absA > 2.7489) {
          edgeChar = 2.0; // '|'
        } else if (absA > 1.1781 && absA < 1.9635) {
          edgeChar = gy < 0.0 ? 4.0 : 3.0; // '_' or '-'
        } else if ((angle > 0.0 && angle < 1.5708) || (angle < -1.5708)) {
          edgeChar = 1.0; // '\\'
        } else {
          edgeChar = 0.0; // '/'
        }
        glyphIdx = uEdgeOffset + edgeChar;
        edgeFlag = 1.0;
      }
    }

    float atlasCol = mod(glyphIdx, uAtlasGrid.x);
    float atlasRow = floor(glyphIdx / uAtlasGrid.x);

    float gs = clamp(uGlyphScale, 0.4, 1.6);
    float inset = 0.5 - 0.5 * (0.88 / gs);
    vec2 localSample = vec2(
      mix(inset, 1.0 - inset, cellLocal.x),
      mix(inset, 1.0 - inset, 1.0 - cellLocal.y)
    );
    vec2 atlasUv = (vec2(atlasCol, atlasRow) + localSample) / uAtlasGrid;

    float glyphAlpha = texture2D(tAtlas, atlasUv).a;

    vec3 fgColor = uColorA;
    if (uPaletteMode > 0.5 && uPaletteMode < 1.5) {
      float gradT = clamp(luma * 0.72 + vUv.x * 0.28, 0.0, 1.0);
      if (uPaletteReverse > 0.5) gradT = 1.0 - gradT;
      fgColor = mix(uColorA, uColorB, gradT);
    } else if (uPaletteMode >= 1.5) {
      vec3 boosted = sceneSample.a > 0.01 ? sceneSample.rgb / max(sceneSample.a, 0.01) : uColorA;
      fgColor = clamp(boosted * 1.15, 0.0, 1.0);
    }

    // Blend toward source color.
    if (uOriginalBlend > 0.0) {
      vec3 srcC = sceneSample.a > 0.01 ? sceneSample.rgb / max(sceneSample.a, 0.01) : fgColor;
      fgColor = mix(fgColor, srcC, clamp(uOriginalBlend, 0.0, 1.0));
    }

    // Temperature / tint.
    fgColor = clamp(fgColor + vec3(uTemperature * 0.3, uTint * 0.3, -uTemperature * 0.3), 0.0, 1.0);

    // Grayscale.
    if (uGrayscale > 0.0) {
      float gl = dot(fgColor, vec3(0.2126, 0.7152, 0.0722));
      fgColor = mix(fgColor, vec3(gl), clamp(uGrayscale, 0.0, 1.0));
    }

    // Color quantization.
    if (uColorQuantization > 0.0) {
      float levels = mix(32.0, 2.0, clamp(uColorQuantization, 0.0, 1.0));
      float thresholdOffset = uColorDithering > 0.5 ? bayer8(cellIndex) - 0.5 : 0.0;
      fgColor = floor(fgColor * levels + 0.5 + thresholdOffset) / levels;
    }

    vec3 glyphColor = mix(fgColor, uEdgeColor, edgeFlag);
    // Background (optionally gradient).
    vec3 bg = uBgColor;
    if (uBgGradient > 0.5) bg = mix(uBgColor, uBgColorB, vUv.x);
    vec3 outRgb = mix(bg, glyphColor, glyphAlpha);
    float outAlpha = mix(uBgAlpha, 1.0, glyphAlpha);

    return vec4(outRgb, outAlpha);
  }

  void main() {
    if (uViewMode > 0.5 && uViewMode < 1.5) {
      gl_FragColor = renderRaw();
      return;
    }

    if (uViewMode >= 1.5) {
      float dist = abs(vUv.x - uSplitPos);
      if (dist < 0.0018) {
        gl_FragColor = vec4(uAccentColor, 1.0);
        return;
      }
      gl_FragColor = vUv.x < uSplitPos ? renderRaw() : renderAscii();
      return;
    }

    gl_FragColor = renderAscii();
  }
`;

export function createAsciiMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: null },
      tAtlas: { value: null },
      uGrid: { value: new THREE.Vector2(140, 60) },
      uAtlasGrid: { value: new THREE.Vector2(16, 1) },
      uRampCount: { value: 10 },
      uEdgeOffset: { value: 10 },
      uInvert: { value: 0 },
      uContrast: { value: 1.15 },
      uBrightness: { value: 0.0 },
      uGamma: { value: 1.0 },
      uDitherMode: { value: 0 },
      uDitherStrength: { value: 1 },
      uEdgeDetection: { value: 0 },
      uEdgeThreshold: { value: 0.24 },
      uLumaMode: { value: 0 },
      uColorChannel: { value: 0 },
      uEdgeStrength: { value: 1 },
      uEdgeColor: { value: new THREE.Color('#ffffff') },
      uGlyphScale: { value: 1 },
      uHue: { value: 0 },
      uSaturation: { value: 1 },
      uBlackPoint: { value: 0 },
      uWhitePoint: { value: 1 },
      uPaletteMode: { value: 0 },
      uColorA: { value: new THREE.Color('#39ff9e') },
      uColorB: { value: new THREE.Color('#3ee8ff') },
      uBgColor: { value: new THREE.Color('#070a0e') },
      uTemperature: { value: 0 },
      uTint: { value: 0 },
      uGrayscale: { value: 0 },
      uOriginalBlend: { value: 0 },
      uPaletteReverse: { value: 0 },
      uColorQuantization: { value: 0 },
      uColorDithering: { value: 0 },
      uBgColorB: { value: new THREE.Color('#070a0e') },
      uBgGradient: { value: 0 },
      uBgAlpha: { value: 1.0 },
      uViewMode: { value: 0 },
      uSplitPos: { value: 0.5 },
      uAccentColor: { value: new THREE.Color('#39ff9e') },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  });
}
