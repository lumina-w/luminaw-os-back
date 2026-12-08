import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Center,
  Html,
  OrbitControls,
  OrthographicCamera,
  useAnimations,
  useGLTF,
} from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { FilterChip, StatusDot, Text } from '@lumina-w/w-ui';
import { useLanguage } from '@/contexts/LanguageContext';
import type { AgentMessage, FloorAgent } from '@/types/api';
import {
  COLUMNS,
  DEPARTMENTS,
  FLOOR_D,
  FLOOR_W,
  HALL_D,
  RESTING_FACING,
  ROOM_D,
  ROOM_W,
  characterOf,
  desks,
  placeAgents,
  restingPose,
  roomOrigin,
  route,
  speechBubbles,
  targetOf,
  type Placement,
  type Point,
} from '@/components/office/officeLayout';

/**
 * The office floor in 3D: one room per department around a central hall, Kenney's CC0 furniture
 * and animated characters (public/office/models). Agents sit at their desk while they work, walk
 * to the coffee corner when idle, and say their latest message in a bubble. Surfaces take their
 * colours from w-ui tokens, re-read whenever the theme changes.
 */

const MODELS = `${import.meta.env.BASE_URL}office/models/`;
const FURNITURE_SCALE = 0.11;
const CHARACTER_SCALE = 1.5;
const WALK_SPEED = 1.6;
const WALL_H = 0.5;
const WALL_T = 0.08;
const DOOR_W = 1.6;

const FURNITURE = [
  'desk',
  'chairDesk',
  'computerScreen',
  'pottedPlant',
  'bookcaseOpen',
  'loungeSofa',
  'tableCoffee',
  'kitchenBar',
  'kitchenCoffeeMachine',
] as const;

const TOKENS = {
  canvas: '--w-color-bg-canvas',
  surface: '--w-color-bg-surface',
  border: '--w-color-border-default',
  wall: '--w-color-border-strong',
  primary: '--w-color-action-primary',
  idle: '--w-color-text-secondary',
  queued: '--w-color-status-warning',
  working: '--w-color-status-success',
  paused: '--w-color-status-danger',
} as const;
type Palette = Record<keyof typeof TOKENS, THREE.Color>;

const STATE_TONE = {
  idle: 'neutral',
  queued: 'warning',
  working: 'success',
  paused: 'danger',
} as const;

/** Resolves a w-ui token to an sRGB colour, whatever CSS colour syntax the theme writes it in. */
function readToken(name: string): THREE.Color {
  const probe = document.createElement('span');
  probe.style.color = `var(${name})`;
  document.body.appendChild(probe);
  const css = getComputedStyle(probe).color;
  probe.remove();
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!context) return new THREE.Color();
  context.fillStyle = css;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
}

function readPalette(): Palette {
  return Object.fromEntries(
    Object.entries(TOKENS).map(([key, token]) => [key, readToken(token)]),
  ) as Palette;
}

/** The token palette, refreshed when the theme provider flips `data-theme` on the document root. */
function usePalette(): Palette {
  const [palette, setPalette] = useState(readPalette);
  useEffect(() => {
    const observer = new MutationObserver(() => setPalette(readPalette()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);
  return palette;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  );
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

function Prop({
  name,
  at,
  rotation = 0,
  scale = FURNITURE_SCALE,
}: {
  name: (typeof FURNITURE)[number];
  at: Point;
  rotation?: number;
  scale?: number;
}) {
  const { scene } = useGLTF(`${MODELS}${name}.glb`);
  const object = useMemo(() => {
    const copy = scene.clone();
    copy.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material = child.material.clone();
        child.material.metalness = 0;
        child.material.roughness = 0.85;
      }
    });
    return copy;
  }, [scene]);
  return (
    <group position={[at.x, 0, at.z]} rotation-y={rotation} scale={scale}>
      <Center disableY>
        <primitive object={object} />
      </Center>
    </group>
  );
}

