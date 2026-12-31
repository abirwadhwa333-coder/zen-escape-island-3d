export const OCEAN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uWaveScale;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vWaveHeight;

  float oceanHeight(vec2 p) {
    float h = 0.0;
    h += sin(p.x * 0.08 + uTime * 0.42) * 0.34;
    h += sin(p.y * 0.11 - uTime * 0.36) * 0.28;
    h += sin((p.x * 0.55 + p.y * 0.8) * 0.18 + uTime * 0.76) * 0.15;
    h += sin((p.x * 0.72 - p.y * 0.45) * 0.31 - uTime * 1.05) * 0.075;
    return h * uWaveScale;
  }

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float h = oceanHeight(world.xz);
    world.y += h;

    float e = 1.1;
    float hx = oceanHeight(world.xz + vec2(e, 0.0));
    float hz = oceanHeight(world.xz + vec2(0.0, e));
    vNormalW = normalize(vec3(h - hx, e, h - hz));

    vWorldPos = world.xyz;
    vWaveHeight = h;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const OCEAN_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uTopColor;
  uniform vec3 uFoamColor;
  uniform vec3 uFogColor;
  uniform vec3 uCameraPos;
  uniform float uTime;
  uniform sampler2D uRipples;
  uniform sampler2D uPanorama;
  uniform float uSkyScale;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vWaveHeight;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise21(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm21(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amplitude * noise21(p);
      p = p * 2.03 + vec2(13.7, 7.1);
      amplitude *= 0.5;
    }
    return value;
  }

  float microHeight(vec2 q) {
    float h = 0.0;
    h += sin(q.x * 0.52 + q.y * 0.21 + uTime * 1.05) * 0.055;
    h += sin(q.x * -0.46 + q.y * 0.74 - uTime * 0.88) * 0.04;
    h += sin(q.x * 1.35 + q.y * 0.62 + uTime * 1.65) * 0.018;
    h += sin(q.x * -0.95 + q.y * 1.55 - uTime * 1.35) * 0.011;
    return h;
  }

  void main() {
    vec3 viewDir = normalize(uCameraPos - vWorldPos);
    vec3 n = normalize(vNormalW);
    vec2 p = vWorldPos.xz;

    float dist = length(uCameraPos - vWorldPos);
    float detailFade = 1.0 / (1.0 + dist * 0.008);
    float e = 0.28;
    float micro0 = microHeight(p);
    float microX = microHeight(p + vec2(e, 0.0));
    float microZ = microHeight(p + vec2(0.0, e));
    n = normalize(n + vec3((micro0 - microX) * 4.8, 0.0, (micro0 - microZ) * 4.8) * detailFade);

    // Break up the fine ripples with a second, slower noise layer.
    float patchNoise = fbm21(p * 0.24 + vec2(uTime * 0.035, -uTime * 0.028));
    n.x += (patchNoise - 0.5) * 0.07 * detailFade;
    n.z += (fbm21(p * 0.31 + vec2(-uTime * 0.03, uTime * 0.04)) - 0.5) * 0.07 * detailFade;
    n = normalize(n);

    vec2 drift = vec2(uTime * 0.009, -uTime * 0.017);
    vec2 fine = texture2D(uRipples, p * 0.053 + drift).xy + texture2D(uRipples, p.yx * 0.135 - drift).yx - 1.0;
    n = normalize(n + vec3(fine.x, 0.0, fine.y) * 0.38 * detailFade);
    float islandRadius = length(p / vec2(34.0, 29.0)) + (patchNoise-0.5)*0.14;
    float shallow = 1.0 - smoothstep(0.95, 1.7, islandRadius);
    vec3 color;

    if (gl_FrontFacing) {
      float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
      float fresnel = 0.025 + 0.975 * pow(1.0 - ndv, 5.0);
      vec3 reflDir = reflect(-viewDir, n);
      float skyLift = clamp(reflDir.y, 0.0, 1.0);
      vec3 skyRefl = mix(uHorizonColor, uTopColor, pow(skyLift, 0.46));
      vec2 envUV = vec2(atan(reflDir.z, reflDir.x)*0.159155+0.5, asin(skyLift)*0.31831+0.5);
      vec3 photo = min(texture2D(uPanorama, envUV).rgb * uSkyScale, vec3(2.4));
      skyRefl = mix(skyRefl, photo * vec3(1.05,0.9,0.82), smoothstep(0.0,0.25,uSunDirection.y)*0.74);
      float sunMirror = pow(max(dot(reflDir, normalize(uSunDirection)), 0.0), 280.0);
      skyRefl += uSunColor * sunMirror * (reflDir.y > 0.0 ? 0.5 : 0.0);

      vec3 body = mix(uDeepColor * 1.12, uShallowColor * 1.05, clamp(shallow * 0.86 + 0.04, 0.0, 1.0));
      body += uShallowColor * smoothstep(0.18, 0.55, vWaveHeight) * 0.12;
      color = mix(body, skyRefl, clamp(fresnel * mix(0.72, 0.9, shallow) + 0.02, 0.0, 0.9));

      vec3 hVec = normalize(normalize(uSunDirection) + viewDir);
      float ndh = max(dot(n, hVec), 0.0);
      float spec = pow(ndh, 420.0) * 1.75 + pow(ndh, 68.0) * 0.1;
      color += uSunColor * spec;

      // Soft, broken shoreline foam around the island instead of hard rings.
      float shoreBand = smoothstep(1.04, 0.93, islandRadius) * smoothstep(0.84, 0.935, islandRadius);
      float foamNoise = fbm21(p * 0.72 + vec2(uTime * 0.12, -uTime * 0.09));
      float foamNoiseFine = noise21(p * 3.4 + vec2(uTime * 0.35, uTime * 0.22));
      float shoreFoam = shoreBand * smoothstep(0.34, 0.7, foamNoise * 0.75 + foamNoiseFine * 0.32);
      float crestFoam = smoothstep(0.75, 0.96, foamNoise + foamNoiseFine * 0.25) * 0.045;
      color = mix(color, uFoamColor, clamp(shoreFoam * 0.62 + crestFoam, 0.0, 0.7));

      // Aerial perspective toward the horizon.
      float horizonFog = 1.0 - exp(-dist * 0.0017);
      color = mix(color, uHorizonColor, horizonFog * 0.22);
    } else {
      // Underside of the surface: Snell's window and total internal reflection.
      vec3 fromBelow = normalize(vWorldPos - uCameraPos);
      float up = clamp(fromBelow.y, 0.0, 1.0);
      float ripple = fbm21(p * 0.62 + vec2(uTime * 0.2, uTime * 0.12));
      float window = smoothstep(0.24, 0.78, up + (ripple - 0.5) * 0.22);
      vec3 under = mix(uDeepColor * 0.38, uShallowColor * 0.82, 0.22 + ripple * 0.35);
      under += vec3(0.55, 0.92, 0.96) * window * 1.05;
      under += uSunColor * pow(up, 14.0) * 0.85;
      under += uFoamColor * smoothstep(0.68, 0.9, ripple) * window * 0.25;
      color = under;
    }

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const LAGOON_VERTEX = /* glsl */ `
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec2 vUv;

  float lagoonHeight(vec2 p) {
    return sin(p.x * 1.6 + uTime * 1.2) * 0.018 + sin(p.y * 1.9 - uTime * 1.0) * 0.014;
  }

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    float h = lagoonHeight(world.xz);
    world.y += h;

    float e = 0.08;
    float hx = lagoonHeight(world.xz + vec2(e, 0.0));
    float hz = lagoonHeight(world.xz + vec2(0.0, e));
    vNormalW = normalize(vec3(h - hx, e, h - hz));

    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const LAGOON_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uTopColor;
  uniform vec3 uCameraPos;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise21(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm21(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 3; i++) {
      value += amplitude * noise21(p);
      p = p * 2.03 + vec2(11.3, 5.9);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 viewDir = normalize(uCameraPos - vWorldPos);
    vec3 n = normalize(vNormalW);
    float ripple = fbm21(vWorldPos.xz * 2.2 + vec2(uTime * 0.25, -uTime * 0.18));
    n.x += (ripple - 0.5) * 0.25;
    n.z += (fbm21(vWorldPos.xz * 2.0 + vec2(-uTime * 0.2, uTime * 0.15)) - 0.5) * 0.25;
    n = normalize(n);

    float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 4.0);
    vec3 refl = mix(uHorizonColor, uTopColor, 0.35);
    vec3 col = mix(uDeepColor * 0.62, uShallowColor * 1.05, 0.3 + 0.35 * ripple);
    col = mix(col, refl, fresnel * 0.72);

    vec3 hVec = normalize(normalize(uSunDirection) + viewDir);
    col += uSunColor * pow(max(dot(n, hVec), 0.0), 220.0) * 1.9;

    float caustic = pow(
      max(
        sin(vWorldPos.x * 4.5 + ripple * 5.0 + uTime) *
          sin(vWorldPos.z * 4.2 - ripple * 4.0 - uTime * 0.8),
        0.0
      ),
      4.0
    );
    col += vec3(0.55, 0.95, 0.86) * caustic * 0.32;

    float edge = smoothstep(0.5, 0.42, length(vUv - 0.5));
    float alpha = mix(0.24, 0.68, fresnel) * edge;

    gl_FragColor = vec4(col, alpha);
  }
`;
