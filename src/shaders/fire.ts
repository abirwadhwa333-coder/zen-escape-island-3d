export const FLAME_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FLAME_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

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
    for (int i = 0; i < 4; i++) {
      value += amplitude * noise21(p);
      p = p * 2.03 + vec2(5.1, 9.7);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv;
    float n = fbm21(vec2(uv.x * 3.0, uv.y * 2.5 - uTime * 1.8));
    float shape = smoothstep(0.0, 0.16, uv.x) * smoothstep(1.0, 0.84, uv.x);
    shape *= smoothstep(0.0, 0.1, uv.y) * smoothstep(1.0, 0.22, uv.y);
    float flame = smoothstep(0.34, 0.74, n + (1.0 - uv.y) * 0.35) * shape;
    vec3 color = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.82, 0.32), flame);
    gl_FragColor = vec4(color * (1.45 + uIntensity * 0.55), flame * (0.5 + 0.5 * uIntensity));
  }
`;
