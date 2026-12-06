import type { FloorAgent } from '../../types/api';

/**
 * Where everything sits in the 3D office, in metres on the floor plane (x to the right, z towards the
 * viewer). Pure functions, so the plan is tested without WebGL.
 */

export const DEPARTMENTS = [
  'engineering',
  'product',
  'design',
  'operations',
  'commercial',
  'marketing',
  'finance',
  'customer_success',
] as const;

export const COLUMNS = 4;
export const ROOM_W = 6;
export const ROOM_D = 5;
export const HALL_D = 4;
export const FLOOR_W = COLUMNS * ROOM_W;
export const FLOOR_D = ROOM_D * 2 + HALL_D;

export type Point = { x: number; z: number };
export type Desk = Point & { chair: Point };
export type Pose = 'sit' | 'walk' | 'idle';

/** Top-left corner of a department's room: the first row faces the hall from above, the second from below. */
export function roomOrigin(index: number): Point {
  const row = Math.floor(index / COLUMNS);
  return { x: (index % COLUMNS) * ROOM_W, z: row === 0 ? 0 : ROOM_D + HALL_D };
}

export function roomCenter(index: number): Point {
  const origin = roomOrigin(index);
  return { x: origin.x + ROOM_W / 2, z: origin.z + ROOM_D / 2 };
}

/** The room's opening onto the hall, where people walk in and out. */
export function roomDoor(index: number): Point {
  const origin = roomOrigin(index);
  const row = Math.floor(index / COLUMNS);
  return { x: origin.x + ROOM_W / 2, z: row === 0 ? ROOM_D : ROOM_D + HALL_D };
}

/**
 * Four desks per room in two rows on either side of a central aisle. The chair sits behind each
 * desk (smaller z), so whoever works there faces the camera.
 */
export function desks(index: number): Desk[] {
  const origin = roomOrigin(index);
  const spots: Desk[] = [];
  for (const dz of [1.6, 3.4]) {
    for (const dx of [1.6, 4.4]) {
      const desk = { x: origin.x + dx, z: origin.z + dz };
      spots.push({ ...desk, chair: { x: desk.x, z: desk.z - 0.6 } });
    }
  }
  return spots;
}

/** Spots along the hall where agents with nothing to do stand around the coffee corner. */
export function loungeSpot(slot: number): Point {
  const z = ROOM_D + HALL_D / 2;
  return { x: FLOOR_W / 2 - 2.5 + (slot % 6) * 1, z: z + (Math.floor(slot / 6) % 2) * 0.9 - 0.45 };
}

export function departmentIndex(department: string): number {
  const index = DEPARTMENTS.indexOf(department as (typeof DEPARTMENTS)[number]);
  return index === -1 ? DEPARTMENTS.indexOf('operations') : index;
}

export type Placement = { room: number; desk: Desk; lounge: Point };

/** Each agent gets a desk in its department's room (in order, wrapping when a room is full) and a lounge spot. */
export function placeAgents(agents: FloorAgent[]): Map<number, Placement> {
  const taken = new Map<number, number>();
  const placements = new Map<number, Placement>();
  agents.forEach((agent, slot) => {
    const room = departmentIndex(agent.department);
    const used = taken.get(room) ?? 0;
    taken.set(room, used + 1);
    const spots = desks(room);
    placements.set(agent.id, { room, desk: spots[used % spots.length], lounge: loungeSpot(slot) });
  });
  return placements;
}

/** Where an agent belongs for its state: at its desk while it has work, in the lounge otherwise. */
export function targetOf(agent: FloorAgent, placement: Placement): Point {
  if (agent.state === 'working' || agent.state === 'paused') return placement.desk.chair;
  if (agent.state === 'queued') return { x: placement.desk.x + 0.9, z: placement.desk.z };
  return placement.lounge;
}

/** The animation an agent plays once it reached where it belongs: seated at the desk while working. */
export function restingPose(agent: FloorAgent): Pose {
  return agent.state === 'working' || agent.state === 'paused' ? 'sit' : 'idle';
}

/** Which way an agent faces at rest, as a rotation around the vertical axis: towards the camera. */
export const RESTING_FACING = 0;

/**
 * Waypoints from one spot to another along the room's central aisle, through its door and the
 * hall, so nobody walks through walls or desks.
 */
export function route(from: Point, to: Point): Point[] {
  const fromRoom = roomAt(from);
  const toRoom = roomAt(to);
  const path: Point[] = [];
  if (fromRoom !== null && fromRoom !== toRoom) {
    const door = roomDoor(fromRoom);
    path.push({ x: door.x, z: from.z }, door);
  }
  if (toRoom !== null && fromRoom !== toRoom) {
    const door = roomDoor(toRoom);
    path.push(door, { x: door.x, z: to.z });
  }
  if (toRoom !== null && fromRoom === toRoom && from.x !== to.x) {
    const aisle = roomDoor(toRoom).x;
    path.push({ x: aisle, z: from.z }, { x: aisle, z: to.z });
  }
  path.push(to);
  return path.filter(
    (point, index) =>
      !(index === 0 ? point.x === from.x && point.z === from.z : false) &&
      !(index > 0 && point.x === path[index - 1].x && point.z === path[index - 1].z),
  );
}

export const CHARACTERS = [
  'character-male-a',
  'character-female-a',
  'character-male-c',
  'character-female-c',
  'character-male-e',
  'character-female-e',
  'character-worker',
  'character-robot',
] as const;

/** A stable model per agent, from its avatar key when it names one, otherwise from its name. */
export function characterOf(agent: Pick<FloorAgent, 'avatar' | 'name'>): string {
  const byAvatar = agent.avatar && CHARACTERS.find((name) => name.endsWith(`-${agent.avatar}`));
  if (byAvatar) return byAvatar;
  const hash = [...agent.name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return CHARACTERS[hash % CHARACTERS.length];
}

/** The room a spot lies in, or null when it is in the hall. */
export function roomAt(point: Point): number | null {
  const column = Math.floor(point.x / ROOM_W);
  if (column < 0 || column >= COLUMNS) return null;
  if (point.z >= 0 && point.z < ROOM_D) return column;
  if (point.z > ROOM_D + HALL_D && point.z <= FLOOR_D) return COLUMNS + column;
  return null;
}

export const BUBBLE_MS = 60_000;

/** Each agent's newest message from the last minute, shown as a speech bubble over its head. */
export function speechBubbles<
  M extends { id: number; agent: number; direction: string; created_at: string },
>(messages: M[], now: number): Map<number, M> {
  const latest = new Map<number, M>();
  for (const message of messages) {
    if (message.direction !== 'from_agent') continue;
    if (now - new Date(message.created_at).getTime() > BUBBLE_MS) continue;
    const current = latest.get(message.agent);
    if (!current || current.id < message.id) latest.set(message.agent, message);
  }
  return latest;
}
