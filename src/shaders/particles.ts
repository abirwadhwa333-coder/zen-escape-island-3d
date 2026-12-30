export const PARTICLE_MIST_VERTEX = /* glsl */ `
  attribute float aSeed;

  uniform float uTime;
  uniform vec3 uOrigin;
  uniform vec3 uSpread;
  uniform float uSize;

  varying float vAlpha;

  void main() {
    float t = fract(aSeed + uTime * 0.055);
    vec3 p = uOrigin;
    p.x += (fract(aSeed * 13.7) - 0.5) * uSpread.x + sin(uTime * 0.6 + aSeed * 31.0) * 0.5 * t;
    p.y += t * uSpread.y;
    p.z += (fract(aSeed * 7.3) - 0.5) * uSpread.z + cos(uTime * 0.5 + aSeed * 23.0) * 0.45 * t;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(uSize * (0.55 + t * 1.4) * (20.0 / max(-mv.z, 1.0)), 1.0, 64.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = sin(t * 3.14159265) * (0.35 + 0.65 * fract(aSeed * 3.1));
  }
`;

export const PARTICLE_MIST_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
  }
`;

export const PARTICLE_DRIFT_VERTEX = /* glsl */ `
  attribute float aSeed;

  uniform float uTime;
  uniform vec3 uOrigin;
  uniform vec3 uArea;
  uniform float uRise;
  uniform float uSpeed;
  uniform float uSize;
  uniform float uIntensity;

  varying float vAlpha;

  void main() {
    float sx = fract(aSeed * 13.31);
    float sy = fract(aSeed * 7.17);
    float sz = fract(aSeed * 3.73);

    vec3 p = uOrigin + vec3(
      (sx - 0.5) * uArea.x,
      (sy - 0.5) * uArea.y,
      (sz - 0.5) * uArea.z
    );

    p.x += sin(uTime * uSpeed * (0.7 + sx) + aSeed * 41.0) * uArea.x * 0.04;
    p.z += cos(uTime * uSpeed * (0.6 + sz) + aSeed * 23.0) * uArea.z * 0.04;

    if (uRise > 0.0) {
      float rise = fract(sy + uTime * uRise * (0.5 + sz));
      p.y = uOrigin.y + (rise - 0.5) * uArea.y;
    } else {
      p.y += sin(uTime * uSpeed + aSeed * 29.0) * 0.6;
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(uSize * (0.7 + 0.6 * sx) * (24.0 / max(-mv.z, 1.0)), 1.0, 26.0);
    gl_Position = projectionMatrix * mv;

    float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + sx * 2.0) + aSeed * 60.0);
    vAlpha = uIntensity * twinkle;
  }
`;

export const PARTICLE_DRIFT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.5, 0.0, d);
    float glow = pow(core, 3.0);
    gl_FragColor = vec4(uColor * (0.6 + glow * 1.8), core * glow * vAlpha * 1.5);
  }
`;

export const PARTICLE_BUBBLE_VERTEX = /* glsl */ `
  attribute float aSeed;

  uniform float uTime;
  uniform vec3 uOrigin;
  uniform vec3 uArea;
  uniform float uSize;
  uniform float uIntensity;

  varying float vAlpha;

  void main() {
    float sx = fract(aSeed * 17.31);
    float sy = fract(aSeed * 9.17);
    float sz = fract(aSeed * 5.73);
    float rise = fract(sy + uTime * (0.025 + sz * 0.03));

    vec3 p = uOrigin + vec3(
      (sx - 0.5) * uArea.x,
      (rise - 0.5) * uArea.y,
      (sz - 0.5) * uArea.z
    );

    p.x += sin(uTime * 1.4 + aSeed * 31.0) * 0.16;
    p.z += cos(uTime * 1.2 + aSeed * 19.0) * 0.16;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(uSize * (0.5 + sx) * (13.0 / max(-mv.z, 1.0)), 1.5, 30.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = uIntensity * sin(rise * 3.14159265);
  }
`;

export const PARTICLE_BUBBLE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float rim = smoothstep(0.5, 0.42, d) * smoothstep(0.27, 0.4, d);
    float glint = smoothstep(0.12, 0.0, length(c - vec2(-0.13, -0.14)));
    float alpha = (rim * 0.65 + glint * 0.85) * vAlpha;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export const PARTICLE_EMBER_VERTEX = /* glsl */ `
  attribute float aSeed;

  uniform float uTime;
  uniform vec3 uOrigin;
  uniform vec3 uSpread;
  uniform float uSize;
  uniform float uIntensity;

  varying float vAlpha;

  void main() {
    float speed = 0.16 + fract(aSeed * 5.7) * 0.22;
    float t = fract(aSeed + uTime * speed);
    vec3 p = uOrigin;
    p.x += (fract(aSeed * 13.7) - 0.5) * uSpread.x + sin(uTime * 2.1 + aSeed * 47.0) * 0.35 * t;
    p.y += t * uSpread.y;
    p.z += (fract(aSeed * 7.3) - 0.5) * uSpread.z + cos(uTime * 1.7 + aSeed * 29.0) * 0.35 * t;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(uSize * (0.6 + fract(aSeed * 3.3)) * (22.0 / max(-mv.z, 1.0)), 1.0, 24.0);
    gl_Position = projectionMatrix * mv;

    float flicker = 0.45 + 0.55 * abs(sin(uTime * 9.0 + aSeed * 61.0));
    vAlpha = uIntensity * sin(t * 3.14159265) * flicker;
  }
`;

export const PARTICLE_EMBER_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.5, 0.0, d);
    float glow = pow(core, 2.5);
    gl_FragColor = vec4(uColor * (1.0 + glow * 2.0), core * glow * vAlpha * 2.0);
  }
`;
