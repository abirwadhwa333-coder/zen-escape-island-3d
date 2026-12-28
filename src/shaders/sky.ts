export const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDirection;

  void main() {
    vWorldDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uBottomColor;
  uniform vec3 uSunColor;
  uniform vec3 uCloudColor;
  uniform vec3 uSunDirection;
  uniform float uStarIntensity;
  uniform float uTime;

  varying vec3 vWorldDirection;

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
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise21(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 dir = normalize(vWorldDirection);
    float h = dir.y;

    vec3 sky = mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.55));
    sky = mix(sky, uBottomColor, smoothstep(0.0, -0.3, h));

    vec3 sunDir = normalize(uSunDirection);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunDisc = smoothstep(0.9992, 0.99982, sunDot);
    float sunGlow = pow(sunDot, 64.0) * 0.55 + pow(sunDot, 8.0) * 0.22;
    sky += uSunColor * (sunDisc * 9.0 + sunGlow);

    float azimuth = max(
      dot(
        normalize(vec3(dir.x, 0.001, dir.z)),
        normalize(vec3(sunDir.x, 0.001, sunDir.z))
      ),
      0.0
    );
    sky += uSunColor * pow(azimuth, 8.0) * (1.0 - abs(h)) * 0.12;

    vec2 cloudUv = dir.xz / max(dir.y + 0.18, 0.06) * 0.75 + vec2(uTime * 0.004, uTime * 0.002);
    float cloud = fbm21(cloudUv);
    cloud = smoothstep(0.52, 0.78, cloud) * smoothstep(0.0, 0.16, h) * smoothstep(0.92, 0.2, h);
    vec3 cloudCol = mix(uCloudColor, uSunColor, pow(sunDot, 4.0) * 0.45);
    sky = mix(sky, cloudCol, cloud * 0.52);

    vec2 starUv = dir.xz / (abs(dir.y) + 0.35) * 95.0;
    vec2 cell = floor(starUv);
    float star = step(0.9965, hash21(cell));
    float twinkle = 0.62 + 0.38 * sin(uTime * 2.0 + hash21(cell + 3.7) * 30.0);
    sky += vec3(0.78, 0.88, 1.0) * star * twinkle * uStarIntensity * 2.6 * smoothstep(0.0, 0.22, h);

    float band = fbm21(vec2(dir.x * 2.2 + dir.y, dir.z * 2.2 - dir.y));
    band = smoothstep(0.55, 0.85, band) * uStarIntensity * 0.07;
    sky += vec3(0.32, 0.42, 0.8) * band;

    gl_FragColor = vec4(sky, 1.0);
  }
`;
