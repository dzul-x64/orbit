import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DodecahedronGeometry, DoubleSide,
  Float32BufferAttribute, Group, LineBasicMaterial, LineLoop, LineSegments, Mesh, MeshBasicMaterial,
  MeshPhongMaterial, Points, PointsMaterial, RingGeometry, ShaderMaterial, SphereGeometry,
  SRGBColorSpace, Vector3,
} from "three";
import { planetTexture } from "./planet-texture";
import { destinations } from "./orbit";
import {
  bakeCallCount, bakeGlobeSurface, bakeSurface, bodyEuler, CARA_KERJA_LAYERS, CARA_KERJA_LAYER_TILT,
  coreRadius, EKOSISTEM_RING_TILT, EKOSISTEM_ROLE_RINGS, orbitPositionInto, orbits, tau,
  WORKSPACE_RING_TILT, WORKSPACE_ROLE_RINGS, type BakedGlobe,
} from "./spatial-bake";

export {
  bakeCallCount, bakeGlobeSurface, bakeSurface, bodyEuler, CARA_KERJA_LAYERS, CARA_KERJA_LAYER_TILT,
  coreRadius, EKOSISTEM_RING_TILT, EKOSISTEM_ROLE_RINGS, orbits, tau,
  WORKSPACE_RING_TILT, WORKSPACE_ROLE_RINGS, type BakedGlobe,
};

export function orbitPosition(orbit: (typeof orbits)[number], angle: number, into = new Vector3()) {
  return orbitPositionInto(orbit, angle, into);
}

function ring(vertices: Vector3[], color: number, opacity: number) {
  return new LineLoop(new BufferGeometry().setFromPoints(vertices), new LineBasicMaterial({
    color, transparent: true, opacity, depthWrite: false,
  }));
}

function tracks(simple: boolean) {
  const group = new Group();
  const segments = simple ? 64 : 160;
  const ellipse = (orbit: (typeof orbits)[number], scale: number) =>
    Array.from({ length: segments }, (_, j) => orbitPosition(orbit, j * tau / segments).multiplyScalar(scale));
  const colors = [0xf3c17f, 0xf6d9a0, 0xc68b59, 0xb57547];
  orbits.forEach((orbit, i) => group.add(ring(ellipse(orbit, 1), colors[i]!, i === 0 ? .56 : .36)));
  if (simple) return group;

  // Graduations mark the mission track, not the other three orbital planes.
  const points: Vector3[] = [];
  for (let i = 0; i < 124; i++) {
    const p = orbitPosition(orbits[0], i * tau / 124);
    points.push(p.clone().multiplyScalar(1.048), p.multiplyScalar(i % 4 === 0 ? 1.119 : 1.075));
  }
  group.add(new LineSegments(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({
    color: 0xddb36d, transparent: true, opacity: .55, depthWrite: false,
  })));
  for (const factor of [1.035, 1.126]) group.add(ring(ellipse(orbits[0], factor), 0xefc384, .29));
  return group;
}

function atmosphere(radius: number, simple: boolean) {
  const intensity = { value: 0 };
  const mesh = new Mesh(new SphereGeometry(radius, simple ? 24 : 48, simple ? 12 : 24), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { intensity, tint: { value: new Color(0xe8aa65) } },
    vertexShader: `
      varying vec3 surfaceNormal;
      varying vec3 toEye;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        surfaceNormal = normalMatrix * normal;
        toEye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      uniform float intensity;
      uniform vec3 tint;
      varying vec3 surfaceNormal;
      varying vec3 toEye;
      void main() {
        vec3 n = normalize(surfaceNormal);
        vec3 eye = normalize(toEye);
        float limb = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 2.1);
        float light = 0.17 + 0.83 * max(0.0, dot(n,normalize(vec3(-0.8,0.8,0.6))));
        gl_FragColor = vec4(tint, limb * light * intensity * smoothstep(0.04, 0.31, length(toEye)));
        #include <colorspace_fragment>
      }
    `,
  }));
  return { mesh, intensity };
}

