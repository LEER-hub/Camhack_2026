import type Phaser from 'phaser';
import type { OverlaySignal, PlaybackSample, PlayerSnapshot, Vec2 } from '../../contracts/index';

export interface GameGraphics {
  update(player: PlayerSnapshot, samples: readonly PlaybackSample[], signals: readonly OverlaySignal[], won: boolean): void;
  destroy(): void;
}

interface GhostVisual {
  readonly color: number;
  readonly points: Vec2[];
  readonly label: Phaser.GameObjects.Text;
}

const COLORS = [0xffc56d, 0xb6a0ff] as const;

function remember(points: Vec2[], point: Vec2): void {
  const previous = points.at(-1);
  const distance = previous ? Math.hypot(point.x - previous.x, point.y - previous.y) : Infinity;
  if (distance > 100) points.length = 0;
  if (distance > 3) points.push({ x: point.x, y: point.y });
  if (points.length > 8) points.shift();
}

/** Purely visual Phaser adapter. Simulation and effect bodies remain scene-owned. */
export function createGraphics(scene: Phaser.Scene): GameGraphics {
  const trails = scene.add.graphics().setDepth(3);
  const ghosts = scene.add.graphics().setDepth(4);
  const effects = scene.add.graphics().setDepth(6);
  const victory = scene.add.text(480, 112, 'ECHO BRIDGE COMPLETE', {
    fontFamily: 'monospace', fontSize: '24px', fontStyle: 'bold', color: '#d8fff0',
    backgroundColor: '#102c30', padding: { x: 20, y: 12 },
  }).setOrigin(0.5).setDepth(20).setVisible(false);
  const visuals = new Map<string, GhostVisual>();
  const playerTrail: Vec2[] = [];
  let victoryStarted: number | null = null;
  let destroyed = false;

  const drawTrail = (points: readonly Vec2[], color: number): void => {
    for (let i = 0; i < points.length; i += 1) {
      const point = points[i]!;
      trails.fillStyle(color, (i + 1) / points.length * 0.12);
      trails.fillRoundedRect(point.x - 10, point.y - 14, 20, 28, 4);
    }
  };

  return {
    update(player, samples, signals, won): void {
      if (destroyed) return;
      const now = scene.time.now;
      trails.clear();
      ghosts.clear();
      effects.clear();
      remember(playerTrail, player.position);
      drawTrail(playerTrail, 0x8bf4cb);

      const active = new Set(samples.map(sample => sample.trackId));
      for (const [id, visual] of visuals) {
        if (!active.has(id)) {
          visual.label.destroy();
          visuals.delete(id);
        }
      }
      for (const sample of samples) {
        let visual = visuals.get(sample.trackId);
        if (!visual) {
          visual = {
            color: COLORS[visuals.size % COLORS.length]!, points: [],
            label: scene.add.text(0, 0, '', {
              fontFamily: 'monospace', fontSize: '11px', color: '#e1e9f5',
              backgroundColor: '#111c2b', padding: { x: 4, y: 2 },
            }).setOrigin(0.5, 1).setDepth(7),
          };
          visuals.set(sample.trackId, visual);
        }
        const { x, y } = sample.snapshot.position;
        const opacity = sample.finished ? 0.22 : 0.5;
        remember(visual.points, sample.snapshot.position);
        drawTrail(visual.points, visual.color);
        ghosts.fillStyle(visual.color, opacity);
        ghosts.fillRoundedRect(x - 14, y - 19, 28, 38, 4);
        ghosts.lineStyle(2, visual.color, sample.finished ? 0.4 : 0.95);
        ghosts.strokeRoundedRect(x - 14, y - 19, 28, 38, 4);
        ghosts.fillStyle(0x101b2a, 0.9);
        ghosts.fillRect(x + sample.snapshot.facing * 7 - 2, y - 9, 4, 5);
        const direction = Math.sign(sample.snapshot.velocity.x);
        if (direction) {
          ghosts.lineStyle(2, visual.color, 0.8);
          ghosts.lineBetween(x, y + 26, x + direction * 14, y + 26);
          ghosts.lineBetween(x + direction * 14, y + 26, x + direction * 9, y + 22);
        }
        visual.label.setPosition(x, y - 25).setText(`ECHO ${sample.trackId}`).setAlpha(sample.finished ? 0.35 : 0.9);
      }

      for (const signal of signals) {
        const { x, y } = signal.position;
        const pulse = (Math.sin(now / 180) + 1) / 2;
        effects.fillStyle(0x94ffe0, 0.06 + pulse * 0.06);
        effects.fillCircle(x, y, 26 + pulse * 7);
        effects.lineStyle(2, 0x94ffe0, 0.5 + pulse * 0.3);
        effects.strokeRoundedRect(x - 48, y, 96, 12, 3);
        effects.lineStyle(1, 0xc8fff0, 0.3);
        effects.strokeCircle(x, y, 20 + pulse * 9);
      }

      if (won && victoryStarted === null) victoryStarted = now;
      if (!won) victoryStarted = null;
      victory.setVisible(won);
      if (victoryStarted !== null) {
        const age = Math.min((now - victoryStarted) / 1000, 1);
        if (age < 1) {
          for (let i = 0; i < 20; i += 1) {
            const angle = i / 20 * Math.PI * 2;
            const radius = 30 + age * 150;
            effects.fillStyle(i % 2 ? 0xffc56d : 0x8bf4cb, 1 - age);
            effects.fillCircle(player.position.x + Math.cos(angle) * radius, player.position.y + Math.sin(angle) * radius + age * age * 45, 3);
          }
        }
      }
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      for (const visual of visuals.values()) visual.label.destroy();
      visuals.clear();
      playerTrail.length = 0;
      trails.destroy(); ghosts.destroy(); effects.destroy(); victory.destroy();
    },
  };
}
