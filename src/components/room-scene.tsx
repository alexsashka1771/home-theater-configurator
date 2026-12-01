"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Spherical,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Scene,
  type Texture,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { RoomLayout } from "@/domain/room";
import { buildCinemaRoom, WALL_HEIGHT } from "./cinema-room-model";

export type CameraMode = "overview" | "seat";

type OrbitPose = { azimuth: number; polar: number; zoom: number };
const OVERVIEW_FOV = 39;
const overviewTarget = new Vector3(0, 0.78, 0);

function overviewDistance(layout: RoomLayout, aspect: number, pose: OrbitPose) {
  const outward = new Vector3().setFromSphericalCoords(1, pose.polar, pose.azimuth);
  const right = new Vector3(outward.z, 0, -outward.x).normalize();
  const up = new Vector3().crossVectors(outward, right);
  const verticalSlope = Math.tan(OVERVIEW_FOV * Math.PI / 360) * 0.89;
  const halfWidth = layout.width / 2 + 0.12;
  const halfDepth = layout.depth / 2 + 0.12;
  let distance = 0;

  for (const x of [-halfWidth, halfWidth]) {
    for (const z of [-halfDepth, halfDepth]) {
      const wallTop = x < 0 || z < 0 ? WALL_HEIGHT : 1.29;
      for (const y of [-0.28, wallTop]) {
        const edge = new Vector3(x, y, z).sub(overviewTarget);
        const limit = Math.max(Math.abs(edge.dot(right)) / aspect, Math.abs(edge.dot(up)));
        distance = Math.max(distance, edge.dot(outward) + limit / verticalSlope);
      }
    }
  }
  return distance;
}
type SceneController = {
  dispose: () => void;
  setCamera: (mode: CameraMode) => void;
  setLight: (bright: boolean) => void;
  setProjection: (texture: Texture) => void;
};

function disposeScene(scene: Scene) {
  const geometry = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  scene.traverse((object) => {
    if (object instanceof Mesh) {
      geometry.add(object.geometry);
      for (const material of [object.material].flat()) materials.add(material);
    }
  });
  geometry.forEach((item) => item.dispose());
  materials.forEach((item) => item.dispose());
}

function mountCinema(renderer: WebGLRenderer, host: HTMLDivElement, layout: RoomLayout,
  kitId: string, receiverId: string, pose: OrbitPose): SceneController {
  const model = buildCinemaRoom(layout, kitId, receiverId);
  const canvas = renderer.domElement;
  const span = Math.max(layout.width, layout.depth);
  const camera = new PerspectiveCamera(OVERVIEW_FOV, 1, 0.04, span * 9 + 12);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.dampingFactor = 0.16;
  controls.minAzimuthAngle = 0.13;
  controls.maxAzimuthAngle = 1.43;
  controls.minPolarAngle = 0.49;
  controls.maxPolarAngle = 1.42;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.75;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  let mode: CameraMode = "overview";
  let bright = false;
  let fitDistance = 1;
  let frame = 0;
  let alive = true;

  function render() {
    frame = 0;
    if (!alive || canvas.hidden) return;
    if (mode === "overview") {
      controls.update();
      pose.azimuth = controls.getAzimuthalAngle();
      pose.polar = controls.getPolarAngle();
      pose.zoom = controls.getDistance() / fitDistance;
      const distance = overviewDistance(layout, camera.aspect, pose);
      if (Math.abs(distance - fitDistance) > 0.0001) {
        updateFraming(distance);
        placeOverviewCamera();
        camera.lookAt(controls.target);
      }
    }
    renderer.render(model.scene, camera);
  }

  function schedule() {
    if (alive && !frame && !canvas.hidden) frame = requestAnimationFrame(render);
  }

  function updateFraming(distance: number) {
    fitDistance = distance;
    controls.minDistance = fitDistance * 0.59;
    controls.maxDistance = fitDistance * 2.05;
  }

  function placeOverviewCamera() {
    camera.position.setFromSpherical(new Spherical(fitDistance * pose.zoom, pose.polar, pose.azimuth));
    camera.position.add(controls.target);
  }

  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    renderer.setSize(width, height, false);
    if (mode === "seat") {
      camera.position.set(0, 1.20, layout.listenerZ - Math.min(0.31, layout.depth * 0.13));
      const screenDistance = camera.position.distanceTo(model.screen.position);
      const verticalFitting = 2 * Math.atan(model.frameWidth / (2 * screenDistance * camera.aspect)) * 180 / Math.PI;
      camera.fov = Math.max(54, Math.min(103, verticalFitting + 10));
      camera.lookAt(model.screen.position);
    } else {
      camera.fov = OVERVIEW_FOV;
      updateFraming(overviewDistance(layout, camera.aspect, pose));
      controls.target.copy(overviewTarget);
      placeOverviewCamera();
      controls.update();
    }
    camera.updateProjectionMatrix();
    schedule();
  }

  function setCamera(next: CameraMode) {
    if (mode === next) return;
    mode = next;
    const inside = mode === "seat";
    controls.enabled = !inside;
    canvas.tabIndex = inside ? -1 : 0;
    canvas.style.touchAction = inside ? "auto" : "none";
    model.enclosure.visible = inside;
    model.setLighting(bright, inside);
    renderer.shadowMap.needsUpdate = true;
    resize();
  }

  function setLight(next: boolean) {
    bright = next;
    model.setLighting(bright, mode === "seat");
    schedule();
  }

  function setProjection(texture: Texture) {
    model.projection.map = texture;
    model.projection.color.setHex(0xffffff);
    model.projection.needsUpdate = true;
    schedule();
  }

  function handleKeys(event: KeyboardEvent) {
    if (mode !== "overview") return;
    switch (event.key) {
      case "ArrowLeft": controls.rotateLeft(0.12); break;
      case "ArrowRight": controls.rotateLeft(-0.12); break;
      case "ArrowUp": controls.rotateUp(0.10); break;
      case "ArrowDown": controls.rotateUp(-0.10); break;
      case "+": case "=": controls.dollyIn(1 / 1.16); break;
      case "-": controls.dollyOut(1 / 1.16); break;
      default: return;
    }
    event.preventDefault();
    controls.update();
    schedule();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener("change", schedule);
  canvas.addEventListener("keydown", handleKeys);
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "3D-зал. Стрелки поворачивают камеру, плюс и минус меняют масштаб.");
  resize();

  return {
    setCamera,
    setLight,
    setProjection,
    dispose() {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.removeEventListener("change", schedule);
      controls.dispose();
      canvas.removeEventListener("keydown", handleKeys);
      canvas.removeAttribute("tabindex");
      canvas.removeAttribute("aria-label");
      model.key.shadow.dispose();
      model.textures.forEach((texture) => texture.dispose());
      disposeScene(model.scene);
    },
  };
}

