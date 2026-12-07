import { describe, expect, it } from 'vitest';
import type { FloorAgent } from '@/types/api';
import {
  CHARACTERS,
  COLUMNS,
  DEPARTMENTS,
  ROOM_D,
  ROOM_W,
  characterOf,
  departmentIndex,
  desks,
  placeAgents,
  restingPose,
  roomAt,
  roomDoor,
  route,
  speechBubbles,
  targetOf,
} from '@/components/office/officeLayout';

const agent = (overrides: Partial<FloorAgent>): FloorAgent => ({
  id: 1,
  name: 'Dev',
  job_title: 'Developer',
  avatar: 'blue',
  department: 'engineering',
  runtime: 'github',
  hands_off_to: null,
  default_repository: '',
  state: 'idle',
  run: null,
  ...overrides,
});

describe('officeLayout', () => {
  it('gives every department its own room and sends unknown ones to operations', () => {
    expect(new Set(DEPARTMENTS.map(departmentIndex)).size).toBe(DEPARTMENTS.length);
    expect(departmentIndex('legal')).toBe(departmentIndex('operations'));
  });

  it('places agents of one department at different desks of its room', () => {
    const placements = placeAgents([
      agent({ id: 1 }),
      agent({ id: 2 }),
      agent({ id: 3, department: 'design' }),
    ]);
    const first = placements.get(1)!;
    const second = placements.get(2)!;
    expect(first.room).toBe(second.room);
    expect(first.desk).not.toEqual(second.desk);
    expect(placements.get(3)!.room).toBe(departmentIndex('design'));
    for (const desk of desks(first.room)) expect(roomAt(desk.chair)).toBe(first.room);
  });

  it('seats working and paused agents, sends idle ones to the lounge in the hall', () => {
    const placement = placeAgents([agent({})]).get(1)!;
    expect(targetOf(agent({ state: 'working' }), placement)).toEqual(placement.desk.chair);
    expect(targetOf(agent({ state: 'paused' }), placement)).toEqual(placement.desk.chair);
    expect(roomAt(targetOf(agent({ state: 'idle' }), placement))).toBeNull();
    expect(roomAt(targetOf(agent({ state: 'queued' }), placement))).toBe(placement.room);
    expect(restingPose(agent({ state: 'working' }))).toBe('sit');
    expect(restingPose(agent({ state: 'idle' }))).toBe('idle');
  });

  it('tells the hall from the rooms in both rows', () => {
    expect(roomAt({ x: 1, z: 1 })).toBe(0);
    expect(roomAt({ x: ROOM_W + 1, z: ROOM_D + 6 })).toBe(COLUMNS + 1);
    expect(roomAt({ x: 1, z: ROOM_D + 1 })).toBeNull();
  });

  it('walks out through the door, along the hall and into the other room by its aisle', () => {
    const placement = placeAgents([agent({})]).get(1)!;
    const chair = placement.desk.chair;
    const lounge = placement.lounge;
    const door = roomDoor(placement.room);
    expect(route(chair, lounge)).toEqual([{ x: door.x, z: chair.z }, door, lounge]);
    expect(route(lounge, chair)).toEqual([door, { x: door.x, z: chair.z }, chair]);
    expect(route(lounge, lounge)).toEqual([]);
  });

  it('picks a stable character, from the avatar key when it names one', () => {
    expect(characterOf({ avatar: 'robot', name: 'QA' })).toBe('character-robot');
    const byName = characterOf({ avatar: 'blue', name: 'Dev' });
    expect(CHARACTERS).toContain(byName);
    expect(characterOf({ avatar: 'blue', name: 'Dev' })).toBe(byName);
    expect(characterOf({ avatar: '', name: 'Dev' })).toBe(byName);
    const names = ['Dev', 'QA', 'Design', 'Sales', 'Finance'].map((name) =>
      characterOf({ avatar: '', name }),
    );
    expect(new Set(names).size).toBeGreaterThan(1);
  });

  it('keeps each agent newest message of the last minute as its bubble', () => {
    const now = Date.parse('2026-12-06T12:00:00Z');
    const message = (id: number, agentId: number, at: string, direction = 'from_agent') => ({
      id,
      agent: agentId,
      direction,
      created_at: at,
    });
    const bubbles = speechBubbles(
      [
        message(1, 1, '2026-12-06T11:59:30Z'),
        message(2, 1, '2026-12-06T11:59:50Z'),
        message(3, 2, '2026-12-06T11:58:00Z'),
        message(4, 3, '2026-12-06T11:59:55Z', 'to_agent'),
      ],
      now,
    );
    expect(bubbles.get(1)?.id).toBe(2);
    expect(bubbles.has(2)).toBe(false);
    expect(bubbles.has(3)).toBe(false);
  });
});
