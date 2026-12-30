export const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uUnderwater: { value: 0 },
    uVignette: { value: 0.34 },
    uResolution: { value: null as unknown },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uUnderwater;
    uniform float uVignette;
    uniform vec2 uResolution;
    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      float uw = uUnderwater;

      // A gentle refraction wobble beneath the waves.
      uv += vec2(
        sin(uv.y * 17.0 + uTime * 1.35),
        cos(uv.x * 13.0 + uTime * 1.05)
      ) * 0.0017 * uw;

      float ca = 0.0016 * uw;
      vec3 color;
      color.r = texture2D(tDiffuse, uv + vec2(ca, 0.0)).r;
      color.g = texture2D(tDiffuse, uv).g;
      color.b = texture2D(tDiffuse, uv - vec2(ca, 0.0)).b;

      // Cool, luminous underwater grade.
      vec3 tint = vec3(0.58, 0.96, 1.0);
      color = mix(color, color * tint + vec3(0.0, 0.018, 0.03), uw * 0.4);

      // Soft cinematic vignette.
      vec2 p = vUv - 0.5;
      float vig = smoothstep(0.86, 0.26, length(p));
      color *= mix(1.0, vig, uVignette + uw * 0.24);

      // Subtle warm-cool split for a golden-hour film feel.
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      color += vec3(0.012, 0.005, -0.008) * (1.0 - smoothstep(0.1, 0.6, luma)) * (1.0 - uw);

      // Very light film grain keeps large sky and water gradients alive.
      float grain = fract(sin(dot(vUv * uResolution + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      color += grain * 0.0085 * (1.0 - uw * 0.45);

      gl_FragColor = vec4(max(color, 0.0), 1.0);
    }
  `,
};

export const FXAA_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: null as unknown },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float luma(vec3 color) {
      return dot(color, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec2 rcpFrame = 1.0 / uResolution;
      vec3 rgbM = texture2D(tDiffuse, vUv).rgb;
      vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * rcpFrame).rgb;
      vec3 rgbNE = texture2D(tDiffuse, vUv + vec2(1.0, -1.0) * rcpFrame).rgb;
      vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-1.0, 1.0) * rcpFrame).rgb;
      vec3 rgbSE = texture2D(tDiffuse, vUv + vec2(1.0, 1.0) * rcpFrame).rgb;

      float lumaM = luma(rgbM);
      float lumaNW = luma(rgbNW);
      float lumaNE = luma(rgbNE);
      float lumaSW = luma(rgbSW);
      float lumaSE = luma(rgbSE);

      float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
      float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));

      vec2 dir;
      dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
      dir.y = ((lumaNW + lumaSW) - (lumaNE + lumaSE));

      float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
      float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
      dir = min(vec2(8.0), max(vec2(-8.0), dir * rcpDirMin)) * rcpFrame;

      vec3 rgbA = 0.5 * (
        texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
      );
      vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture2D(tDiffuse, vUv + dir * -0.5).rgb +
        texture2D(tDiffuse, vUv + dir * 0.5).rgb
      );

      float lumaB = luma(rgbB);
      if (lumaB < lumaMin || lumaB > lumaMax) {
        gl_FragColor = vec4(rgbA, 1.0);
      } else {
        gl_FragColor = vec4(rgbB, 1.0);
      }
    }
  `,
};
