// Rain around the camera: short streaks in a box that travels with the viewer,
// moved entirely on the graphics card (one draw call, nothing per frame here).

import * as THREE from 'three';
import { LIGHT } from '../game/Light';

const DROPS = LIGHT.textures ? 2200 : 5000;

export class Rain extends THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial> {
  constructor() {
    const seed = new Float32Array(DROPS * 8);
    for (let i = 0; i < DROPS; i++) {
      const s = [Math.random(), Math.random(), Math.random()];
      for (const end of [0, 1]) seed.set([...s, end], i * 8 + end * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3)); // three.js wants one
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    super(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, amount: { value: 0 }, tint: { value: new THREE.Color(0.8, 0.86, 0.95) } },
      vertexShader: /* glsl */ `
        attribute vec4 seed; // place in the box, and which end of the streak
        uniform float time, amount;
        varying float vA;
        const vec3 BOX = vec3(26.0, 13.0, 26.0);
        void main() {
          vec3 fall = vec3(-0.7, -10.0 - seed.x * 3.0, 0.35);
          vec3 p = seed.xyz * BOX + fall * time;
          p = mod(p - cameraPosition + BOX * 0.5, BOX) - BOX * 0.5 + cameraPosition;
          p -= fall * seed.w * mix(0.022, 0.045, amount);
          vec4 v = viewMatrix * vec4(p, 1.0);
          float d = length(v.xyz);
          vA = smoothstep(13.0, 7.0, d) * smoothstep(0.4, 1.4, d) * step(fract(seed.x * 91.7) * 0.999, amount) * step(0.02, p.y) * (1.0 - seed.w * 0.7);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 tint;
        varying float vA;
        void main() {
          if (vA < 0.01) discard;
          gl_FragColor = vec4(tint, vA * 0.62);
          #include <colorspace_fragment>
        }`,
    }));
    this.frustumCulled = false;
    this.visible = false;
    this.renderOrder = 5;
  }

  /** `light`: how bright the drops are, 1 by day. */
  set(amount: number, light: number): void {
    this.visible = amount > 0;
    this.material.uniforms.amount.value = amount;
    (this.material.uniforms.tint.value as THREE.Color).setRGB(0.8, 0.86, 0.95).multiplyScalar(light);
  }

  move(time: number): void {
    this.material.uniforms.time.value = time;
  }
}
