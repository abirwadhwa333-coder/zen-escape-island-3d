export const OCEAN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uWaveScale;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vWaveHeight;

  float oceanHeight(vec2 p) {
    float h = 0.0;
    h += sin(p.x * 0.18 + uTime * 0.9) * 0.22;
    h += sin(p.y * 0.23 - uTime * 0.7) * 0.18;
    h += sin((p.x + p.y) * 0.11 + uTime * 0.5) * 0.25;
    h += sin((p.x - p.y) * 0.31 + uTime * 1.3) * 0.08;
    return h * uWaveScale;
  }

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float h = oceanHeight(world.xz);
    world.y += h;

    float e = 0.6;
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

  void main() {
    vec3 viewDir = normalize(uCameraPos - vWorldPos);
    vec3 n = normalize(vNormalW);
    n.x += sin(vWorldPos.x * 0.9 + uTime * 1.7) * 0.035;
    n.z += cos(vWorldPos.z * 0.8 - uTime * 1.3) * 0.035;
    n = normalize(n);

    vec3 color;

    if (gl_FrontFacing) {
      float ndv = max(dot(n, viewDir), 0.0);
      float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
      vec3 reflDir = reflect(-viewDir, n);
      vec3 skyRefl = mix(uHorizonColor, uTopColor, pow(clamp(reflDir.y, 0.0, 1.0), 0.5));
      float depthMix = clamp(0.48 + vWaveHeight * 0.75, 0.0, 1.0);
      vec3 waterCol = mix(uDeepColor, uShallowColor, depthMix);
      color = mix(waterCol, skyRefl, fresnel);

      vec3 hVec = normalize(normalize(uSunDirection) + viewDir);
      float ndh = max(dot(n, hVec), 0.0);
      float spec = pow(ndh, 240.0) * 3.4 + pow(ndh, 28.0) * 0.3;
      color += uSunColor * spec;

      float foamNoise = fbm21(vWorldPos.xz * 0.85 + vec2(uTime * 0.14, -uTime * 0.09));
      float foam = smoothstep(0.62, 0.82, foamNoise + vWaveHeight * 0.7);
      foam *= smoothstep(-0.05, 0.35, vWaveHeight) * 0.5;
      color = mix(color, uFoamColor, foam * 0.35);
    } else {
      vec3 fromBelow = normalize(vWorldPos - uCameraPos);
      float snell = pow(max(fromBelow.y, 0.0), 7.0);
      float ripple = fbm21(vWorldPos.xz * 0.55 + vec2(uTime * 0.22, uTime * 0.12));
      vec3 under = mix(uDeepColor * 0.6, uShallowColor * 1.35, 0.3 + 0.4 * ripple);
      under += uSunColor * pow(snell, 1.8) * 1.8;
      under += vec3(0.62, 0.96, 0.92) * smoothstep(0.55, 0.82, ripple) * 0.28;
      color = under;
    }

    float dist = length(uCameraPos - vWorldPos);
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
    vec3 refl = mix(uHorizonColor, uSunColor, 0.15);
    vec3 col = mix(uDeepColor * 0.9, uShallowColor, 0.35 + 0.35 * ripple);
    col = mix(col, refl, fresnel * 0.75);

    vec3 hVec = normalize(normalize(uSunDirection) + viewDir);
    col += uSunColor * pow(max(dot(n, hVec), 0.0), 160.0) * 2.4;

    float caustic = pow(
      max(
        sin(vWorldPos.x * 4.5 + ripple * 5.0 + uTime) *
          sin(vWorldPos.z * 4.2 - ripple * 4.0 - uTime * 0.8),
        0.0
      ),
      4.0
    );
    col += vec3(0.55, 0.95, 0.86) * caustic * 0.25;

    float edge = smoothstep(0.5, 0.42, length(vUv - 0.5));
    float alpha = mix(0.48, 0.9, fresnel) * edge;

    gl_FragColor = vec4(col, alpha);
  }
`;
