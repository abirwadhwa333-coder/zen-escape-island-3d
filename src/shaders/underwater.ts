export const GODRAY_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const GODRAY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColor;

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
      p = p * 2.03 + vec2(3.1, 8.7);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    float edge = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
    float vertical = smoothstep(0.0, 0.46, vUv.y) * smoothstep(1.0, 0.82, vUv.y);

    float rays = 0.55 + 0.45 * sin(
      vUv.x * 18.0 + uTime * 0.55 + sin(vUv.y * 4.0 + uTime * 0.3) * 2.0
    );
    float n = fbm21(vec2(vUv.x * 4.0 + uTime * 0.05, vUv.y * 1.5 - uTime * 0.08));
    float alpha = edge * vertical * (0.32 + 0.68 * rays) * (0.45 + 0.55 * n) * uIntensity;

    gl_FragColor = vec4(uColor * (1.15 + n * 0.85), alpha);
  }
`;
