import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  type BufferGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { RoomLayout } from "@/domain/room";

export const WALL_HEIGHT = 2.67;

const paint = (color: number, roughness = 0.82) => new MeshStandardMaterial({ color, roughness });
type Surface = MeshStandardMaterial | MeshBasicMaterial;

function plankTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const tones = ["#7b5744", "#765240", "#805d49", "#6e4e3f", "#86624d"];
  for (let row = 0; row < 12; row++) {
    const y = Math.round(row * 512 / 12);
    const height = Math.ceil(512 / 12);
    ctx.fillStyle = tones[row % tones.length];
    ctx.fillRect(0, y, 512, height);
    ctx.fillStyle = "#483329";
    ctx.fillRect(0, y, 512, 1.5);
    const joint = (row * 191 + 107) % 512;
    ctx.fillRect(joint, y, 1.5, height);
    for (let stripe = 4; stripe < height; stripe += 3) {
      ctx.strokeStyle = (stripe + row) % 2 ? "#2d1a131b" : "#edb98e1d";
      ctx.beginPath();
      ctx.moveTo(0, y + stripe);
      ctx.bezierCurveTo(128, y + stripe - 3, 330, y + stripe + 4, 512, y + stripe);
      ctx.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

function fabricTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#aaa6a2";
  ctx.fillRect(0, 0, 64, 64);
  for (let index = 0; index < 64; index += 2) {
    ctx.fillStyle = "#37343522";
    ctx.fillRect(index, 0, 1, 64);
    ctx.fillStyle = "#17161636";
    ctx.fillRect(0, index, 64, 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(4, 4);
  return texture;
}

function driver(parent: Group, rim: Surface, cone: Surface, cap: Surface,
  radius: number, x: number, y: number, z: number) {
  const frame = new Mesh(new CylinderGeometry(radius, radius, 0.018, 20), rim);
  frame.rotation.x = Math.PI / 2;
  frame.position.set(x, y, z);
  parent.add(frame);
  const membrane = new Mesh(new CircleGeometry(radius * 0.79, 20), cone);
  membrane.position.set(x, y, z + 0.011);
  parent.add(membrane);
  const center = new Mesh(new CircleGeometry(radius * 0.32, 16), cap);
  center.position.set(x, y, z + 0.012);
  parent.add(center);
}

export function buildCinemaRoom(layout: RoomLayout, kitId: string, receiverId: string) {
  const { width, depth, listenerZ, screenWidth: frameWidth, screenZ, speakers } = layout;
  const scene = new Scene();
  const room = new Group();
  const enclosure = new Group();
  scene.add(room, enclosure);
  enclosure.visible = false;
  const geometryBySize = new Map<string, BufferGeometry>();

  function box(parent: Group, material: Surface, w: number, h: number, d: number,
    x: number, y: number, z: number, bevel = 0) {
    const dimensions = [w, h, d, bevel].join(":");
    let geometry = geometryBySize.get(dimensions);
    if (!geometry) {
      geometry = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new BoxGeometry(w, h, d);
      geometryBySize.set(dimensions, geometry);
    }
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const woodMap = plankTexture();
  const fabricMap = fabricTexture();
  const floor = new MeshStandardMaterial({ map: woodMap, roughness: 0.78, color: 0xe4bc9d });
  const charcoal = paint(0x272a2b);
  const opaqueBlack = paint(0x171b1c);
  const shell = paint(0x484244, 0.91);
  const acoustic = new MeshStandardMaterial({ map: fabricMap, color: 0x51484d, roughness: 0.96 });
  const rug = new MeshStandardMaterial({ map: fabricMap, color: 0x4d525b, roughness: 1 });
  const rugBinding = paint(0x2f333b, 1);
  const walnut = paint(0x6a4835, 0.68);
  const wallWood = paint(0x4c352c, 0.75);
  const brighterSlat = paint(0x674b3b, 0.74);
  const copper = paint(0x976345, 0.52);
  const upholstery = paint(0xad7150, 0.79);
  const cushion = paint(0x986346, 0.86);
  const seam = paint(0xbb825c, 0.88);
  const LED = new MeshBasicMaterial({ color: 0xefb773, toneMapped: false });
  const quietLED = new MeshBasicMaterial({ color: 0xbf7343, toneMapped: false });

  const front = -depth / 2;
  const left = -width / 2;
  const height = WALL_HEIGHT;
  box(room, charcoal, width + 0.2, 0.25, depth + 0.2, 0, -0.15, 0, 0.055);
  box(room, floor, width, 0.075, depth, 0, -0.038, 0);
  box(room, copper, width + 0.12, 0.022, 0.09, 0, -0.085, depth / 2 + 0.055);
  box(room, copper, 0.09, 0.022, depth + 0.11, width / 2 + 0.055, -0.085, 0);

  box(room, shell, width + 0.14, height, 0.12, 0, height / 2, front - 0.065, 0.025);
  box(room, shell, 0.12, height, depth + 0.05, left - 0.066, height / 2, 0, 0.025);
  box(enclosure, shell, 0.12, height, depth + 0.05, -left + 0.066, height / 2, 0, 0.025);
  box(enclosure, shell, width + 0.14, height, 0.12, 0, height / 2, -front + 0.065, 0.025);
  box(enclosure, charcoal, width + 0.15, 0.12, depth + 0.15, 0, height + 0.06, 0);

  const panelCount = Math.min(11, Math.max(3, Math.round(depth / 0.68)));
  const panelPitch = (depth - 0.18) / panelCount;
  for (let index = 0; index < panelCount; index++) {
    const z = front + 0.09 + (index + 0.5) * panelPitch;
    const panelHeight = index % 3 === 1 ? height - 0.55 : height - 0.35;
    box(room, index % 3 === 1 ? wallWood : acoustic, 0.043, panelHeight, panelPitch - 0.05,
      left + 0.023, 1.35, z, 0.019);
    box(enclosure, acoustic, 0.043, panelHeight, panelPitch - 0.05,
      -left - 0.023, 1.35, z, 0.019);
  }
  const slats = Math.min(24, Math.max(10, Math.round(width / 0.16)));
  for (let index = 0; index < slats; index++) {
    const x = (index - (slats - 1) / 2) * width / slats;
    box(room, index % 3 === 1 ? brighterSlat : wallWood,
      width / slats * 0.62, height - 0.13, 0.035, x, height / 2, front + 0.021);
  }

  box(room, charcoal, 0.18, 0.14, depth, left + 0.04, height - 0.088, 0, 0.015);
  box(room, LED, 0.043, 0.024, depth * 0.94, left + 0.135, height - 0.17, 0);
  box(room, LED, width * 0.96, 0.027, 0.042, 0, height - 0.17, front + 0.10);
  box(room, quietLED, 0.029, 0.055, depth * 0.95, left + 0.09, 0.105, 0);
  box(enclosure, LED, 0.044, 0.024, depth * 0.94, -left - 0.135, height - 0.17, 0);

  const frameHeight = frameWidth / 2.36;
  const frameY = 0.83 + frameHeight / 2;
  const frameZ = screenZ - 0.038;
  box(room, opaqueBlack, frameWidth + 0.09, frameHeight + 0.09, 0.07, 0, frameY, frameZ, 0.026);
  const projection = new MeshBasicMaterial({ color: 0xac9a90, toneMapped: false });
  const screen = new Mesh(new PlaneGeometry(frameWidth, frameHeight), projection);
  screen.position.set(0, frameY, frameZ + 0.038);
  room.add(screen);

  const consoleDepth = Math.min(0.36, depth * 0.13);
  const consoleWidth = Math.min(width * 0.56, 2.53);
  const consoleZ = speakers.find(({ role }) => role === "center")?.z ?? front + consoleDepth * 0.5;
  box(room, opaqueBlack, consoleWidth * 0.93, 0.12, consoleDepth * 0.9, 0, 0.12, consoleZ, 0.02);
  box(room, walnut, consoleWidth, 0.28, consoleDepth, 0, 0.28, consoleZ, 0.036);
  for (const side of [-1, 1]) {
    box(room, charcoal, consoleWidth * 0.31, 0.14, 0.022,
      side * consoleWidth * 0.31, 0.28, consoleZ + consoleDepth * 0.5, 0.01);
  }
  const receiverWidth = receiverId.endsWith("7") ? 0.50 : 0.43;
  const receiverZ = consoleZ + consoleDepth * 0.5 - 0.05;
  box(room, opaqueBlack, Math.min(receiverWidth, consoleWidth * 0.32), 0.097, 0.16, 0, 0.28, receiverZ, 0.014);
  box(room, quietLED, 0.13, 0.011, 0.006, 0, 0.281, receiverZ + 0.083);

  const rugWidth = width * 0.71;
  const rugDepth = depth * 0.69;
  const rugZ = -depth * 0.04;
  box(room, rugBinding, rugWidth + 0.065, 0.026, rugDepth + 0.065, 0, 0.013, rugZ, 0.01);
  box(room, rug, rugWidth, 0.024, rugDepth, 0, 0.027, rugZ, 0.008);

  const modelScale = Math.min(1, width / 3.6, depth / 3.4);
  const seatCount = width >= 3.3 ? 3 : 2;
  const seatWidth = 0.70 * modelScale;
  for (let index = 0; index < seatCount; index++) {
    const seat = new Group();
    seat.position.set((index - (seatCount - 1) / 2) * seatWidth * 1.04, 0.04, listenerZ);
    seat.scale.setScalar(modelScale);
    room.add(seat);

    box(seat, opaqueBlack, 0.62, 0.16, 0.68, 0, 0.14, 0, 0.04);
    box(seat, upholstery, 0.7, 0.27, 0.85, 0, 0.24, 0, 0.085);
    box(seat, cushion, 0.53, 0.14, 0.59, 0, 0.41, -0.10, 0.064);
    box(seat, upholstery, 0.57, 0.59, 0.20, 0, 0.62, 0.25, 0.081).rotation.x = -0.13;
    box(seat, seam, 0.53, 0.17, 0.21, 0, 0.945, 0.29, 0.065);
    for (const side of [-1, 1]) {
      box(seat, upholstery, 0.14, 0.19, 0.67, side * 0.32, 0.49, -0.013, 0.059);
      const cup = new Mesh(new CylinderGeometry(0.043, 0.043, 0.009, 14), charcoal);
      cup.position.set(side * 0.32, 0.587, -0.247);
      seat.add(cup);
    }
  }

  const reference = kitId === "reference";
  const cabinet = reference ? paint(0x353a46, 0.6) : walnut;
  const frontPanel = paint(0x303236, 0.68);
  const surround = paint(0x121518, 0.9);
  const membrane = paint(reference ? 0x484a64 : 0x715844, 0.62);
  const tweeter = paint(reference ? 0x8f8f9e : 0xc48966, 0.5);
  for (const { role, x, z } of speakers) {
    const speaker = new Group();
    speaker.scale.setScalar(modelScale);
    speaker.position.set(x, 0.027, z);
    speaker.rotation.y = Math.atan2(-x, listenerZ - z);
    room.add(speaker);
    if (role === "center") {
      speaker.position.y = 0.42;
      box(speaker, cabinet, 0.46, 0.16, 0.24, 0, 0.08, 0, 0.028);
      for (const side of [-1, 1]) driver(speaker, surround, membrane, tweeter, 0.054, side * 0.113, 0.081, 0.125);
    } else if (role === "subwoofer") {
      box(speaker, cabinet, reference ? 0.45 : 0.39, 0.45, 0.4, 0, 0.23, 0, 0.042);
      driver(speaker, surround, membrane, frontPanel, reference ? 0.161 : 0.131, 0, 0.24, 0.208);
    } else {
      const frontSpeaker = role.startsWith("front");
      const tower = frontSpeaker && reference;
      const boxHeight = tower ? 1.15 : frontSpeaker ? 0.46 : 0.36;
      const boxWidth = tower ? 0.29 : frontSpeaker ? 0.245 : 0.19;
      const cabinetDepth = tower ? 0.29 : 0.23;
      const standHeight = tower ? 0.06 : frontSpeaker ? 0.54 : 0.87;
      box(speaker, opaqueBlack, boxWidth * 1.13, 0.046, cabinetDepth * 1.13, 0, 0.023, 0, 0.013);
      if (!tower) box(speaker, charcoal, 0.056, standHeight, 0.057, 0, standHeight * 0.5, 0);
      box(speaker, cabinet, boxWidth, boxHeight, cabinetDepth, 0, standHeight + boxHeight * 0.5, 0, 0.021);
      box(speaker, frontPanel, boxWidth * 0.93, boxHeight * 0.94, 0.021,
        0, standHeight + boxHeight * 0.5, cabinetDepth * 0.5 + 0.006, 0.012);
      const face = cabinetDepth * 0.5 + 0.02;
      driver(speaker, surround, membrane, tweeter, boxWidth * 0.115, 0, standHeight + boxHeight * 0.81, face);
      driver(speaker, surround, membrane, tweeter, boxWidth * 0.28, 0, standHeight + boxHeight * 0.51, face);
      if (tower) driver(speaker, surround, membrane, tweeter, boxWidth * 0.29, 0, standHeight + boxHeight * 0.31, face);
    }
  }

  const fill = new HemisphereLight(0xffedd5, 0x5f4e52, 1.35);
  const key = new DirectionalLight(0xffdbbd, 2.5);
  key.position.set(width * 0.62, 5.6, depth * 0.39);
  key.castShadow = true;
  const shadowSpan = Math.max(width, depth) * 0.84;
  Object.assign(key.shadow.camera, {
    left: -shadowSpan, right: shadowSpan, top: shadowSpan, bottom: -shadowSpan, near: 0.4, far: 36,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.022;
  key.shadow.bias = -0.00035;
  const screenLight = new PointLight(0xb4cfff, 6.5, depth * 0.82, 2);
  screenLight.position.set(0, frameY, front + Math.min(0.5, depth * 0.19));
  scene.add(fill, key, screenLight);
  const accents = [-0.29, 0.17, 0.38].map((at) => {
    const light = new PointLight(0xf1a665, 10, 4.2, 2);
    light.position.set(left + 0.35, height - 0.38, depth * at);
    scene.add(light);
    return light;
  });

  function setLighting(bright: boolean, inside: boolean) {
    fill.intensity = bright ? 2.16 : 1.35;
    key.intensity = inside ? (bright ? 1.32 : 0.96) : (bright ? 3.6 : 2.5);
    screenLight.intensity = bright ? 3.6 : 6.5;
    accents.forEach((light) => { light.intensity = bright ? 14 : 10; });
  }

  return { scene, enclosure, projection, screen, frameWidth, textures: [woodMap, fabricMap], key, setLighting };
}