function Room({ index, label, palette }: { index: number; label: string; palette: Palette }) {
  const origin = roomOrigin(index);
  const openSide = index < COLUMNS ? origin.z + ROOM_D : origin.z;
  const backSide = index < COLUMNS ? origin.z : origin.z + ROOM_D;
  const side = (ROOM_W - DOOR_W) / 2;
  return (
    <group>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[origin.x + ROOM_W / 2, 0.01, origin.z + ROOM_D / 2]}
      >
        <planeGeometry args={[ROOM_W - WALL_T, ROOM_D - WALL_T]} />
        <meshStandardMaterial color={palette.surface} />
      </mesh>
      <Wall
        from={{ x: origin.x, z: backSide }}
        to={{ x: origin.x + ROOM_W, z: backSide }}
        palette={palette}
      />
      <Wall
        from={{ x: origin.x, z: origin.z }}
        to={{ x: origin.x, z: origin.z + ROOM_D }}
        palette={palette}
      />
      <Wall
        from={{ x: origin.x + ROOM_W, z: origin.z }}
        to={{ x: origin.x + ROOM_W, z: origin.z + ROOM_D }}
        palette={palette}
      />
      <Wall
        from={{ x: origin.x, z: openSide }}
        to={{ x: origin.x + side, z: openSide }}
        palette={palette}
      />
      <Wall
        from={{ x: origin.x + ROOM_W - side, z: openSide }}
        to={{ x: origin.x + ROOM_W, z: openSide }}
        palette={palette}
      />
      {desks(index).map((desk) => (
        <group key={`${desk.x}:${desk.z}`}>
          <Prop name="desk" at={desk} />
          <Prop name="computerScreen" at={{ x: desk.x, z: desk.z - 0.05 }} rotation={Math.PI} />
          <Prop name="chairDesk" at={desk.chair} />
        </group>
      ))}
      <Prop
        name="pottedPlant"
        at={{ x: origin.x + 0.4, z: backSide + (index < COLUMNS ? 0.4 : -0.4) }}
      />
      <Prop
        name="bookcaseOpen"
        at={{ x: origin.x + ROOM_W - 0.6, z: backSide + (index < COLUMNS ? 0.25 : -0.25) }}
        rotation={index < COLUMNS ? 0 : Math.PI}
      />
      <Html
        position={[origin.x + ROOM_W / 2, WALL_H + 0.3, backSide]}
        center
        zIndexRange={[10, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <Text variant="caption" tone="secondary" className="whitespace-nowrap">
          {label}
        </Text>
      </Html>
    </group>
  );
}

function Wall({ from, to, palette }: { from: Point; to: Point; palette: Palette }) {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  if (length === 0) return null;
  return (
    <mesh
      position={[(from.x + to.x) / 2, WALL_H / 2, (from.z + to.z) / 2]}
      rotation-y={Math.atan2(to.z - from.z, to.x - from.x) * -1}
    >
      <boxGeometry args={[length + WALL_T, WALL_H, WALL_T]} />
      <meshStandardMaterial color={palette.wall} />
    </mesh>
  );
}

function Lounge() {
  const z = ROOM_D + HALL_D / 2;
  return (
    <group>
      <Prop name="kitchenBar" at={{ x: FLOOR_W / 2, z: ROOM_D + 0.45 }} rotation={Math.PI} />
      <Prop
        name="kitchenCoffeeMachine"
        at={{ x: FLOOR_W / 2, z: ROOM_D + 0.4 }}
        rotation={Math.PI}
      />
      <Prop name="loungeSofa" at={{ x: 2.5, z: z + 1 }} rotation={Math.PI} />
      <Prop name="tableCoffee" at={{ x: 2.5, z }} />
      <Prop name="loungeSofa" at={{ x: FLOOR_W - 2.5, z: z + 1 }} rotation={Math.PI} />
      <Prop name="tableCoffee" at={{ x: FLOOR_W - 2.5, z }} />
      <Prop name="pottedPlant" at={{ x: 0.5, z: ROOM_D + 0.5 }} />
      <Prop name="pottedPlant" at={{ x: FLOOR_W - 0.5, z: ROOM_D + 0.5 }} />
    </group>
  );
}

function Character({
  agent,
  placement,
  palette,
  selected,
  bubble,
  motion,
  onSelect,
  label,
}: {
  agent: FloorAgent;
  placement: Placement;
  palette: Palette;
  selected: boolean;
  bubble: string | null;
  motion: boolean;
  onSelect: () => void;
  label: string;
}) {
  const { scene, animations } = useGLTF(`${MODELS}${characterOf(agent)}.glb`);
  const model = useMemo(() => cloneSkinned(scene), [scene]);
  const root = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, root);
  const target = targetOf(agent, placement);
  const position = useRef<Point>(target);
  const path = useRef<Point[]>([]);
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    const from = position.current;
    if (from.x === target.x && from.z === target.z) return;
    if (!motion) {
      position.current = target;
      path.current = [];
      setWalking(false);
      return;
    }
    path.current = route(from, target);
    setWalking(true);
    // The target is a fresh object every poll; its coordinates are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.x, target.z, motion]);

  const pose = walking ? 'walk' : restingPose(agent);
  useEffect(() => {
    const action = actions[pose];
    action
      ?.reset()
      .setEffectiveTimeScale(motion ? 1 : 0)
      .fadeIn(0.25)
      .play();
    return () => {
      action?.fadeOut(0.25);
    };
  }, [actions, pose, motion]);

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const next = path.current[0];
    if (next) {
      const dx = next.x - position.current.x;
      const dz = next.z - position.current.z;
      const distance = Math.hypot(dx, dz);
      const step = WALK_SPEED * Math.min(delta, 0.1);
      if (distance <= step) {
        position.current = next;
        path.current.shift();
        if (path.current.length === 0) setWalking(false);
      } else {
        position.current = {
          x: position.current.x + (dx / distance) * step,
          z: position.current.z + (dz / distance) * step,
        };
      }
      if (distance > 0) group.rotation.y = Math.atan2(dx, dz);
    } else {
      group.rotation.y = RESTING_FACING;
    }
    group.position.set(position.current.x, 0, position.current.z);
  });

  const ring = selected ? palette.primary : palette[agent.state];
  return (
    <group
      ref={root}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <primitive object={model} scale={CHARACTER_SCALE} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={selected ? [0.34, 0.46, 40] : [0.3, 0.36, 40]} />
        <meshBasicMaterial color={ring} />
      </mesh>
      <Html position={[0, 1.45, 0]} center zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
        <div className="grid justify-items-center gap-(--w-space-1)">
          {bubble && (
            <div className="w-max max-w-56 rounded-(--w-radius-surface) border border-(--w-color-border-default) bg-(--w-color-bg-surface) px-(--w-space-2) py-(--w-space-1)">
              <Text variant="caption" className="line-clamp-3">
                {bubble}
              </Text>
            </div>
          )}
          <div className="rounded-(--w-radius-surface) bg-(--w-color-bg-surface) px-(--w-space-1)">
            <StatusDot tone={STATE_TONE[agent.state]}>
              <Text variant="caption" className="whitespace-nowrap">
                {label}
              </Text>
            </StatusDot>
          </div>
        </div>
      </Html>
    </group>
  );
}