function ringDustTexture(colorHex: number, seed: number): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const w = 128;
  const h = 32;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const color = new Color(colorHex);
  const r0 = Math.round(color.r * 255);
  const g0 = Math.round(color.g * 255);
  const b0 = Math.round(color.b * 255);
  const data = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const radial = (y + .5) / h;
    const envelope = Math.sin(radial * Math.PI);
    const fineBand = .55 + .45 * Math.sin(radial * 25 + seed * 1.9) * Math.cos(radial * 11 - seed);
    for (let x = 0; x < w; x++) {
      const ang = (x / w) * tau;
      const clump = .72 + .28 * Math.sin(ang * 3 + seed * 2.1 + radial * 4) * Math.cos(ang * 7 - seed);
      const grain = Math.sin((x * 19 + y * 53 + seed * 37) * 12.9898) * 43758.5453;
      const frac = grain - Math.floor(grain);
      const density = Math.min(1, Math.max(0, envelope * (.45 + .55 * fineBand) * clump * (.75 + .45 * frac)));
      const idx = (y * w + x) * 4;
      data.data[idx] = Math.min(255, Math.round(r0 * (.88 + .2 * frac)));
      data.data[idx + 1] = Math.min(255, Math.round(g0 * (.88 + .2 * frac)));
      data.data[idx + 2] = Math.min(255, Math.round(b0 * (.88 + .2 * frac)));
      data.data[idx + 3] = Math.round(density * 235);
    }
  }
  ctx.putImageData(data, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function polarRingGeometry(inner: number, outer: number, segments: number) {
  const geom = new RingGeometry(inner, outer, segments, 1);
  const pos = geom.attributes.position as BufferAttribute;
  const uv = geom.attributes.uv as BufferAttribute;
  const span = Math.max(.0001, outer - inner);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const u = (Math.atan2(y, x) / tau + 1) % 1;
    const v = Math.max(0, Math.min(1, (r - inner) / span));
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geom;
}

function beltDust(simple: boolean): Points {
  const perRing = simple ? 42 : 96;
  const total = EKOSISTEM_ROLE_RINGS.length * perRing;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let k = 0;
  EKOSISTEM_ROLE_RINGS.forEach((spec, rIdx) => {
    const c = new Color(spec.color);
    for (let i = 0; i < perRing; i++) {
      const h1 = Math.sin((rIdx * 97 + i * 31 + 7) * 12.9898) * 43758.5453;
      const f1 = h1 - Math.floor(h1);
      const h2 = Math.sin((rIdx * 53 + i * 71 + 19) * 78.233) * 43758.5453;
      const f2 = h2 - Math.floor(h2);
      const ang = (i / perRing) * tau + f1 * .24;
      const rad = spec.inner + (.12 + .76 * f2) * (spec.outer - spec.inner);
      positions[k * 3] = Math.cos(ang) * rad;
      positions[k * 3 + 1] = (f1 - .5) * .014;
      positions[k * 3 + 2] = Math.sin(ang) * rad;
      const lum = .78 + .35 * f2;
      colors[k * 3] = Math.min(1, c.r * lum);
      colors[k * 3 + 1] = Math.min(1, c.g * lum);
      colors[k * 3 + 2] = Math.min(1, c.b * lum);
      k++;
    }
  });
  const geom = new BufferGeometry();
  geom.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geom.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return new Points(geom, new PointsMaterial({
    size: simple ? .018 : .014,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: .84,
    depthWrite: false,
  }));
}

export function disposeArt(group: Group) {
  group.traverse((item) => {
    if (item instanceof Mesh || item instanceof LineLoop || item instanceof LineSegments || item instanceof Points) {
      if (item.material instanceof MeshPhongMaterial || item.material instanceof MeshBasicMaterial) {
        item.material.map?.dispose();
      }
      item.material.dispose();
      item.geometry.dispose();
    }
  });
  group.clear();
}

export function makeArt(simple: boolean, aniso: number) {
  const root = new Group();
  try {
    const makeBody = (radius: number, i: number, fullSegments: number) => {
      const size = simple ? (i === 0 ? 512 : 256) : i === 0 ? 768 : i === 1 ? 512 : 256;
      const map = planetTexture(i, size, simple ? Math.min(2, aniso) : aniso);
      const segments = simple ? 40 : Math.max(64, fullSegments);
      const body = new Mesh(new SphereGeometry(radius, segments, Math.ceil(segments * .66)), new MeshPhongMaterial({
        map,
        bumpMap: simple ? null : map,
        bumpScale: i === 0 ? .038 : .015,
        specular: i === 2 ? 0x383530 : 0x653714,
        shininess: i === 0 ? 18 : 12,
      }));
      root.add(body);
      return body;
    };
    const core = makeBody(coreRadius, 0, 96);
    const satellites = orbits.map((orbit, i) => ({
      orbit, target: destinations[i]!, mesh: makeBody(orbit[6], i + 1, [48, 44, 36, 18][i]!),
    }));
    const belt = new Group();
    belt.rotation.set(EKOSISTEM_RING_TILT.x, EKOSISTEM_RING_TILT.y, EKOSISTEM_RING_TILT.z);
    const ringSegments = simple ? 44 : 80;
    const moonlets: { mesh: Mesh; midRadius: number; speed: number; phase: number }[] = [];
    EKOSISTEM_ROLE_RINGS.forEach((spec, idx) => {
      const tex = ringDustTexture(spec.color, idx + 1);
      const band = new Mesh(
        polarRingGeometry(spec.inner, spec.outer, ringSegments),
        new MeshBasicMaterial({
          map: tex,
          color: tex ? 0xffffff : spec.color,
          side: DoubleSide,
          transparent: true,
          opacity: spec.opacity,
          depthWrite: false,
        }),
      );
      band.rotation.x = -Math.PI / 2;
      belt.add(band);

      const moonlet = new Mesh(
        new SphereGeometry(spec.moonRadius, simple ? 10 : 16, simple ? 8 : 12),
        new MeshPhongMaterial({
          color: spec.moonColor,
          emissive: spec.moonColor,
          emissiveIntensity: .22,
          shininess: 24,
        }),
      );
      belt.add(moonlet);
      moonlets.push({
        mesh: moonlet,
        midRadius: (spec.inner + spec.outer) * .5,
        speed: spec.speed,
        phase: spec.phase,
      });
    });
    belt.add(beltDust(simple));

    // 4 sabuk asteroid berbatu Satelit 4 (Workspace): filamen magnetit tipis + sebaran batu asteroid + 4 pecahan asteroid bersudut.
    const workspaceBelt = new Group();
    workspaceBelt.rotation.set(WORKSPACE_RING_TILT.x, WORKSPACE_RING_TILT.y, WORKSPACE_RING_TILT.z);
    const asteroidShards: { mesh: Mesh; radius: number; speed: number; phase: number }[] = [];
    const rockCountPerRing = simple ? 30 : 68;
    const rockPositions = new Float32Array(WORKSPACE_ROLE_RINGS.length * rockCountPerRing * 3);
    const rockColors = new Float32Array(WORKSPACE_ROLE_RINGS.length * rockCountPerRing * 3);
    let rCursor = 0;
    WORKSPACE_ROLE_RINGS.forEach((spec, rIdx) => {
      // Segmented rocky arc dashes along each asteroid orbit (different from Ekosistem's icy sheet).
      const dashSegs = simple ? 24 : 36;
      const dashPts: Vector3[] = [];
      for (let d = 0; d < dashSegs; d++) {
        if (d % 2 === 1) continue;
        const a0 = (d / dashSegs) * tau;
        const a1 = ((d + .72) / dashSegs) * tau;
        dashPts.push(
          new Vector3(spec.radius * Math.cos(a0), 0, spec.radius * Math.sin(a0)),
          new Vector3(spec.radius * Math.cos(a1), 0, spec.radius * Math.sin(a1)),
        );
      }
      workspaceBelt.add(new LineSegments(
        new BufferGeometry().setFromPoints(dashPts),
        new LineBasicMaterial({ color: spec.color, transparent: true, opacity: .38, depthWrite: false }),
      ));

      const rc = new Color(spec.color);
      for (let j = 0; j < rockCountPerRing; j++) {
        const h1 = Math.sin((rIdx * 131 + j * 43 + 11) * 12.9898) * 43758.5453;
        const f1 = h1 - Math.floor(h1);
        const h2 = Math.sin((rIdx * 67 + j * 89 + 23) * 78.233) * 43758.5453;
        const f2 = h2 - Math.floor(h2);
        const ang = (j / rockCountPerRing) * tau + f1 * .45;
        const rr = spec.radius + (f2 - .5) * 2 * spec.spread;
        rockPositions[rCursor * 3] = Math.cos(ang) * rr;
        rockPositions[rCursor * 3 + 1] = (f1 - .5) * .026;
        rockPositions[rCursor * 3 + 2] = Math.sin(ang) * rr;
        const lum = .75 + .45 * f2;
        rockColors[rCursor * 3] = Math.min(1, rc.r * lum);
        rockColors[rCursor * 3 + 1] = Math.min(1, rc.g * lum);
        rockColors[rCursor * 3 + 2] = Math.min(1, rc.b * lum);
        rCursor++;
      }

      const shard = new Mesh(
        new DodecahedronGeometry(spec.shardSize, 0),
        new MeshPhongMaterial({
          color: spec.shardColor,
          emissive: spec.color,
          emissiveIntensity: .18,
          flatShading: true,
          shininess: 14,
        }),
      );
      shard.scale.set(1.28, .74, .95);
      workspaceBelt.add(shard);
      asteroidShards.push({ mesh: shard, radius: spec.radius, speed: spec.speed, phase: spec.phase });
    });
    const rockGeom = new BufferGeometry();
    rockGeom.setAttribute("position", new Float32BufferAttribute(rockPositions, 3));
    rockGeom.setAttribute("color", new Float32BufferAttribute(rockColors, 3));
    workspaceBelt.add(new Points(rockGeom, new PointsMaterial({
      size: simple ? .026 : .021,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: .92,
      depthWrite: false,
    })));

    // 4 lapisan interaktif Satelit 3 (Cara Kerja): dari paling luar (tahap 01) hingga inti dalam satelit (tahap 04).
    const workflowGroup = new Group();
    workflowGroup.visible = false;
    const workflowLayers = CARA_KERJA_LAYERS.map((spec, idx) => {
      const layerRadius = orbits[2][6] * spec.factor;
      const layer = new Group();
      layer.rotation.set(CARA_KERJA_LAYER_TILT.x + spec.tilt, CARA_KERJA_LAYER_TILT.y, CARA_KERJA_LAYER_TILT.z);
      const pts = Array.from({ length: simple ? 48 : 72 }, (_, i) => {
        const a = (i / (simple ? 48 : 72)) * tau;
        return new Vector3(layerRadius * Math.cos(a), 0, layerRadius * Math.sin(a));
      });
      const loopMat = new LineBasicMaterial({ color: 0xf4d27c, transparent: true, opacity: .35, depthWrite: false });
      const loop = new LineLoop(new BufferGeometry().setFromPoints(pts), loopMat);
      layer.add(loop);

      let meridianMat: LineBasicMaterial | undefined;
      let coreMat: MeshBasicMaterial | undefined;
      let halo: { mesh: Mesh; intensity: { value: number } } | undefined;

      if (idx < 3) {
        const meridianPts = pts.map((p) => new Vector3(p.x, p.z, 0));
        meridianMat = new LineBasicMaterial({ color: 0xe7c777, transparent: true, opacity: .18, depthWrite: false });
        layer.add(new LineLoop(new BufferGeometry().setFromPoints(meridianPts), meridianMat));
        halo = atmosphere(layerRadius, simple);
        halo.intensity.value = 0;
        layer.add(halo.mesh);
      } else {
        coreMat = new MeshBasicMaterial({ color: 0xffe59c, transparent: true, opacity: .3, depthWrite: false });
        const nucleus = new Mesh(new SphereGeometry(layerRadius, simple ? 18 : 28, simple ? 12 : 18), coreMat);
        layer.add(nucleus);
      }

      workflowGroup.add(layer);
      return { layer, loopMat, meridianMat, coreMat, halo };
    });

    const shells = (simple ? [.55] : [.465, .54, .65]).map(r => atmosphere(r, simple));
    root.add(tracks(simple), belt, workspaceBelt, workflowGroup, ...shells.map(({ mesh }) => mesh));
    if (!simple) {
      const rim = atmosphere(coreRadius * 1.012, false);
      rim.intensity.value = .27;
      root.add(rim.mesh);
    }
    return { root, core, satellites, belt, moonlets, workspaceBelt, asteroidShards, workflowGroup, workflowLayers, shells };
  } catch (error) {
    disposeArt(root);
    throw error;
  }
}
