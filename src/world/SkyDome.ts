// Tropical daytime sky: gradient, haze, sun glow and drifting clouds.
// A plain variant without clouds feeds the image-based lighting.

import * as THREE from 'three';

const vertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position = p.xyww;
  }`;

const fragment = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 sun, zenith, horizon, ground, sunColor;
  uniform float time, clouds, gain, cover;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
    return s;
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 c = mix(horizon, zenith, pow(h, 0.52));
    float s = max(dot(d, sun), 0.0);
    c += sunColor * (pow(s, 7.0) * 0.16 + pow(s, 90.0) * 0.4 + smoothstep(0.9994, 0.9998, s) * 5.0);
    if (clouds > 0.0 && d.y > 0.02) {
      vec2 uv = d.xz / (d.y + 0.16) * 1.15 + time * 0.004;
      float n = fbm(uv);
      float m = smoothstep(mix(0.5, 0.12, cover), mix(0.78, 0.5, cover), n) * smoothstep(0.02, 0.2, d.y);
      float lit = clamp(0.75 + (n - fbm(uv + sun.xz * 0.12)) * 2.2, 0.55, 1.15);
      c = mix(c, mix(vec3(0.93, 0.94, 0.96), horizon * 1.05, cover * 0.8) * lit, m * 0.82 * clouds);
    }
    if (d.y < 0.0) c = mix(horizon, ground, smoothstep(0.0, -0.12, d.y));
    gl_FragColor = vec4(c * gain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class SkyDome extends THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  constructor() {
    super(
      new THREE.SphereGeometry(1, 48, 24),
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          sun: { value: new THREE.Vector3(0, 1, 0) },
          zenith: { value: new THREE.Color(0.13, 0.31, 0.66) },
          horizon: { value: new THREE.Color(0.62, 0.74, 0.84) },
          ground: { value: new THREE.Color(0.2, 0.18, 0.15) },
          sunColor: { value: new THREE.Color(1, 0.86, 0.62) },
          time: { value: 0 },
          clouds: { value: 1 },
          gain: { value: 1 },
          cover: { value: 0 },
        },
      }),
    );
    this.frustumCulled = false;
    this.renderOrder = -1;
  }
}
