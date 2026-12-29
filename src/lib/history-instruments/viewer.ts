import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createRig } from './build.ts';
import { layer, type Rig } from './kit.ts';
import { radians, type Model } from './models.ts';

export function viewer(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 3, -3, 0.01, 86);
  const room = new RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer);
  const env = pm.fromScene(room, 0.045);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.72;
  room.dispose();
  pm.dispose();
  const key = new T.DirectionalLight(0xffe2b3, 2.02);
  key.position.set(4, 6, 4);
  const rim = new T.DirectionalLight(0xb2e4ff, 1.74);
  rim.position.set(-4, 4, -4);
  scene.add(key, rim, new T.HemisphereLight(0xfffaf0, 0x826b52, 1));
  const ray = new T.Raycaster(),
    cut = new T.Plane(new T.Vector3(0, 0, -1), 0);
  let rig: Rig | undefined,
    aspect = 1,
    focus = -1,
    exposed = false,
    az = 0,
    el = 0,
    zoom = 1;
  const center = new T.Vector3(),
    size = new T.Vector3(),
    frame = new T.Box3(),
    bounds = new T.Box3();
  function resize(w: number, h: number, pixel = 1) {
    renderer.setPixelRatio(pixel);
    renderer.setSize(Math.round(w), Math.round(h), false);
    aspect = w / h;
  }
  function view(x: number, y: number, z: number) {
    az = x;
    el = T.MathUtils.clamp(y, -87, 87);
    zoom = T.MathUtils.clamp(z, 0.53, 4);
  }
  function orient() {
    const lon = radians(az),
      lat = radians(el);
    camera.position
      .set(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat))
      .multiplyScalar(28)
      .add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
  }
  // Fit in camera coordinates at the reference view, keeping scale stable during movement.
  function fit(open: boolean) {
    if (!rig) return;
    const { model: m } = rig;
    exposed = open;
    const old = [az, el];
    az = m.az;
    el = m.el;
    center.set(0, 0, 0);
    orient();
    frame.makeEmpty();
    const matrix = new T.Matrix4(),
      local = new T.Box3();
    for (const val of new Set([m.start, m.other, m.min, m.max])) {
      rig.update(val, 0, +open);
      rig.root.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        matrix.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld);
        frame.union(local.copy(o.geometry.boundingBox).applyMatrix4(matrix));
      });
    }
    frame.getCenter(center).applyMatrix4(camera.matrixWorld);
    frame.getSize(size);
    az = old[0];
    el = old[1];
    cut.constant = center.z;
  }
  function select(i: number) {
    if (!rig) return;
    focus = i;
    rig.parts.forEach((g, j) => {
      for (const mat of g.userData.mats.values() as Iterable<T.MeshStandardMaterial>) {
        if (!mat.userData.base) mat.userData.base = mat.emissive.clone();
        mat.emissive.copy(mat.userData.base);
        if (j === i) mat.emissive.add(new T.Color(0x137e76));
        mat.color.copy(mat.userData.diffuse ?? (mat.userData.diffuse = mat.color.clone()));
        if (i >= 0 && i !== j) mat.color.multiplyScalar(0.48);
      }
    });
  }
  function load(model: Model) {
    if (rig) {
      scene.remove(rig.root);
      rig.dispose();
    }
    rig = createRig(model);
    scene.add(rig.root);
    view(model.az, model.el, 1);
    focus = -1;
    fit(false);
  }
  function draw(v: number, t = 0, open = false, slice = false) {
    if (!rig) return;
    if (open !== exposed) fit(open);
    rig.update(v, t, +open);
    orient();
    let h = Math.max(size.y, size.x / aspect) * 0.555;
    // Expand the frame only when a different angle needs it.
    const temp = new T.Box3(),
      matrix = new T.Matrix4();
    bounds.makeEmpty();
    rig.root.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      matrix.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld);
      bounds.union(temp.copy(o.geometry.boundingBox).applyMatrix4(matrix));
    });
    h =
      Math.max(
        h,
        1.036 * bounds.max.y,
        -1.036 * bounds.min.y,
        (1.036 * bounds.max.x) / aspect,
        (-1.036 * bounds.min.x) / aspect,
      ) / zoom;
    camera.left = -h * aspect;
    camera.right = h * aspect;
    camera.top = h;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    renderer.clippingPlanes = slice ? [cut] : [];
    renderer.render(scene, camera);
  }
  function pick(u: number, v: number) {
    if (!rig) return -1;
    ray.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), camera);
    const hit = ray.intersectObject(rig.root, true).find(({ object, point }) => {
      if (renderer.clippingPlanes.length && cut.distanceToPoint(point) < 0) return false;
      for (let o: T.Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
      return true;
    });
    const i = hit ? layer(hit.object) : -1;
    return i === focus ? -1 : i;
  }
  function dispose() {
    rig?.dispose();
    env.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { resize, load, view, draw, pick, select, dispose };
}
