import { speakerRoles, type Configuration, type SpeakerRole } from "./configurator";

export const speakerMarks: Record<SpeakerRole, string> = {
  "front-left": "FL",
  "front-right": "FR",
  center: "C",
  "surround-left": "SL",
  "surround-right": "SR",
  subwoofer: "SUB",
  "rear-left": "RL",
  "rear-right": "RR",
};

type RoomConfiguration = Pick<Configuration, "scheme" | "width" | "depth">;

const positions: Record<SpeakerRole, readonly [number, number]> = {
  "front-left": [-0.36, -0.38],
  "front-right": [0.36, -0.38],
  center: [0, -0.39],
  "surround-left": [-0.42, 0.12],
  "surround-right": [0.42, 0.12],
  subwoofer: [0.29, -0.25],
  "rear-left": [-0.28, 0.4],
  "rear-right": [0.28, 0.4],
};

export function getRoomLayout(configuration: RoomConfiguration) {
  const width = configuration.width / 100;
  const depth = configuration.depth / 100;
  const speakers = speakerRoles[configuration.scheme].map((role) => ({
    role,
    x: positions[role][0] * width,
    z: positions[role][1] * depth,
  }));
  const screenWidth = Math.min(width * 0.71, depth * 0.66, 3.95);
  const screenZ = -depth / 2 + 0.113;
  return { width, depth, listenerZ: depth * 0.12, screenWidth, screenZ, speakers };
}

export type RoomLayout = ReturnType<typeof getRoomLayout>;
