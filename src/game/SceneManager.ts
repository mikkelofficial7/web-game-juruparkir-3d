// Renderer, sky, sun, fog, shadows, post-processing and quality scaling.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { TOUCH } from '../app/device';
import type { Weather } from '../geo/WeatherClient';
import type { Materials } from '../world/Materials';
import { MeshBatch } from '../world/MeshBatch';
import { Rain } from '../world/Rain';
import { SkyDome } from '../world/SkyDome';
import { FINE_SHADOWS, installFineShading, SUN_DEPTH } from './FineShading';
import { CONFIG } from './GameConfig';
import { GRAPHICS, type Preset } from './Graphics';
import { FramePace, Relief } from './Smooth';
import type { Quality } from './types';
import { clamp, lerp } from './utils';

const PLAIN_SHADOWS = TOUCH ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
const PLAIN = THREE.Object3D.prototype.updateMatrixWorld;

/**
 * `Object3D.updateMatrixWorld`, except that hidden branches are skipped. One whose parent moved meanwhile
 * is marked, so it is brought up to date the frame it shows again (before anything is drawn). A kind of
 * object with its own `updateMatrixWorld` (a skinned person keeps its bind matrix there) is left to it.
 */
function updateShown(o: THREE.Object3D, force: boolean): void {
  if (Object.getPrototypeOf(o).updateMatrixWorld !== PLAIN) {
    o.updateMatrixWorld(force);
    return;
  }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    else o.matrixWorld.copy(o.matrix);
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  for (const c of o.children) {
    if (!c.matrixWorldAutoUpdate && !force) continue;
    if (c.visible) updateShown(c, force);
    else if (force) c.matrixWorldNeedsUpdate = true;
  }
}

