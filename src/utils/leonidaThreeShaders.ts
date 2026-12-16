import * as THREE from 'three';
import {
  GTADB_ELEVATION_META,
  type ElevationGrid,
} from './gtadbGeo';

export interface LeonidaSharedShaderUniforms {
  uIsDark: { value: number };
  uIllustratedMode: { value: number };
  uUltraLand: { value: number };
  uUltraWater: { value: number };
  uComicStyle: { value: number };
  uFocusMode: { value: number };
  uCyberStyle: { value: number };
  uElevDataTex: { value: THREE.DataTexture };
  uElevDataAvailable: { value: number };
  uElevAdjust: { value: THREE.Vector2 };
  uElevInvTransform: { value: THREE.Vector3 };
  uCamTargetWorld: { value: THREE.Vector2 };
  uViewRadius: { value: number };
  uTileGridBounds: { value: THREE.Vector4 };
}

/**
 * Probes WebGL2 UNMASKED_RENDERER_WEBGL to detect software rasterizers (SwiftShader, llvmpipe, WARP)
 * and immediately releases the probe context via WEBGL_lose_context.
 */
export function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i.test(
      gpu
    );
  } catch {
    return true;
  }
}

export function createFallbackWhiteTexture(): THREE.DataTexture {
  const data = new Uint8Array([255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Packs GTADB's 1536x1748 uint16 heightmap into a GPU-friendly 768x874 RGBA8 DataTexture
 * (LinearFilter-compatible on every WebGL2 implementation including SwiftShader) so
 * shaders resolve shoreline contours, coral shelves, and mountain slope crags per-pixel.
 *
 * Channels:
 * - R: Normalized positive land elevation (0..320m)
 * - G: Normalized submerged bathymetry depth (0..-65m)
 * - B: Coastal shelf / sandbar proximity mask (peaks near [-3m .. +3.5m] shoreline)
 * - A: Local terrain slope steepness (0..1)
 */
export function buildElevationDataTexture(
  grid: ElevationGrid | null
): THREE.DataTexture {
  if (!grid) {
    const empty = new Uint8Array([0, 0, 0, 0]);
    const tex = new THREE.DataTexture(empty, 1, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  }

  const outW = Math.floor(grid.width / 2); // 768
  const outH = Math.floor(grid.height / 2); // 874
  const rgba = new Uint8Array(outW * outH * 4);
  const { metersPerValue, elevationOffset, scaleXY } = GTADB_ELEVATION_META;
  const sampleSpanMeters = 2.0 / scaleXY; // ~24m spacing across 2 src pixels

  const elevAtSrc = (sx: number, sy: number): number => {
    const cx = Math.max(0, Math.min(grid.width - 1, sx));
    const cy = Math.max(0, Math.min(grid.height - 1, sy));
    return grid.pixels[cy * grid.width + cx] * metersPerValue + elevationOffset;
  };

  let ptr = 0;
  for (let y = 0; y < outH; y++) {
    const sy = y * 2;
    for (let x = 0; x < outW; x++) {
      const sx = x * 2;
      const e = elevAtSrc(sx, sy);
      const eE = elevAtSrc(sx + 2, sy);
      const eW = elevAtSrc(sx - 2, sy);
      const eN = elevAtSrc(sx, sy - 2);
      const eS = elevAtSrc(sx, sy + 2);

      const landNorm = Math.max(0, Math.min(1, e / 320.0));
      const depthNorm = Math.max(0, Math.min(1, -e / 65.0));
      // Shoreline & reef shelf band peaks around 0m (-12m .. +5m)
      const distShore = Math.abs(e + 1.2);
      const shelfBand = Math.max(0, Math.min(1, 1.0 - distShore / 11.5));

      const gx = (eE - eW) / (2.0 * sampleSpanMeters);
      const gy = (eS - eN) / (2.0 * sampleSpanMeters);
      const slope = Math.max(0, Math.min(1, Math.hypot(gx, gy) * 1.8));

      rgba[ptr++] = Math.round(landNorm * 255);
      rgba[ptr++] = Math.round(depthNorm * 255);
      rgba[ptr++] = Math.round(shelfBand * 255);
      rgba[ptr++] = Math.round(slope * 255);
    }
  }

  const tex = new THREE.DataTexture(rgba, outW, outH, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a smooth Rayleigh-scattered Leonida sky & ocean-horizon dome that
 * blends seamlessly into scene.fog across Day & Night satellite drone modes.
 */
export function createSkyDomeMesh(): {
  mesh: THREE.Mesh;
  uniforms: {
    uIsDark: { value: number };
    uZenithDay: { value: THREE.Color };
    uHorizonDay: { value: THREE.Color };
    uZenithNight: { value: THREE.Color };
    uHorizonNight: { value: THREE.Color };
  };
  dispose: () => void;
} {
  const uniforms = {
    uIsDark: { value: 0 },
    uZenithDay: { value: new THREE.Color(0x0b4c8c) },
    uHorizonDay: { value: new THREE.Color(0x8fd6f2) },
    uZenithNight: { value: new THREE.Color(0x030816) },
    uHorizonNight: { value: new THREE.Color(0x132b4f) },
  };

  const geo = new THREE.SphereGeometry(18000, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIsDark;
      uniform vec3 uZenithDay;
      uniform vec3 uHorizonDay;
      uniform vec3 uZenithNight;
      uniform vec3 uHorizonNight;
      varying vec3 vLocalDir;

      void main() {
        float h = clamp(vLocalDir.y, 0.0, 1.0);
        float curve = pow(h, 0.42);
        vec3 dayCol = mix(uHorizonDay, uZenithDay, curve);
        vec3 nightCol = mix(uHorizonNight, uZenithNight, curve);

        // Subtle Vice horizon twilight glow at night toward southern ocean
        float sunsetGlow = pow(1.0 - h, 4.5) * uIsDark;
        nightCol += vec3(0.16, 0.04, 0.14) * sunsetGlow * 0.65;

        vec3 col = mix(dayCol, nightCol, uIsDark);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {
    mesh,
    uniforms,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Shared 8K Satellite Drone PBR Material for Leonida Land & Bathymetric Water.
 * Uses Three.js MeshStandardMaterial + onBeforeCompile so all terrain tiles share
 * ONE GPU shader program while receiving real PBR shadows, PMREM IBL, and fog.
 */
export function createTerrainTileMaterial(
  shared: LeonidaSharedShaderUniforms,
  tileTexture: THREE.Texture,
  uvRect: THREE.Vector4,
  hasTileTex: boolean
): {
  material: THREE.MeshStandardMaterial;
  tileUniforms: {
    uTileUvRect: { value: THREE.Vector4 };
    uHasTileTex: { value: number };
  };
} {
  const tileUniforms = {
    uTileUvRect: { value: uvRect.clone() },
    uHasTileTex: { value: hasTileTex ? 1.0 : 0.0 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tileTexture,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.75,
    dithering: true,
  });

  material.customProgramCacheKey = () => 'leonida-8k-satellite-pbr-v6';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uIsDark = shared.uIsDark;
    shader.uniforms.uIllustratedMode = shared.uIllustratedMode;
    shader.uniforms.uUltraLand = shared.uUltraLand;
    shader.uniforms.uUltraWater = shared.uUltraWater;
    shader.uniforms.uComicStyle = shared.uComicStyle;
    shader.uniforms.uFocusMode = shared.uFocusMode;
    shader.uniforms.uCyberStyle = shared.uCyberStyle;
    shader.uniforms.uElevDataTex = shared.uElevDataTex;
    shader.uniforms.uElevDataAvailable = shared.uElevDataAvailable;
    shader.uniforms.uElevAdjust = shared.uElevAdjust;
    shader.uniforms.uElevInvTransform = shared.uElevInvTransform;
    shader.uniforms.uCamTargetWorld = shared.uCamTargetWorld;
    shader.uniforms.uViewRadius = shared.uViewRadius;
    shader.uniforms.uTileGridBounds = shared.uTileGridBounds;
    shader.uniforms.uTileUvRect = tileUniforms.uTileUvRect;
    shader.uniforms.uHasTileTex = tileUniforms.uHasTileTex;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute float aRawElev;
        attribute float aAo;
        varying float vRawElev;
        varying float vAo;
        varying vec3 vWorldPos3;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vRawElev = aRawElev;
        vAo = aAo;
        vWorldPos3 = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uIsDark;
        uniform float uIllustratedMode;
        uniform float uUltraLand;
        uniform float uUltraWater;
        uniform float uComicStyle;
        uniform float uFocusMode;
        uniform float uCyberStyle;
        uniform sampler2D uElevDataTex;
        uniform float uElevDataAvailable;
        uniform vec2 uElevAdjust;
        uniform vec3 uElevInvTransform;
        uniform vec2 uCamTargetWorld;
        uniform float uViewRadius;
        uniform vec4 uTileGridBounds;
        uniform vec4 uTileUvRect;
        uniform float uHasTileTex;

        varying float vRawElev;
        varying float vAo;
        varying vec3 vWorldPos3;

        float lHash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float lNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = lHash21(i);
          float b = lHash21(i + vec2(1.0, 0.0));
          float c = lHash21(i + vec2(0.0, 1.0));
          float d = lHash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float lFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += a * lNoise(p);
            p = rot * p * 2.04 + vec2(11.3, 7.1);
            a *= 0.5;
          }
          return v;
        }
        `
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec3 leonidaBaseCol = vec3(0.08, 0.24, 0.36);
        float illustratedBorderBlend = 1.0;
        #ifdef USE_MAP
          vec2 tileUv = vec2(
            uTileUvRect.x + vMapUv.x * uTileUvRect.z,
            uTileUvRect.y + vMapUv.y * uTileUvRect.w
          );
          if (uIllustratedMode > 0.5) {
            if (uHasTileTex > 0.5) {
              vec2 clampedUv = clamp(tileUv, vec2(0.0015), vec2(0.9985));
              vec3 illSample = texture2D(map, clampedUv).rgb;
              vec2 stepUv = vec2(1.0 / 1716.0, 1.0 / 2326.0);
              vec3 illN = texture2D(map, clamp(clampedUv + vec2(0.0, stepUv.y), vec2(0.0015), vec2(0.9985))).rgb;
              vec3 illS = texture2D(map, clamp(clampedUv - vec2(0.0, stepUv.y), vec2(0.0015), vec2(0.9985))).rgb;
              vec3 illE = texture2D(map, clamp(clampedUv + vec2(stepUv.x, 0.0), vec2(0.0015), vec2(0.9985))).rgb;
              vec3 illW = texture2D(map, clamp(clampedUv - vec2(stepUv.x, 0.0), vec2(0.0015), vec2(0.9985))).rgb;
              vec3 illAvg = (illN + illS + illE + illW) * 0.25;
              leonidaBaseCol = clamp(illSample + (illSample - illAvg) * 0.65, 0.0, 1.0);
              float edgeDist = min(
                min(tileUv.x, 1.0 - tileUv.x),
                min(tileUv.y, 1.0 - tileUv.y)
              );
              float edgeDistClamped = clamp(edgeDist, 0.0, 1.0);
              illustratedBorderBlend = smoothstep(0.004, 0.085, edgeDistClamped);
            } else {
              illustratedBorderBlend = 0.0;
            }
          } else {
            vec4 sampledMap = texture2D(map, tileUv);
            if (uHasTileTex > 0.5) {
              // 4-tap unsharp-mask edge sharpening clamped to sub-rect bounds to kill blurry upscaling
              vec2 stepUv = vec2(1.0 / 256.0) * uTileUvRect.zw;
              vec2 minBound = uTileUvRect.xy + stepUv * 0.5;
              vec2 maxBound = uTileUvRect.xy + uTileUvRect.zw - stepUv * 0.5;
              vec3 tapN = texture2D(map, clamp(tileUv + vec2(0.0, stepUv.y), minBound, maxBound)).rgb;
              vec3 tapS = texture2D(map, clamp(tileUv - vec2(0.0, stepUv.y), minBound, maxBound)).rgb;
              vec3 tapE = texture2D(map, clamp(tileUv + vec2(stepUv.x, 0.0), minBound, maxBound)).rgb;
              vec3 tapW = texture2D(map, clamp(tileUv - vec2(stepUv.x, 0.0), minBound, maxBound)).rgb;
              vec3 blurAvg = (tapN + tapS + tapE + tapW) * 0.25;
              leonidaBaseCol = clamp(sampledMap.rgb + (sampledMap.rgb - blurAvg) * 0.88, 0.0, 1.0);
            }
          }
        #endif

        // High-resolution elevation & bathymetry lookup in GTADB world meters
        vec2 gtadbXY = vec2(vWorldPos3.x, -vWorldPos3.z);
        vec2 invGtadbXY = (gtadbXY - uElevInvTransform.xy) / max(0.001, uElevInvTransform.z);
        float hxNorm = (1108.532445611 + invGtadbXY.x * 0.083188297074) / 1536.0;
        float hyNorm = (938.090772693 - invGtadbXY.y * 0.083188297074) / 1748.0;
        vec4 elevSample = vec4(0.0);
        if (uElevDataAvailable > 0.5) {
          elevSample = texture2D(uElevDataTex, clamp(vec2(hxNorm, hyNorm), 0.0, 1.0));
        }

        float outsideGrid = max(
          max(0.0, -hxNorm),
          max(max(0.0, hxNorm - 1.0), max(max(0.0, -hyNorm), max(0.0, hyNorm - 1.0)))
        );
        float texElevMeters = elevSample.r * 320.0 - elevSample.g * 65.0 - outsideGrid * 220.0;
        float rawElev = uElevDataAvailable > 0.5 ? mix(vRawElev - outsideGrid * 180.0, texElevMeters, 0.72) : vRawElev;
        float adjElev = rawElev * uElevAdjust.x + uElevAdjust.y;
        float shelfMask = elevSample.b * (1.0 - smoothstep(0.0, 0.025, outsideGrid));
        float slopeAmt = elevSample.a;

        // Detect water mask from elevation grid + ocean/river tile chroma
        float chromaBlue = leonidaBaseCol.b - max(leonidaBaseCol.r, leonidaBaseCol.g * 0.94);
        float tileIsDeepBlue = smoothstep(0.04, 0.16, chromaBlue) * (1.0 - smoothstep(1.2, 4.5, adjElev));
        float tileIsTealCanal = smoothstep(0.03, 0.11, min(leonidaBaseCol.g, leonidaBaseCol.b) - leonidaBaseCol.r) * (1.0 - smoothstep(0.8, 3.2, adjElev));
        float elevWaterMask = 1.0 - smoothstep(-0.35, 0.65, adjElev);
        float waterFactor = clamp(max(elevWaterMask, max(tileIsDeepBlue, tileIsTealCanal * 0.85)), 0.0, 1.0);
        if (uHasTileTex < 0.5 || outsideGrid > 0.002) {
          waterFactor = max(waterFactor, smoothstep(0.0, 0.015, outsideGrid));
          if (uHasTileTex < 0.5) {
            waterFactor = 1.0 - smoothstep(-0.35, 0.65, adjElev);
          }
        }

        vec2 pMeters = vWorldPos3.xz;
        float gridEdgeDist = min(
          min(gtadbXY.x - uTileGridBounds.x, uTileGridBounds.y - gtadbXY.x),
          min(gtadbXY.y - uTileGridBounds.z, uTileGridBounds.w - gtadbXY.y)
        );
        float outerOceanFade = clamp(
          max(
            smoothstep(2100.0, 140.0, gridEdgeDist) * smoothstep(0.55, 0.95, waterFactor),
            smoothstep(0.0, 0.015, outsideGrid)
          ),
          0.0,
          1.0
        );

        float waterDepth = max(0.0, -adjElev);
        float depthFactor = mix(clamp(waterDepth / 44.0, 0.0, 1.0), 1.0, outerOceanFade);

        // Clean static ocean bathymetry & coastal sandbar reef detail (no water movement)
        float w1 = lFbm(pMeters * 0.014);
        float w2 = lFbm(pMeters * 0.046);
        float reefCaustics = lFbm(pMeters * 0.095);
        float reefPatch = smoothstep(0.42, 0.78, lFbm(pMeters * 0.0042 + vec2(3.7, 9.1)));

        // Day tropical seafoam turquoise -> cerulean -> Atlantic navy
        vec3 dayShallow = mix(vec3(0.18, 0.80, 0.76), vec3(0.30, 0.90, 0.84), reefPatch * 0.65 + reefCaustics * 0.25);
        vec3 dayMidShelf = mix(vec3(0.06, 0.50, 0.74), vec3(0.09, 0.62, 0.78), w1 * 0.45);
        vec3 dayDeepNavy = vec3(0.03, 0.14, 0.33);
        vec3 dayWaterCol = mix(dayShallow, dayMidShelf, smoothstep(0.02, 0.26, depthFactor));
        dayWaterCol = mix(dayWaterCol, dayDeepNavy, smoothstep(0.22, 0.82, depthFactor));

        // Night satellite ocean: calm deep midnight navy + subtle reef teal
        vec3 nightShallow = mix(vec3(0.04, 0.26, 0.35), vec3(0.07, 0.38, 0.46), reefCaustics * 0.38);
        vec3 nightMidShelf = vec3(0.03, 0.15, 0.29);
        vec3 nightDeepNavy = vec3(0.015, 0.052, 0.135);
        vec3 nightWaterCol = mix(nightShallow, nightMidShelf, smoothstep(0.03, 0.28, depthFactor));
        nightWaterCol = mix(nightWaterCol, nightDeepNavy, smoothstep(0.22, 0.80, depthFactor));

        vec3 deepOceanBase = mix(dayDeepNavy, nightDeepNavy, uIsDark);
        vec3 waterFinal = mix(mix(dayWaterCol, nightWaterCol, uIsDark), deepOceanBase, outerOceanFade);

        // Preserve sharp harbor piers & dock silhouettes in shallow coastal water
        if (uHasTileTex > 0.5) {
          float harborBlend = (1.0 - smoothstep(0.4, 5.5, waterDepth)) * 0.34 * (1.0 - outerOceanFade);
          vec3 orthoWater = mix(leonidaBaseCol, leonidaBaseCol * vec3(0.26, 0.40, 0.60), uIsDark);
          waterFinal = mix(waterFinal, orthoWater, harborBlend);
        }

        // Crisp static shoreline surf edge along beaches, keys, and seawalls
        float shoreWavePhase = sin(waterDepth * 3.8 + w2 * 3.5);
        float foamLine = smoothstep(2.2, 0.12, waterDepth) * smoothstep(0.48, 0.92, shoreWavePhase * 0.5 + 0.5);
        foamLine *= (0.60 + 0.40 * shelfMask) * (1.0 - outerOceanFade);
        vec3 foamCol = mix(vec3(0.92, 0.98, 1.0), vec3(0.42, 0.68, 0.82), uIsDark);
        waterFinal = mix(waterFinal, foamCol, foamLine * (uUltraWater > 0.5 ? 0.56 : 0.28));

        // Crisp Natural HD Satellite Terrain (preserves real tile streets, runways, rooftops & foliage)
        vec3 landCol = leonidaBaseCol;
        if (uHasTileTex < 0.5) {
          float biomeN = lFbm(pMeters * 0.0022);
          vec3 beach = vec3(0.48, 0.43, 0.33);
          vec3 savanna = mix(vec3(0.11, 0.24, 0.13), vec3(0.16, 0.30, 0.15), biomeN);
          vec3 highland = mix(vec3(0.16, 0.20, 0.15), vec3(0.28, 0.26, 0.23), slopeAmt);
          landCol = mix(beach, savanna, smoothstep(0.4, 3.2, adjElev));
          landCol = mix(landCol, highland, smoothstep(14.0, 58.0, adjElev));
        } else if (uUltraLand > 0.5) {
          float tileLum = dot(landCol, vec3(0.299, 0.587, 0.114));
          float greenDiff = landCol.g - max(landCol.r, landCol.b);
          float isVeg = smoothstep(0.015, 0.085, greenDiff);
          float isBeach = (1.0 - smoothstep(0.2, 4.4, adjElev)) * (1.0 - waterFactor) * smoothstep(0.50, 0.80, tileLum) * (1.0 - isVeg);

          if (uComicStyle > 0.5) {
            // Optional stylized Comic vector tinting when user enables Comic Book Ink
            float isStreetCut = smoothstep(0.76, 0.94, tileLum) * (1.0 - isVeg) * (1.0 - isBeach);
            float canopyMacro = lFbm(pMeters * 0.014);
            vec3 vegRich = mix(vec3(0.09, 0.22, 0.11), vec3(0.16, 0.31, 0.15), canopyMacro * 0.72);
            landCol = mix(landCol * 0.55, vegRich, isVeg * 0.78);

            vec3 crispBlockTone = mix(vec3(0.26, 0.29, 0.33), vec3(0.38, 0.41, 0.45), smoothstep(0.32, 0.72, tileLum));
            vec3 darkAsphaltCut = vec3(0.15, 0.17, 0.21);
            float urbanNeutral = (1.0 - isVeg) * (1.0 - isBeach);
            vec3 vectorUrban = mix(crispBlockTone, darkAsphaltCut, isStreetCut * 0.76);
            landCol = mix(landCol * 0.72, vectorUrban, urbanNeutral * 0.68);
          } else {
            // Natural HD Satellite: preserve genuine road/block detail with subtle photographic clarity
            vec3 crispCurve = smoothstep(vec3(0.02), vec3(0.98), landCol);
            landCol = mix(landCol, crispCurve, 0.22);

            float canopyMacro = lFbm(pMeters * 0.014);
            vec3 richCanopy = landCol * mix(0.88, 1.08, canopyMacro) + vec3(-0.01, 0.025, -0.01);
            landCol = mix(landCol, clamp(richCanopy, 0.0, 1.0), isVeg * 0.38);
          }

          // Crisp sunlit ivory sand along coastal beaches & Keys
          vec3 sandTone = mix(vec3(0.62, 0.55, 0.42), landCol, 0.45);
          landCol = mix(landCol, sandTone, isBeach * 0.58);
        }

        if (uUltraLand > 0.5) {
          float microDetail = lFbm(pMeters * 0.065);
          // Subtle coastline shoreline blend separating land from ocean shelf
          float coastRim = (1.0 - waterFactor) * (1.0 - smoothstep(0.25, 2.0, adjElev));
          landCol = mix(landCol, mix(vec3(0.62, 0.57, 0.48), vec3(0.20, 0.30, 0.42), uIsDark), coastRim * 0.28);

          // Rocky limestone ridges on steep Mt. Kalaga escarpments
          float rockMask = smoothstep(0.22, 0.56, slopeAmt) * smoothstep(10.0, 36.0, adjElev);
          vec3 cliffTone = mix(vec3(0.35, 0.34, 0.31), vec3(0.50, 0.48, 0.44), microDetail);
          landCol = mix(landCol, cliffTone, rockMask * 0.46);

          landCol *= mix(0.98, 1.03, microDetail);
        }

        // Night satellite drone grading: preserve clear street/block contrast in deep nocturnal slate
        vec3 nightLandCol = mix(
          vec3(
            dot(landCol, vec3(0.36, 0.48, 0.16)) * 0.34,
            dot(landCol, vec3(0.20, 0.56, 0.24)) * 0.38,
            dot(landCol, vec3(0.14, 0.32, 0.54)) * 0.50
          ) + landCol * 0.24,
          landCol * vec3(0.34, 0.38, 0.46),
          1.0 - uComicStyle
        );
        landCol = mix(landCol, nightLandCol, uIsDark);

        // Crisp topographic contour ink lines when Comic mode is enabled
        if (uComicStyle > 0.5 && waterFactor < 0.35) {
          float contourMod = abs(fract(adjElev / 12.0) - 0.5);
          float contourLine = 1.0 - smoothstep(0.0, 0.045, contourMod);
          float fadeDist = 1.0 - smoothstep(3200.0, 12000.0, length(pMeters - uCamTargetWorld));
          landCol = mix(landCol, landCol * (uIsDark > 0.5 ? 0.65 : 0.78), contourLine * 0.20 * fadeDist);
        }

        // Optional Focus Clarity soft desaturation so POI pins and highways pop effortlessly
        vec3 combinedCol = mix(landCol, waterFinal, waterFactor);
        if (uFocusMode > 0.5) {
          float lum = dot(combinedCol, vec3(0.299, 0.587, 0.114));
          vec3 muted = mix(vec3(lum), combinedCol, 0.46);
          vec3 focusTint = mix(vec3(0.88, 0.91, 0.95), vec3(0.06, 0.09, 0.15), uIsDark);
          combinedCol = mix(muted, focusTint, 0.26);
        }

        if (uIllustratedMode > 0.5) {
          // Preserve the clean illustrated map artwork faithfully across Day & Night modes
          vec3 illOceanEdgeDay = vec3(0.0024, 0.155, 0.226);
          vec3 illOceanEdgeNight = vec3(0.0036, 0.038, 0.088);
          float illEdgeMix = mix(smoothstep(0.002, 0.024, clamp(min(min(tileUv.x, 1.0 - tileUv.x), min(tileUv.y, 1.0 - tileUv.y)), 0.0, 1.0)), illustratedBorderBlend, smoothstep(0.35, 0.85, waterFactor));
          vec3 dayIllCol = mix(illOceanEdgeDay, leonidaBaseCol, illEdgeMix);

          // Night grading preserves sharp road lines and island contours in deep twilight teal
          float illLum = dot(dayIllCol, vec3(0.299, 0.587, 0.114));
          float isBrightRoad = smoothstep(0.46, 0.82, illLum) * (1.0 - waterFactor * 0.65);
          vec3 nightIllCol = dayIllCol * mix(vec3(0.24, 0.31, 0.42), vec3(0.55, 0.64, 0.78), isBrightRoad);
          nightIllCol = mix(illOceanEdgeNight, nightIllCol, illEdgeMix);

          combinedCol = mix(dayIllCol, nightIllCol, uIsDark);
          if (uFocusMode > 0.5) {
            float fLum = dot(combinedCol, vec3(0.299, 0.587, 0.114));
            vec3 muted = mix(vec3(fLum), combinedCol, 0.46);
            vec3 focusTint = mix(vec3(0.88, 0.91, 0.95), vec3(0.06, 0.09, 0.15), uIsDark);
            combinedCol = mix(muted, focusTint, 0.26);
          }
          combinedCol *= mix(vAo, 1.0, waterFactor);
          diffuseColor.rgb = combinedCol;
        } else {
          // Subtle topographic valley ambient occlusion on land
          combinedCol *= mix(vAo, 1.0, waterFactor);
          diffuseColor.rgb = combinedCol;
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float waterRough = uIllustratedMode > 0.5
          ? 0.48
          : mix(0.28, 0.48, clamp(foamLine * 1.4, 0.0, 1.0));
        waterRough = mix(waterRough, 0.34, outerOceanFade);
        float landRough = uIllustratedMode > 0.5
          ? 0.88
          : mix(0.86, 0.70, clamp(slopeAmt, 0.0, 1.0));
        roughnessFactor = mix(landRough, waterRough, waterFactor);
        `
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `
        #include <metalnessmap_fragment>
        metalnessFactor = uIllustratedMode > 0.5
          ? 0.03
          : mix(0.02, mix(0.08, 0.06, outerOceanFade), waterFactor);
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        #include <normal_fragment_maps>
        float waterDetailFade = (1.0 - smoothstep(1600.0, 5600.0, uViewRadius)) * (1.0 - outerOceanFade);
        if (uIllustratedMode < 0.5 && waterFactor > 0.05 && uUltraWater > 0.5 && waterDetailFade > 0.01) {
          // Static multi-scale sea-surface micro-normals (no water movement or periodic stripes)
          vec2 wUvA = pMeters * 0.032;
          vec2 wUvB = vec2(pMeters.x * 0.72 - pMeters.y * 0.69, pMeters.x * 0.69 + pMeters.y * 0.72) * 0.068;
          float eps = 0.25;
          float gx = (lNoise(wUvA + vec2(eps, 0.0)) - lNoise(wUvA - vec2(eps, 0.0))) * 0.085
                   + (lNoise(wUvB + vec2(eps, 0.0)) - lNoise(wUvB - vec2(eps, 0.0))) * 0.055;
          float gz = (lNoise(wUvA + vec2(0.0, eps)) - lNoise(wUvA - vec2(0.0, eps))) * 0.085
                   + (lNoise(wUvB + vec2(0.0, eps)) - lNoise(wUvB - vec2(0.0, eps))) * 0.055;
          vec3 waveWorldPerturb = normalize(vec3(gx, 1.0, gz));
          vec3 viewPerturb = normalize((viewMatrix * vec4(waveWorldPerturb, 0.0)).xyz);
          normal = normalize(mix(normal, viewPerturb, waterFactor * 0.45 * waterDetailFade));
        } else if (uIllustratedMode < 0.5 && waterFactor < 0.6 && uUltraLand > 0.5) {
          float detailX = (lNoise(pMeters * 0.18 + vec2(0.5, 0.0)) - lNoise(pMeters * 0.18 - vec2(0.5, 0.0))) * 0.22;
          float detailZ = (lNoise(pMeters * 0.18 + vec2(0.0, 0.5)) - lNoise(pMeters * 0.18 - vec2(0.0, 0.5))) * 0.22;
          vec3 landPerturb = normalize((viewMatrix * vec4(detailX, 1.0, detailZ, 0.0)).xyz);
          normal = normalize(mix(normal, landPerturb, (1.0 - waterFactor) * 0.28));
        }
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        if (uIsDark > 0.5) {
          // Night satellite drone urban arterial glow & coastal moonlight bioluminescence
          float urbanLuminance = dot(leonidaBaseCol, vec3(0.35, 0.45, 0.20));
          float urbanStreetGlow = (1.0 - waterFactor)
            * smoothstep(0.34, 0.72, urbanLuminance)
            * smoothstep(0.0, 12.0, adjElev + 2.0)
            * (1.0 - smoothstep(28.0, 85.0, adjElev));
          float lightClusters = smoothstep(0.46, 0.82, lNoise(pMeters * 0.038));
          vec3 cityEmissive = mix(vec3(1.0, 0.64, 0.28), vec3(0.96, 0.34, 0.76), lNoise(pMeters * 0.011));
          totalEmissiveRadiance += cityEmissive * urbanStreetGlow * (uIllustratedMode > 0.5 ? 0.08 : (0.14 + 0.28 * lightClusters));

          if (uIllustratedMode < 0.5) {
            // Subtle coastal reef moonlight & surf glow at night
            totalEmissiveRadiance += vec3(0.06, 0.36, 0.44) * waterFactor * foamLine * 0.22;
          }
        }
        `
      );
  };

  return { material, tileUniforms };
}

/**
 * Endless deep-ocean PBR skirt extending beyond the GTADB tile grid bounds so wide
 * regional cameras never expose a rectangular map-edge seam against the sky dome.
 */
export function createOceanSkirtMesh(
  shared: LeonidaSharedShaderUniforms
): {
  mesh: THREE.Mesh;
  dispose: () => void;
} {
  const geo = new THREE.PlaneGeometry(110000, 110000, 1, 1);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.06,
    envMapIntensity: 0.72,
    depthWrite: false,
    dithering: true,
  });

  mat.customProgramCacheKey = () => 'leonida-ocean-skirt-v4';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIsDark = shared.uIsDark;
    shader.uniforms.uIllustratedMode = shared.uIllustratedMode;
    shader.uniforms.uFocusMode = shared.uFocusMode;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uIsDark;
        uniform float uIllustratedMode;
        uniform float uFocusMode;
        `
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec3 dayDeep = mix(vec3(0.03, 0.14, 0.33), vec3(0.0024, 0.155, 0.226), uIllustratedMode);
        vec3 nightDeep = mix(vec3(0.015, 0.052, 0.135), vec3(0.0036, 0.038, 0.088), uIllustratedMode);
        vec3 oceanCol = mix(dayDeep, nightDeep, uIsDark);
        if (uFocusMode > 0.5) {
          float oLum = dot(oceanCol, vec3(0.299, 0.587, 0.114));
          vec3 muted = mix(vec3(oLum), oceanCol, 0.46);
          vec3 focusTint = mix(vec3(0.88, 0.91, 0.95), vec3(0.06, 0.09, 0.15), uIsDark);
          oceanCol = mix(muted, focusTint, 0.26);
        }
        diffuseColor.rgb = oceanCol;
        `
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -18, 0);
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;

  return {
    mesh,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Creates a PBR MeshStandardMaterial for 3D extruded buildings with procedural
 * architectural glass curtain-wall window bands (and warm/neon Vice City lit
 * windows in Night satellite drone mode).
 */
export function createBuildingPbrMaterial(
  shared: LeonidaSharedShaderUniforms
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.44,
    metalness: 0.22,
    envMapIntensity: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  material.customProgramCacheKey = () => 'leonida-buildings-pbr-v1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uIsDark = shared.uIsDark;
    shader.uniforms.uFocusMode = shared.uFocusMode;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vBldgWorldPos;
        varying vec3 vBldgWorldNormal;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vBldgWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vBldgWorldNormal = normalize(mat3(modelMatrix) * normal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uIsDark;
        uniform float uFocusMode;
        varying vec3 vBldgWorldPos;
        varying vec3 vBldgWorldNormal;

        float bHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float isWall = 1.0 - smoothstep(0.55, 0.92, abs(vBldgWorldNormal.y));
        float floorIdx = floor(vBldgWorldPos.y / 3.8);
        float floorBand = smoothstep(0.18, 0.34, fract(vBldgWorldPos.y / 3.8))
                        * (1.0 - smoothstep(0.76, 0.90, fract(vBldgWorldPos.y / 3.8)));
        float uCoord = abs(vBldgWorldNormal.x) > abs(vBldgWorldNormal.z)
          ? vBldgWorldPos.z
          : vBldgWorldPos.x;
        float colIdx = floor(uCoord / 3.6);
        float colBand = smoothstep(0.16, 0.30, fract(uCoord / 3.6))
                      * (1.0 - smoothstep(0.76, 0.88, fract(uCoord / 3.6)));
        float windowPane = isWall * floorBand * colBand;

        vec3 glassDay = mix(diffuseColor.rgb, vec3(0.42, 0.62, 0.78), 0.56);
        vec3 glassNight = mix(diffuseColor.rgb * 0.42, vec3(0.08, 0.14, 0.24), 0.65);
        vec3 baseTint = mix(diffuseColor.rgb, diffuseColor.rgb * 0.38, uIsDark);
        diffuseColor.rgb = mix(baseTint, mix(glassDay, glassNight, uIsDark), windowPane);

        if (uFocusMode > 0.5) {
          float bLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(bLum), 0.45);
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(0.58, 0.16, windowPane);
        `
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `
        #include <metalnessmap_fragment>
        metalnessFactor = mix(0.10, 0.52, windowPane);
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        if (uIsDark > 0.5 && windowPane > 0.1) {
          float seed = bHash(vec2(colIdx + floor(vBldgWorldPos.x * 0.05), floorIdx + floor(vBldgWorldPos.z * 0.05)));
          float litOn = step(0.46, seed);
          vec3 winGlow = seed > 0.86
            ? vec3(0.98, 0.38, 0.78)
            : (seed > 0.72 ? vec3(0.28, 0.86, 1.0) : vec3(1.0, 0.80, 0.48));
          totalEmissiveRadiance += winGlow * windowPane * litOn * (uFocusMode > 0.5 ? 0.28 : 0.75);
        }
        `
      );
  };

  return material;
}

/**
 * Custom ShaderMaterial for stylized & night-illuminated 3D road cores across 8 tiers.
 */
export function createRoadCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uCoreColor: { value: new THREE.Vector4(0.95, 0.96, 0.98, 1) },
      uAccentColor: { value: new THREE.Vector4(0.95, 0.96, 0.98, 1) },
      uPattern: { value: 0 },
      uComicStyle: { value: 1 },
      uAlphaMult: { value: 1 },
      uIsDark: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aRoadUv;
      varying vec2 vRoadUv;
      void main() {
        vRoadUv = aRoadUv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec4 uCoreColor;
      uniform vec4 uAccentColor;
      uniform float uPattern;
      uniform float uComicStyle;
      uniform float uAlphaMult;
      uniform float uIsDark;
      varying vec2 vRoadUv;

      void main() {
        vec4 col = uCoreColor;
        float across = abs(vRoadUv.y);
        float along = vRoadUv.x;

        if (uPattern < 0.5) {
          // 0 = major / local inked road
          float centerLine = 1.0 - smoothstep(0.05, 0.13, across);
          col.rgb = mix(col.rgb, uAccentColor.rgb, centerLine * (uComicStyle > 0.5 ? 0.55 : 0.35));
          if (uIsDark > 0.5) {
            float lampPulse = smoothstep(0.25, 0.85, sin(along * 0.085) * 0.5 + 0.5);
            col.rgb += vec3(0.14, 0.09, 0.04) * lampPulse * (1.0 - across * 0.5);
          }
        } else if (uPattern < 1.5) {
          // 1 = highway expressway center lane stripe
          float dash = step(0.45, fract(along * 0.045));
          float centerLine = (1.0 - smoothstep(0.05, 0.13, across)) * dash;
          float shoulder = smoothstep(0.84, 0.94, across);
          col.rgb = mix(col.rgb, uAccentColor.rgb, max(centerLine * 0.82, shoulder * 0.28));
          if (uIsDark > 0.5) {
            float lampPulse = smoothstep(0.25, 0.85, sin(along * 0.085) * 0.5 + 0.5);
            col.rgb += vec3(0.18, 0.11, 0.05) * lampPulse * (1.0 - across * 0.5);
          }
        } else if (uPattern < 2.5) {
          // 2 = MetroBus dashed gold transit blocks
          float edgeBand = smoothstep(0.70, 0.90, across);
          float chevron = smoothstep(0.62, 0.82, fract(along * 0.032 - across * 0.45));
          col.rgb = mix(col.rgb, uAccentColor.rgb, max(edgeBand * 0.65, chevron * 0.38));
        } else if (uPattern < 3.5) {
          // 3 = backcountry trail dotted ticks
          float dotMask = smoothstep(0.38, 0.72, fract(along * 0.11));
          col.rgb = mix(col.rgb, uAccentColor.rgb, dotMask * 0.45);
          col.a *= mix(0.65, 1.0, dotMask);
        } else if (uPattern < 4.5) {
          // 4 = rail / metro sleeper cross-ties + rail steel edges
          float tie = step(0.48, fract(along * 0.095));
          float railEdge = smoothstep(0.55, 0.78, across);
          col.rgb = mix(col.rgb, uAccentColor.rgb, max(tie * 0.75, railEdge * 0.9));
        } else if (uPattern < 5.5) {
          // 5 = maritime waterway dashed shipping wake (subtle, translucent)
          float wake = step(0.48, fract(along * 0.028));
          float centerStrip = 1.0 - smoothstep(0.28, 0.72, across);
          col.rgb = mix(col.rgb, uAccentColor.rgb, wake * 0.35);
          col.a *= wake * centerStrip * 0.42;
        } else {
          // 6 = airport runway white centerline dashes
          float centerDash = (1.0 - smoothstep(0.05, 0.11, across)) * step(0.45, fract(along * 0.03));
          float edgeStripe = smoothstep(0.80, 0.93, across);
          col.rgb = mix(col.rgb, uAccentColor.rgb, max(centerDash * 0.9, edgeStripe * 0.7));
        }

        gl_FragColor = vec4(col.rgb, col.a * uAlphaMult);
      }
    `,
  });
}
