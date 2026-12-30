export const WATERFALL_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 p = position;
    float arc = sin(uv.y * 3.14159265);
    p.z += arc * 0.42;
    p.x += sin(uv.y * 2.4 + uv.x * 3.1) * 0.045;
    p.y += sin(uv.x * 10.0 + uTime * 2.2) * 0.022;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const STREAM_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += sin(uv.y * 10.0 + uv.x * 5.0 + uTime * 2.2) * 0.02;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const SPLASH_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SPLASH_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;

  varying vec2 vUv;

  float ring(vec2 p, float phase) {
    float d = length(p);
    float r = fract(uTime * 0.28 + phase);
    float band = smoothstep(0.055, 0.0, abs(d - r * 0.46));
    return band * (1.0 - r);
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.0, 0.7);
    float a = ring(p, 0.0) + ring(p, 0.34) + ring(p, 0.67);
    float edge = smoothstep(0.5, 0.38, length(p));
    gl_FragColor = vec4(vec3(0.92, 0.98, 1.0), a * edge * uOpacity);
  }
`;

export const WATERFALL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uFoamColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vWorldPos;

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
      p = p * 2.03 + vec2(7.3, 3.1);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv;

    // Stretch a coherent noise field vertically to read as fast-moving ribbons
    // of water and torn foam, rather than a uniform white sheet.
    vec2 flow = vec2(
      uv.x * 9.0 + sin(uv.y * 6.0 + uTime * 1.3) * 0.18,
      uv.y * 2.1 + uTime * 2.5
    );
    float broad = fbm21(flow * 0.55 + vec2(0.0, uTime * 0.22));
    float streak = fbm21(vec2(
      uv.x * 38.0 + sin(uv.y * 8.0 + uTime * 1.6) * 0.7,
      uv.y * 2.7 + uTime * 4.1
    ));
    float fine = noise21(vec2(uv.x * 120.0, uv.y * 12.0 + uTime * 7.5));

    float channels = smoothstep(0.2, 0.52, broad + sin(uv.x * 3.14159265) * 0.21);
    float foam = smoothstep(0.46, 0.76, streak * 0.72 + fine * 0.3 + (1.0 - uv.y) * 0.1);
    float spray = smoothstep(0.66, 0.9, fine * 0.65 + streak * 0.45);
    float lip = smoothstep(0.88, 1.0, uv.y) * (0.35 + 0.65 * broad);

    vec3 deep = uDeepColor * (0.5 + broad * 0.8);
    vec3 color = mix(deep, uFoamColor, clamp(foam * 0.82 + lip * 0.4, 0.0, 1.0));
    color += uFoamColor * spray * 0.28;
    color *= 0.78 + 0.35 * smoothstep(0.0, 0.45, uv.x) * smoothstep(1.0, 0.55, uv.x);

    float sideFade = smoothstep(0.0, 0.16, uv.x) * smoothstep(1.0, 0.84, uv.x);
    float topFade = smoothstep(1.0, 0.955, uv.y);
    float bottomFade = smoothstep(0.0, 0.035, uv.y);
    float alpha =
      sideFade * topFade * bottomFade * uOpacity *
      mix(0.36, 0.94, channels) *
      (0.5 + 0.5 * foam);

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;