/** Pixel ratio for a window of w x h; tablets (larger windows) get 1.4 times the budget. */
function ratio(o: Preset, w: number, h: number): number {
  const budget = o.pixels * (w * h > 6e5 ? 1.4 : 1);
  return Math.min(Math.max(window.devicePixelRatio, o.least), o.dpr, Math.sqrt(budget / (w * h)));
}

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private sky = new SkyDome();
  private rain = new Rain();
  private weather: Pick<Weather, 'cover' | 'rain' | 'fog'> = { cover: 0, rain: 0, fog: false };
  private pmrem: THREE.PMREMGenerator;
  private env: THREE.WebGLRenderTarget | null = null;
  private envMinutes = -999;
  private composer: EffectComposer | null = null;
  readonly pace = new FramePace();
  private relief = new Relief(TOUCH);
  private frames = 0;
  private sunDir = new THREE.Vector3(0.5, 0.7, 0.4);
  private fog = new THREE.Fog(0xc9d8e0, 60, 330);
  /** From the device clock: sore and malam darken the sky, pagi and siang keep it light. */
  private dark: 'day' | 'dusk' | 'night' = 'day';

  constructor(canvas: HTMLCanvasElement) {
    installFineShading();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PLAIN_SHADOWS;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.detect();

    this.scene.fog = this.fog;
    // The root never moves. Left on, it would force every matrix in the city to be worked out each frame.
    this.scene.matrixAutoUpdate = false;
    // Only what can be drawn needs its place in the world worked out: most of the city is hidden at any
    // time (blocks out of view, vehicles far off), and three.js would walk all of it every frame.
    this.scene.updateMatrixWorld = (force = false) => updateShown(this.scene, force);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 600);
    this.hemi = new THREE.HemisphereLight(0xfff6e8, 0xb09a78, 0.75);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this.scene.add(this.sky, this.rain);

    window.addEventListener('resize', this.resize);
    this.setTime(CONFIG.clock.startMinutes);
    this.setQuality('medium');
  }

  setQuality(q: Quality): void {
    GRAPHICS.use(q);
    const mem = GRAPHICS.hardware?.memory;
    this.relief = new Relief(TOUCH, q === 'low' && mem !== undefined && mem <= 3);
    this.frames = 0;
    const o = GRAPHICS.now;
    this.pace.limit = o.fps;
    this.ease();
    // No shadow map at all (Rendah and Sedang on phones): the street is drawn once a frame instead of twice.
    this.sun.castShadow = this.renderer.shadowMap.enabled = o.shadow > 0;
    const type = o.fine ? FINE_SHADOWS : PLAIN_SHADOWS;
    if (this.renderer.shadowMap.type !== type) {
      this.renderer.shadowMap.type = type;
      this.scene.traverse((q) => {
        const m = (q as THREE.Mesh).material;
        if (m) for (const one of Array.isArray(m) ? m : [m]) one.needsUpdate = true;
      });
    }
    const s = this.sun.shadow;
    s.radius = o.fine ? 1 / (o.shadowRange * 2) : 1; // see FineShading: the map's share of a metre
    s.mapSize.set(Math.max(1, o.shadow), Math.max(1, o.shadow));
    s.map?.dispose();
    s.map = null as unknown as THREE.WebGLRenderTarget;
    const cam = s.camera;
    cam.left = cam.bottom = -o.shadowRange;
    cam.right = cam.top = o.shadowRange;
    cam.near = 1;
    cam.far = 1 + SUN_DEPTH;
    cam.updateProjectionMatrix();
    this.envMinutes = -999; // its own mirror of the sky
    this.composer?.dispose();
    this.composer = null;
    if (o.ao || o.bloom) {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      const c = new EffectComposer(this.renderer, target);
      c.addPass(new RenderPass(this.scene, this.camera));
      if (o.ao) c.addPass(this.occlusion(o.ao));
      // Only what is brighter than white glows: lamps, lit signs, the sun on chrome.
      if (o.bloom) c.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.5, 1.1));
      c.addPass(new OutputPass());
      this.composer = c;
    }
    this.resize();
  }

  /** Soft contact shadows in corners and under things. */
  private occlusion(samples: number): GTAOPass {
    const ao = new GTAOPass(this.scene, this.camera, 1, 1);
    ao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples });
    ao.blendIntensity = 0.85;
    // Alpha-tested foliage and the sky dome would be drawn solid in the
    // normal prepass, so they are left out of the occlusion buffer.
    const pass = ao as unknown as { overrideVisibility(): void; _visibilityCache: Map<THREE.Object3D, boolean> };
    const base = pass.overrideVisibility.bind(ao);
    pass.overrideVisibility = () => {
      base();
      this.scene.traverse((n) => {
        const m = (n as THREE.Mesh).material as THREE.Material | undefined;
        if (m && !Array.isArray(m) && (m.alphaTest > 0 || m.transparent || n === this.sky)) n.visible = false;
      });
    };
    return ao;
  }

  /** What this device can do, for fitting the presets to it. */
  private detect(): void {
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    GRAPHICS.detect({
      touch: TOUCH,
      gpu: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''),
      memory: nav.deviceMemory,
      cores: nav.hardwareConcurrency || 4,
      maxTexture: this.renderer.capabilities.maxTextureSize,
      maxAnisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      floatBuffers: !!(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float')),
      saveData: !!nav.connection?.saveData,
    });
  }

  /** How far one sees: less in rain, least in fog. */
  private setHaze(): void {
    const { rain, fog } = this.weather;
    const far = GRAPHICS.view;
    this.camera.far = far + 60;
    this.fog.far = far * (fog ? 0.28 : 1 - rain * 0.35);
    this.fog.near = this.fog.far * (fog ? 0.02 : 0.24 - rain * 0.14);
  }

  /** The real weather, or null when it is not known: a fair day. */
  setWeather(w: Weather | null): void {
    this.weather = w ?? { cover: 0, rain: 0, fog: false };
    this.setHaze();
    this.envMinutes = -999; // relight now
  }

  /** The part of the day on the device: sore = dusk, malam = night, else daylight. */
  setDayPart(part: 'pagi' | 'siang' | 'sore' | 'malam'): void {
    const dark = part === 'malam' ? 'night' : part === 'sore' ? 'dusk' : 'day';
    if (dark === this.dark) return;
    this.dark = dark;
    this.envMinutes = -999; // relight now
  }

  /** Move the sun with the in-game clock (tropical, passing near overhead). */
  setTime(minutes: number): void {
    if (Math.abs(minutes - this.envMinutes) < 4) return;
    this.envMinutes = minutes;
    const t = clamp((minutes - 330) / 750, 0.02, 0.98); // 05:30 .. 18:00
    const elev = Math.sin(t * Math.PI) * 1.18;
    const az = lerp(1.35, -1.35, t);
    this.sunDir.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(elev) * Math.cos(az) * 0.75 + 0.3).normalize();
    const u = this.sky.material.uniforms;
    u.sun.value.copy(this.sunDir);
    const warm = clamp(1.05 - this.sunDir.y * 1.45, 0, 1);
    u.zenith.value.setRGB(lerp(0.12, 0.17, warm), lerp(0.3, 0.32, warm), lerp(0.68, 0.6, warm));
    u.horizon.value.setRGB(lerp(0.50, 0.80, warm), lerp(0.60, 0.66, warm), lerp(0.70, 0.56, warm));
    this.sun.color.setRGB(1, lerp(0.94, 0.79, warm), lerp(0.84, 0.55, warm));
    this.sun.intensity = lerp(4.3, 3.7, warm);
    this.hemi.intensity = 0.55;
    this.hemi.color.setHex(0xfff6e8);
    this.hemi.groundColor.setHex(0xb09a78);
    this.renderer.toneMappingExposure = 1.0;
    (u.sunColor.value as THREE.Color).setRGB(1, 0.86, 0.62);
    if (this.dark === 'dusk') {
      (u.sunColor.value as THREE.Color).setRGB(1, 0.5, 0.26);
      // Sore: the sun low in the west, a deep blue sky going orange at the edge.
      this.sunDir.set(-0.9, 0.16, 0.35).normalize();
      u.sun.value.copy(this.sunDir);
      u.zenith.value.setRGB(0.05, 0.07, 0.2);
      u.horizon.value.setRGB(0.62, 0.34, 0.26);
      this.sun.color.setRGB(1, 0.58, 0.36);
      this.sun.intensity = 1.5;
      this.hemi.intensity = 0.45;
      this.hemi.color.setHex(0x8f8fb8);
      this.hemi.groundColor.setHex(0x5a4a40);
      this.renderer.toneMappingExposure = 0.85;
    } else if (this.dark === 'night') {
      // Malam: near-black sky, cool moonlight from high up, a faint glow of city light.
      (u.sunColor.value as THREE.Color).setRGB(0.5, 0.55, 0.7); // the moon
      this.sunDir.set(0.35, 0.8, -0.3).normalize();
      u.sun.value.copy(this.sunDir);
      u.zenith.value.setRGB(0.008, 0.012, 0.04);
      u.horizon.value.setRGB(0.07, 0.08, 0.13);
      this.sun.color.setRGB(0.62, 0.72, 1);
      this.sun.intensity = 0.9;
      this.hemi.intensity = 0.6;
      this.hemi.color.setHex(0x6f7fb0);
      this.hemi.groundColor.setHex(0x3a3530);
      this.renderer.toneMappingExposure = 0.95;
    }
    // Cloud: a greyer, flatter sky and a softer sun; rain darkens it all.
    const { cover, rain, fog } = this.weather;
    const grey = Math.max(clamp((cover - 0.4) / 0.6, 0, 1), fog ? 1 : 0);
    for (const c of [u.zenith.value, u.horizon.value] as THREE.Color[]) {
      const l = (c.r * 0.3 + c.g * 0.55 + c.b * 0.15) * (c === u.zenith.value ? 1.45 : 1);
      c.lerp(new THREE.Color(l * 0.96, l, l * 1.05), grey * 0.85).multiplyScalar(1 - rain * 0.3);
    }
    (u.sunColor.value as THREE.Color).multiplyScalar(1 - grey * 0.95);
    this.sun.intensity *= 1 - grey * (0.55 + rain * 0.25);
    this.hemi.intensity *= 1 + grey * (0.35 - rain * 0.35);
    u.cover.value = grey;
    this.rain.set(rain, this.dark === 'night' ? 0.4 : this.dark === 'dusk' ? 0.65 : 1);
    this.fog.color.copy(u.horizon.value as THREE.Color).multiplyScalar(this.dark === 'night' ? 0.4 : 0.96);

    // Refresh image-based light from the sky.
    const s = new THREE.Scene();
    const parent = this.sky.parent;
    s.add(this.sky);
    u.clouds.value = GRAPHICS.now.mirrorClouds ? 0.6 : 0;
    u.gain.value = 0.8;
    // Haze and sunlit streets whiten the light that reaches shaded walls.
    const zen = (u.zenith.value as THREE.Color).clone();
    (u.zenith.value as THREE.Color).lerp(this.dark === 'day' ? new THREE.Color(0.52, 0.53, 0.55) : zen, this.dark === 'day' ? 0.62 : 0);
    (u.ground.value as THREE.Color).setRGB(0.36, 0.32, 0.26).multiplyScalar(this.dark === 'night' ? 0.2 : this.dark === 'dusk' ? 0.5 : 1);
    if (this.dark !== 'day') u.gain.value = this.dark === 'night' ? 0.25 : 0.5;
    const next = this.pmrem.fromScene(s, GRAPHICS.now.mirrorBlur);
    u.clouds.value = this.dark === 'night' ? 0.25 : this.dark === 'dusk' ? 0.6 : 1;
    u.gain.value = this.dark === 'night' ? 0.35 : this.dark === 'dusk' ? 0.7 : 1;
    u.zenith.value.copy(zen);
    (u.ground.value as THREE.Color).setRGB(0.4, 0.44, 0.44).multiplyScalar(this.dark === 'night' ? 0.15 : this.dark === 'dusk' ? 0.5 : 1);
    parent?.add(this.sky);
    this.env?.dispose();
    this.env = next;
    this.scene.environment = next.texture;
  }

  /** Prepare every city material before play, so the first police station or pond in view does not stop the game. */
  warm(mats: Materials): void {
    const b = new MeshBatch();
    b.quad([0, 0, 0], [0.01, 0, 0], [0.01, 0.01, 0], [0, 0.01, 0], [1, 1, 1]);
    const geo = b.build(), group = new THREE.Group();
    for (const m of Object.values(mats)) {
      if (!(m instanceof THREE.Material)) continue;
      for (const t of Object.values(m)) if (t instanceof THREE.Texture && t.image) this.renderer.initTexture(t);
      const mesh = new THREE.Mesh(geo, m);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    this.renderer.compile(group, this.camera, this.scene);
    geo.dispose();
  }

  /** Keep the shadow frustum centred ahead of the viewer, snapped to texels. */
  follow(x: number, z: number): void {
    const o = GRAPHICS.now;
    if (!o.shadow) return;
    const texel = (o.shadowRange * 2) / o.shadow;
    const fwd = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const c = new THREE.Vector3(x, 0, z).addScaledVector(fwd, o.shadowRange * 0.45);
    // Snap in light space so edges do not shimmer while walking.
    const right = new THREE.Vector3().crossVectors(this.sunDir, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, this.sunDir);
    const a = Math.round(c.dot(right) / texel) * texel - c.dot(right);
    const b = Math.round(c.dot(up) / texel) * texel - c.dot(up);
    c.addScaledVector(right, a).addScaledVector(up, b);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(this.sunDir, 95);
  }

  /** How far the device has given way: share of resolution, 30 frames, share of the view (for ?perf=1). */
  get relieved(): { scale: number; half: boolean; reach: number } {
    return { scale: this.relief.scale, half: this.relief.half, reach: this.relief.reach };
  }

  /** Give way while frames run long, `busy` ms of each worked by the processor; back when there is room. */
  adapt(dt: number, busy: number): void {
    if (document.hidden || dt > 0.5 || !this.relief.step(dt, busy, this.pace.goal)) return;
    this.ease();
    this.resize();
  }
  private ease(): void {
    const r = this.relief;
    this.pace.half = r.half;
    this.pace.reset();
    GRAPHICS.reach = r.reach;
    this.setHaze();
  }

  /** Clouds drift on their own clock, which stops while the game is paused. */
  private skyTime = 0;
  private lastRender = performance.now();

  private view = new THREE.Frustum();
  private viewMatrix = new THREE.Matrix4();
  private ball = new THREE.Sphere();
  /** Whether a round space is in the picture, or can throw a shadow into it: asked once for a whole block or vehicle. */
  readonly sees = (x: number, y: number, z: number, r: number): boolean => {
    this.ball.center.set(x, y, z);
    this.ball.radius = r;
    if (this.view.intersectsSphere(this.ball)) return true;
    if (!this.sun.castShadow) return false;
    this.ball.radius = r + 3; // the sun's view is the one of the last shadows drawn
    return this.sun.shadow.getFrustum().intersectsSphere(this.ball);
  };
  /** Take the view of this frame, before `sees` is asked. */
  look(): void {
    this.camera.updateMatrixWorld();
    this.view.setFromProjectionMatrix(this.viewMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
  }

  render(paused = false): void {
    const now = performance.now();
    if (!paused) this.skyTime += Math.min(0.1, (now - this.lastRender) / 1000);
    this.lastRender = now;
    this.sky.material.uniforms.time.value = this.skyTime;
    this.rain.move(this.skyTime);
    // Shadows drawn less often: each stays with the view it was drawn for, so nothing shifts.
    const every = Math.max(1, GRAPHICS.now.shadowEvery - (this.pace.half ? 1 : 0)), map = this.renderer.shadowMap;
    map.autoUpdate = every === 1;
    if (this.frames++ % every === 0) map.needsUpdate = true;
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = ratio(GRAPHICS.now, w, h) * this.relief.scale;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.composer?.setPixelRatio(dpr);
    this.composer?.setSize(w, h);
  };
}
