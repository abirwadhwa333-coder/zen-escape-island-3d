export const WATERFALL_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 p = position;
    float curve = sin(uv.y * 3.14159265) * 0.55;
    p.z += curve;
    p.x += sin(uv.y * 3.14159265) * 0.15;
    p.y += sin(uv.x * 12.0 + uTime * 2.0) * 0.03;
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
    vec2 flow = vec2(
      uv.x * 5.0 + sin(uv.y * 9.0 + uTime * 1.6) * 0.12,
      uv.y * 2.4 + uTime * 1.9
    );
    float streak = fbm21(flow);
    float fine = fbm21(vec2(flow.x * 2.8, flow.y * 1.7));
    float foam = smoothstep(0.36, 0.78, streak * 0.65 + fine * 0.45);
    float bottom = smoothstep(0.28, 0.0, uv.y);
    float topFade = smoothstep(1.0, 0.94, uv.y);
    float sideFade = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.82, uv.x);

    vec3 color = mix(uDeepColor, uFoamColor, foam);
    color = mix(color, uFoamColor, bottom * 0.65);

    float alpha = (0.48 + foam * 0.45 + bottom * 0.35) * sideFade * topFade * uOpacity;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;
