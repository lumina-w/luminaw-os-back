import { useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Text } from '@lumina-w/w-ui';
import type { AgentMessage, FloorAgent } from '../../types/api';

/**
 * The office floor drawn as an SVG scene. Every colour is a w-ui token, so the scene follows the
 * light and dark themes. Agents sit at their desk when idle, walk between the desk and the team
 * board while they work, and say their latest message in a bubble for a short while.
 */

const COLUMNS = 4;
const CELL_W = 240;
const CELL_H = 210;
const TOP = 110;
const BUBBLE_MS = 60_000;

/** Avatar keys an agent can carry, each one a w-ui token. Unknown keys fall back to a stable pick. */
export const AVATAR_TOKENS: Record<string, string> = {
  blue: 'var(--w-color-action-primary)',
  teal: 'var(--w-color-status-success)',
  amber: 'var(--w-color-status-warning)',
  red: 'var(--w-color-status-danger)',
  violet: 'var(--w-color-accent)',
  sky: 'var(--w-color-status-info)',
};
const PALETTE = Object.values(AVATAR_TOKENS);

export function avatarColor(agent: Pick<FloorAgent, 'avatar' | 'name'>): string {
  if (AVATAR_TOKENS[agent.avatar]) return AVATAR_TOKENS[agent.avatar];
  const hash = [...agent.name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return PALETTE[hash % PALETTE.length];
}

const font = (style: string): CSSProperties => ({
  fontFamily: `var(--w-font-${style}-family)`,
  fontSize: `var(--w-font-${style}-size)`,
  fontWeight: `var(--w-font-${style}-weight)`,
});

const STATE_TOKENS: Record<FloorAgent['state'], string> = {
  idle: 'var(--w-color-text-secondary)',
  queued: 'var(--w-color-status-warning)',
  working: 'var(--w-color-status-success)',
  paused: 'var(--w-color-status-danger)',
};

export function sceneSize(count: number) {
  const rows = Math.max(1, Math.ceil(count / COLUMNS));
  const columns = Math.min(Math.max(count, 3), COLUMNS);
  return { width: columns * CELL_W, height: TOP + rows * CELL_H + 20 };
}

function deskOf(index: number, count: number) {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  const { width } = sceneSize(count);
  const inRow = Math.min(COLUMNS, count - row * COLUMNS);
  const offset = (width - inRow * CELL_W) / 2;
  return { x: offset + column * CELL_W + CELL_W / 2, y: TOP + row * CELL_H + 70 };
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    setReduced(Boolean(query?.matches));
  }, []);
  return reduced;
}

/** A small person: head, body in the agent's colour and two legs that swing while walking. */
function Person({ color, walking, motion }: { color: string; walking: boolean; motion: boolean }) {
  const swing = (from: number, to: number) =>
    walking && motion ? (
      <animateTransform
        attributeName="transform"
        type="rotate"
        values={`${from} 0 -6;${to} 0 -6;${from} 0 -6`}
        dur="0.6s"
        repeatCount="indefinite"
      />
    ) : null;
  return (
    <g>
      <g>
        <line
          x1={-5}
          y1={-6}
          x2={-5}
          y2={10}
          stroke="var(--w-color-text-primary)"
          strokeWidth={4}
          strokeLinecap="round"
        />
        {swing(-20, 20)}
      </g>
      <g>
        <line
          x1={5}
          y1={-6}
          x2={5}
          y2={10}
          stroke="var(--w-color-text-primary)"
          strokeWidth={4}
          strokeLinecap="round"
        />
        {swing(20, -20)}
      </g>
      <rect x={-13} y={-34} width={26} height={30} rx={10} fill={color} />
      <circle
        cx={0}
        cy={-46}
        r={12}
        fill="var(--w-color-accent-subtle)"
        stroke={color}
        strokeWidth={2}
      />
      <circle cx={-4} cy={-47} r={1.6} fill="var(--w-color-text-primary)" />
      <circle cx={4} cy={-47} r={1.6} fill="var(--w-color-text-primary)" />
    </g>
  );
}

function Bubble({ text }: { text: string }) {
  return (
    <foreignObject x={-110} y={-140} width={220} height={78}>
      <div className="flex h-full items-end justify-center">
        <div className="rounded-(--w-radius-surface) border border-(--w-color-border-default) bg-(--w-color-bg-surface) px-(--w-space-2) py-(--w-space-1) shadow-(--w-shadow-floating)">
          <Text variant="body-sm" className="line-clamp-3">
            {text}
          </Text>
        </div>
      </div>
    </foreignObject>
  );
}

interface SceneProps {
  agents: FloorAgent[];
  messages: AgentMessage[];
  now: number;
  selected: number | null;
  onSelect: (agent: FloorAgent) => void;
  describe: (agent: FloorAgent) => string;
  say: (message: AgentMessage) => string;
}