/** An isometric-style camera whose zoom keeps the whole floor in view as the card resizes. */
function FloorCamera() {
  const { size } = useThree();
  const zoom = Math.min(size.width / (FLOOR_W * 1.2), size.height / (FLOOR_D * 1.27));
  return (
    <OrthographicCamera
      makeDefault
      position={[FLOOR_W / 2 + 16, 18, FLOOR_D / 2 + 20]}
      zoom={zoom}
      near={0.1}
      far={200}
    />
  );
}

export interface Office3DProps {
  agents: FloorAgent[];
  messages: AgentMessage[];
  now: number;
  selected: number | null;
  onSelect: (agent: FloorAgent) => void;
  describe: (agent: FloorAgent) => string;
  say: (message: AgentMessage) => string;
}

export default function Office3D({
  agents,
  messages,
  now,
  selected,
  onSelect,
  describe,
  say,
}: Office3DProps) {
  const { t } = useLanguage();
  const palette = usePalette();
  const motion = !usePrefersReducedMotion();
  const placements = useMemo(() => placeAgents(agents), [agents]);
  const bubbles = speechBubbles(messages, now);
  const center: [number, number, number] = [FLOOR_W / 2, 0, FLOOR_D / 2];

  return (
    <div className="grid gap-(--w-space-3)">
      <div
        className="h-[36rem] overflow-hidden rounded-(--w-radius-surface) border border-(--w-color-border-default) bg-(--w-color-bg-canvas)"
        role="img"
        aria-label={t.office.floor.scene3d}
      >
        <Canvas dpr={[1, 2]} frameloop={motion ? 'always' : 'demand'}>
          <FloorCamera />
          <OrbitControls
            target={center}
            enableDamping
            enableRotate
            minPolarAngle={0.35}
            maxPolarAngle={1.15}
            minAzimuthAngle={-0.3}
            maxAzimuthAngle={1.2}
            minZoom={8}
            maxZoom={120}
          />
          <ambientLight intensity={1.6} />
          <directionalLight position={[10, 20, 12]} intensity={1.8} />
          <mesh rotation-x={-Math.PI / 2} position={center}>
            <planeGeometry args={[FLOOR_W + 2, FLOOR_D + 2]} />
            <meshStandardMaterial color={palette.border} />
          </mesh>
          <Suspense fallback={null}>
            {DEPARTMENTS.map((department, index) => (
              <Room
                key={department}
                index={index}
                label={t.work.departments[department] ?? department}
                palette={palette}
              />
            ))}
            <Lounge />
            {agents.map((agent) => {
              const placement = placements.get(agent.id);
              if (!placement) return null;
              const message = bubbles.get(agent.id);
              return (
                <Character
                  key={agent.id}
                  agent={agent}
                  placement={placement}
                  palette={palette}
                  selected={agent.id === selected}
                  bubble={message ? say(message) : null}
                  motion={motion}
                  onSelect={() => onSelect(agent)}
                  label={agent.name}
                />
              );
            })}
          </Suspense>
        </Canvas>
      </div>
      <ul className="flex flex-wrap gap-(--w-space-2)" aria-label={t.office.floor.agentsOnFloor}>
        {agents.map((agent) => (
          <li key={agent.id}>
            <FilterChip
              selected={agent.id === selected}
              onClick={() => onSelect(agent)}
              aria-label={describe(agent)}
            >
              <StatusDot tone={STATE_TONE[agent.state]}>{agent.name}</StatusDot>
            </FilterChip>
          </li>
        ))}
      </ul>
    </div>
  );
}

for (const name of FURNITURE) useGLTF.preload(`${MODELS}${name}.glb`);
