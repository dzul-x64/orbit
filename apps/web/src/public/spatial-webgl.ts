import { AmbientLight, DirectionalLight, MeshPhongMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { destinations, type PublicPath } from "./orbit";
import { bodyEuler, coreRadius, disposeArt, makeArt } from "./spatial-art";
import { evaluatePose, pickBody, projectBodies, type EvaluatedPose, type PickCandidate, type SceneFrame, type SceneNode } from "./spatial";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

export function createSpatial(canvas: HTMLCanvasElement, tier: "3d" | "simple", lost: () => void) {
  const options = { alpha: true, depth: true, stencil: false, antialias: tier === "3d", powerPreference: "low-power" } as const;
  const context = canvas.getContext("webgl2", options as WebGLContextAttributes);
  if (!context || context.isContextLost() || !context.getContextAttributes()?.depth || !context.getParameter(context.DEPTH_BITS)) {
    throw new Error("ORBIT needs WebGL2 with depth");
  }
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, .023, 65);
  scene.add(new AmbientLight(0xe3a268, .28));
  const key = new DirectionalLight(0xffe6ba, 3.58);
  key.position.set(-5, 6, 4.1);
  const rim = new DirectionalLight(0xf89554, 1.08);
  rim.position.set(2.2, -.65, -4);
  const bounce = new DirectionalLight(0xd3ae85, .33);
  bounce.position.set(-2, -3, 4);
  scene.add(key, rim, bounce);

  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  let simple = tier === "simple";
  let art: ReturnType<typeof makeArt>;
  try {
    art = makeArt(simple, aniso);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  scene.add(art.root);
  let width = 0;
  let height = 0;
  let drawn = false;
  let dead = false;
  let unavailable = false;
  let coreX: number | undefined;
  let coreY: number | undefined;
  let coreR: number | undefined;
  let lastPose: EvaluatedPose | undefined;
  let lastCandidates: PickCandidate[] = [];
  let lastCoreZ: number | undefined;
  const handleLoss = (event: Event) => {
    event.preventDefault();
    if (dead || unavailable) return;
    unavailable = true;
    lost();
  };
  canvas.addEventListener("webglcontextlost", handleLoss);

  const eye = new Vector3();
  const focus = new Vector3();
  const right = new Vector3();
  const coreScreen = new Vector3();
  const coreEdge = new Vector3();

  function resize(w: number, h: number) {
    if (dead || unavailable || !Number.isFinite(w) || !Number.isFinite(h)) return;
    width = Math.max(0, w);
    height = Math.max(0, h);
    drawn = false;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, simple ? 1.25 : 1.6));
    renderer.setSize(width, height, false);
  }

  function render(frame: SceneFrame): SceneNode[] {
    if (dead || unavailable || !width || !height) return [];
    const aspect = width / height;
    const world = evaluatePose(frame, aspect);
    const { cx, cy, bodies, dive } = world;
    const selectedIndex = destinations.findIndex(({ path }) => path === frame.selected);
    const elapsed = frame.elapsed;
    const anchor = bodies[selectedIndex >= 0 ? selectedIndex : 0]!.position;

    const coreEuler = bodyEuler(0, elapsed);
    art.core.rotation.set(coreEuler.x, coreEuler.y, coreEuler.z, coreEuler.order);
    art.satellites.forEach(({ mesh: moon, target }, i) => {
      const body = bodies[i]!;
      moon.position.copy(body.position);
      const satEuler = bodyEuler(i + 1, elapsed);
      moon.rotation.set(satEuler.x, satEuler.y, satEuler.z, satEuler.order);
      moon.material.emissive.setHex(target.path === frame.selected ? 0x361c09 : 0);
      if (i === 2) {
        const innerFocus = dive > 0 && selectedIndex === 2 && frame.stageLayer === 4;
        const mat = moon.material as MeshPhongMaterial;
        mat.transparent = innerFocus;
        mat.opacity = innerFocus ? .36 : 1;
        mat.depthWrite = !innerFocus;
      }
    });

    art.belt.position.copy(bodies[1]!.position);
    art.moonlets.forEach(({ mesh, midRadius, speed, phase }) => {
      const ang = phase + elapsed * speed;
      mesh.position.set(midRadius * Math.cos(ang), 0, midRadius * Math.sin(ang));
    });
    art.workspaceBelt.position.copy(bodies[3]!.position);
    art.asteroidShards.forEach(({ mesh, radius, speed, phase }, idx) => {
      const ang = phase + elapsed * speed;
      mesh.position.set(radius * Math.cos(ang), 0, radius * Math.sin(ang));
      mesh.rotation.set(elapsed * .0007 + idx, elapsed * .0011, elapsed * .0005);
    });
    art.workflowGroup.position.copy(bodies[2]!.position);
    art.workflowGroup.visible = dive > 0 && selectedIndex === 2;
    if (art.workflowGroup.visible) {
      const activeLayer = frame.stageLayer;
      art.workflowLayers.forEach((entry, idx) => {
        const isHot = activeLayer === idx + 1;
        entry.loopMat.opacity = isHot ? .96 : activeLayer ? .20 : .42;
        if (entry.meridianMat) entry.meridianMat.opacity = isHot ? .55 : activeLayer ? .08 : .18;
        if (entry.halo) entry.halo.intensity.value = ease(dive * 1.5) * (isHot ? .85 : activeLayer ? .08 : .22);
        if (entry.coreMat) {
          entry.coreMat.opacity = isHot ? .94 : activeLayer ? .14 : .28;
        }
      });
    }
    art.shells.forEach(({ mesh, intensity }, i) => {
      mesh.position.copy(anchor);
      mesh.visible = dive > 0 && selectedIndex === 0;
      intensity.value = ease(dive * 1.8) * (.65 - i * .12);
    });

    eye.copy(world.eye);
    focus.copy(world.focus);
    camera.setViewOffset(width, height, (.5 - cx) * width, (.5 - cy) * height, width, height);
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    drawn = true;
    right.setFromMatrixColumn(camera.matrixWorld, 0);

    coreScreen.copy(art.core.position).project(camera);
    coreEdge.copy(art.core.position).addScaledVector(right, coreRadius).project(camera);
    coreX = (.5 + coreScreen.x / 2) * width;
    coreY = (.5 - coreScreen.y / 2) * height;
    coreR = Math.abs(coreEdge.x - coreScreen.x) * width / 2;

    const projected = projectBodies(eye, camera, right, width, height, bodies);
    lastCandidates = projected.map(({ node, z }) => ({
      path: node.path, x: node.x, y: node.y, radius: node.radius, visible: node.visible, z,
    }));
    lastCoreZ = coreScreen.z;

    lastPose = world;
    return projected.map(({ node }) => node);
  }

  return {
    resize,
    render,
    pose: () => lastPose,
    pick(x: number, y: number): PublicPath | undefined {
      if (!drawn || dead || unavailable || x < 0 || x > width || y < 0 || y > height) return undefined;
      if (coreX === undefined || coreY === undefined || coreR === undefined || lastCoreZ === undefined) return undefined;
      return pickBody(lastCandidates, { x: coreX, y: coreY, radius: coreR, z: lastCoreZ }, x, y);
    },
    core(): { x: number; y: number; radius: number } | undefined {
      if (coreX === undefined || coreY === undefined || coreR === undefined) return undefined;
      return { x: coreX, y: coreY, radius: coreR };
    },
    dispose() {
      if (dead) return;
      dead = true;
      canvas.removeEventListener("webglcontextlost", handleLoss);
      scene.remove(art.root);
      disposeArt(art.root);
      renderer.dispose();
    },
    simplify() {
      if (simple || dead || unavailable) return;
      const cheaper = makeArt(true, 1);
      scene.remove(art.root);
      disposeArt(art.root);
      art = cheaper;
      scene.add(art.root);
      simple = true;
      resize(width, height);
    },
  };
}