export function OfficeScene({
  agents,
  messages,
  now,
  selected,
  onSelect,
  describe,
  say,
}: SceneProps) {
  const motion = !usePrefersReducedMotion();
  const { width, height } = sceneSize(agents.length);
  const board = { x: width / 2, y: 52 };
  const positions = new Map(agents.map((agent, index) => [agent.id, deskOf(index, agents.length)]));

  const latest = new Map<number, AgentMessage>();
  for (const message of messages) {
    if (message.direction !== 'from_agent') continue;
    if (now - new Date(message.created_at).getTime() > BUBBLE_MS) continue;
    const current = latest.get(message.agent);
    if (!current || current.id < message.id) latest.set(message.agent, message);
  }
  const handoffs = [...latest.values()].filter((message) => message.kind === 'handed_off');

  const keyDown = (agent: FloorAgent) => (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(agent);
    }
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full"
      role="group"
      aria-label="Office floor"
    >
      <rect x={0} y={0} width={width} height={height} rx={16} fill="var(--w-color-bg-subtle)" />
      <rect x={0} y={0} width={width} height={TOP - 20} rx={16} fill="var(--w-color-bg-canvas)" />
      <g transform={`translate(${board.x} ${board.y})`} aria-hidden="true">
        <rect
          x={-90}
          y={-30}
          width={180}
          height={56}
          rx={6}
          fill="var(--w-color-bg-surface)"
          stroke="var(--w-color-border-strong)"
          strokeWidth={2}
        />
        {[0, 1, 2].map((line) => (
          <line
            key={line}
            x1={-70}
            y1={-14 + line * 14}
            x2={30 - line * 20}
            y2={-14 + line * 14}
            stroke="var(--w-color-border-emphasis)"
            strokeWidth={4}
            strokeLinecap="round"
          />
        ))}
        <circle
          cx={62}
          cy={-2}
          r={10}
          fill="var(--w-color-status-success-subtle)"
          stroke="var(--w-color-status-success)"
          strokeWidth={2}
        />
      </g>

      {agents.map((agent) => {
        const desk = positions.get(agent.id)!;
        const color = avatarColor(agent);
        const walking = agent.state === 'working';
        const message = latest.get(agent.id);
        const toBoard = `M0,0 C0,-40 ${board.x - desk.x},${board.y - desk.y + 120} ${board.x - desk.x},${board.y - desk.y + 64}`;
        const isSelected = selected === agent.id;
        return (
          <g
            key={agent.id}
            transform={`translate(${desk.x} ${desk.y})`}
            role="button"
            tabIndex={0}
            aria-label={describe(agent)}
            aria-pressed={isSelected}
            onClick={() => onSelect(agent)}
            onKeyDown={keyDown(agent)}
            className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-(--w-color-focus-ring)"
            opacity={agent.state === 'paused' ? 0.55 : 1}
          >
            <rect
              x={-CELL_W / 2 + 12}
              y={-66}
              width={CELL_W - 24}
              height={CELL_H - 14}
              rx={14}
              fill={isSelected ? 'var(--w-color-accent-subtle)' : 'transparent'}
              stroke={isSelected ? 'var(--w-color-border-emphasis)' : 'transparent'}
              strokeWidth={3}
            />
            {/* The agent, drawn first so its desk hides it up to the shoulders. */}
            <g transform="translate(0 -4)">
              {walking && motion ? (
                <g>
                  <animateMotion
                    path={toBoard}
                    dur="7s"
                    repeatCount="indefinite"
                    keyPoints="0;1;1;0;0"
                    keyTimes="0;0.35;0.5;0.85;1"
                    calcMode="linear"
                  />
                  <Person color={color} walking motion={motion} />
                </g>
              ) : (
                <g transform={agent.state === 'queued' ? 'translate(56 12)' : 'translate(0 0)'}>
                  {agent.state === 'queued' && motion && (
                    <animateTransform
                      attributeName="transform"
                      type="translate"
                      values="56 12;56 6;56 12"
                      dur="1s"
                      repeatCount="indefinite"
                    />
                  )}
                  <Person color={color} walking={false} motion={motion} />
                </g>
              )}
            </g>
            {/* Desk and monitor in front of the agent; the screen lights up while it works. */}
            <rect
              x={-60}
              y={18}
              width={120}
              height={14}
              rx={4}
              fill="var(--w-color-border-strong)"
            />
            <rect
              x={-28}
              y={-12}
              width={56}
              height={30}
              rx={4}
              fill={walking ? 'var(--w-color-status-info-subtle)' : 'var(--w-color-bg-inverse)'}
              stroke="var(--w-color-border-strong)"
              strokeWidth={2}
            />
            <rect x={-6} y={18} width={12} height={4} fill="var(--w-color-border-strong)" />
            {agent.state === 'paused' && (
              <text
                x={22}
                y={-46}
                fill="var(--w-color-text-secondary)"
                style={font('label-md')}
                aria-hidden="true"
              >
                z z
              </text>
            )}
            <circle cx={-52} cy={58} r={6} fill={STATE_TOKENS[agent.state]} />
            <text x={-40} y={63} fill="var(--w-color-text-primary)" style={font('heading-xs')}>
              {agent.name}
            </text>
            <text x={-52} y={84} fill="var(--w-color-text-secondary)" style={font('caption')}>
              {agent.job_title || agent.department}
            </text>
            {message && <Bubble text={say(message)} />}
          </g>
        );
      })}

      {motion &&
        handoffs.map((message) => {
          const from = positions.get(message.agent);
          const target = agents.find((agent) => agent.name === message.params.to);
          const to = target ? positions.get(target.id) : undefined;
          if (!from || !to) return null;
          return (
            <g key={`handoff-${message.id}`} aria-hidden="true">
              <path
                d={`M${from.x},${from.y} Q${(from.x + to.x) / 2},${from.y - 90} ${to.x},${to.y}`}
                fill="none"
                stroke="var(--w-color-border-emphasis)"
                strokeWidth={2}
                strokeDasharray="6 6"
              />
              <rect
                x={-9}
                y={-12}
                width={18}
                height={24}
                rx={2}
                fill="var(--w-color-bg-surface)"
                stroke="var(--w-color-text-accent)"
                strokeWidth={2}
              >
                <animateMotion
                  path={`M${from.x},${from.y} Q${(from.x + to.x) / 2},${from.y - 90} ${to.x},${to.y}`}
                  dur="2.5s"
                  repeatCount="indefinite"
                />
              </rect>
            </g>
          );
        })}
    </svg>
  );
}