export default function RoomScene({ layout, onStatus, kitId, receiverId, cameraMode, bright }: {
  layout: RoomLayout;
  onStatus: (available: boolean) => void;
  kitId: string;
  receiverId: string;
  cameraMode: CameraMode;
  bright: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const renderer = useRef<WebGLRenderer | null>(null);
  const controller = useRef<SceneController | null>(null);
  const projection = useRef<Texture | null>(null);
  const pose = useRef<OrbitPose>({ azimuth: 0.57, polar: 1.02, zoom: 1 });
  const [contextVersion, setContextVersion] = useState(0);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) {
      onStatus(false);
      return;
    }

    const output = new WebGLRenderer({ canvas, context });
    output.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
    output.shadowMap.type = PCFShadowMap;
    node.prepend(canvas);
    renderer.current = output;
    canvas.addEventListener("webglcontextlost", handleLost);
    canvas.addEventListener("webglcontextrestored", handleRestore);
    onStatus(true);
    let live = true;

    const texture = new TextureLoader().load("/media/cinema-projection.webp", (loaded) => {
      if (!live) return;
      projection.current = loaded;
      controller.current?.setProjection(loaded);
      canvas.dataset.projection = "ready";
    }, undefined, () => {
      if (live) canvas.dataset.projection = "fallback";
    });
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(4, output.capabilities.getMaxAnisotropy());

    function handleLost(event: Event) {
      event.preventDefault();
      canvas.hidden = true;
      onStatus(false);
    }

    function handleRestore() {
      canvas.hidden = false;
      onStatus(true);
      setContextVersion((version) => version + 1);
    }

    return () => {
      live = false;
      canvas.removeEventListener("webglcontextlost", handleLost);
      canvas.removeEventListener("webglcontextrestored", handleRestore);
      canvas.remove();
      texture.dispose();
      projection.current = null;
      output.dispose();
      renderer.current = null;
    };
  }, [onStatus]);

  useEffect(() => {
    const node = host.current;
    const output = renderer.current;
    if (!node || !output || output.domElement.hidden) return;
    const mounted = mountCinema(output, node, layout, kitId, receiverId, pose.current);
    controller.current = mounted;
    if (projection.current) mounted.setProjection(projection.current);

    return () => {
      mounted.dispose();
      controller.current = null;
    };
  }, [layout, kitId, receiverId, contextVersion]);

  useEffect(() => { controller.current?.setCamera(cameraMode); }, [cameraMode, layout, kitId, receiverId, contextVersion]);
  useEffect(() => { controller.current?.setLight(bright); }, [bright, layout, kitId, receiverId, contextVersion]);

  return <div className="room-scene" ref={host} />;
}
