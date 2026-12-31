export const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDirection;

  void main() {
    vWorldDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uPanorama;
  uniform float uSkyScale;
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

    // Layered Rayleigh-like gradient: a pale luminous horizon rising into
    // deeper blue, with a separate ground bounce below the horizon.
    float up = clamp(h, 0.0, 1.0);
    vec3 sky = mix(uHorizonColor, uTopColor, pow(up, 0.44));
    sky = mix(sky, uTopColor * 0.84, smoothstep(0.62, 1.0, up));
    sky = mix(sky, uBottomColor, smoothstep(0.02, -0.22, h));

    vec3 sunDir = normalize(uSunDirection);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunDisc = smoothstep(0.99955, 0.99988, sunDot);
    float mieHalo = pow(sunDot, 12.0) * 0.2 + pow(sunDot, 90.0) * 0.42;

    float azimuth = max(
      dot(
        normalize(vec3(dir.x, 0.001, dir.z)),
        normalize(vec3(sunDir.x, 0.001, sunDir.z))
      ),
      0.0
    );
    float horizonGlow = exp(-abs(h) * 7.5) * pow(azimuth, 5.0) * 0.24;
    sky += uSunColor * (sunDisc * 3.4 + mieHalo + horizonGlow);

    // Two broken layers of fbm cloud, stretched toward the horizon, with warm
    // sunlit tops and cooler blue undersides.
    vec2 cloudUv = dir.xz / max(dir.y + 0.16, 0.055);
    vec2 drift = vec2(uTime * 0.004, uTime * 0.0025);
    float c1 = fbm21(cloudUv * 1.12 + drift);
    float c2 = fbm21(cloudUv * 2.7 - drift * 1.6 + vec2(4.2, 1.8));
    float density = c1 * 0.66 + c2 * 0.34;
    float cover =
      smoothstep(0.43, 0.62, density) *
      smoothstep(0.02, 0.2, h) *
      (1.0 - smoothstep(0.72, 0.99, h));
    float thickness = smoothstep(0.48, 0.8, density);
    float lit = clamp(0.3 + 0.7 * pow(sunDot, 1.4) + 0.25 * c2, 0.0, 1.0);
    vec3 cloudShadow = mix(uTopColor * 0.6, uCloudColor * 0.42, 0.4);
    vec3 cloudLight = uCloudColor * 1.02 + uSunColor * 0.16;
    vec3 cloudCol = mix(cloudShadow, cloudLight, lit);
    sky = mix(sky, cloudCol, cover * mix(0.58, 0.94, thickness));

    vec2 sphereUV = vec2(atan(dir.z, dir.x) * 0.159155 + 0.5, asin(clamp(h, -1.0, 1.0)) * 0.31831 + 0.5);
    vec3 capture = min(texture2D(uPanorama, sphereUV).rgb * uSkyScale, vec3(2.4));
    capture *= mix(vec3(1.38, 0.82, 0.48), vec3(0.75, 0.92, 1.15), smoothstep(0.0, 0.36, h));
    sky = mix(sky, capture, 0.88 * smoothstep(-0.04, 0.09, h) * (1.0-uStarIntensity));
    sky += uSunColor * (sunDisc * 5.0 + mieHalo * 0.75);
    // Stars and a faint galactic band for the night palette.
    vec2 starUv = dir.xz / (abs(dir.y) + 0.35) * 110.0;
    vec2 cell = floor(starUv);
    float seed = hash21(cell);
    float star = smoothstep(0.9955, 1.0, seed);
    float twinkle = 0.58 + 0.42 * sin(uTime * 2.0 + hash21(cell + 3.7) * 30.0);
    sky += vec3(0.78, 0.88, 1.0) * star * twinkle * uStarIntensity * 2.1 * smoothstep(0.02, 0.24, h);

    float band = fbm21(vec2(dir.x * 2.2 + dir.y, dir.z * 2.2 - dir.y));
    band = smoothstep(0.55, 0.85, band) * uStarIntensity * 0.065;
    sky += vec3(0.32, 0.42, 0.8) * band;

    gl_FragColor = vec4(sky, 1.0);
  }
`;
