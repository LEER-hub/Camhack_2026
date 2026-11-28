import './style.css';
import { createGame } from './game/createGame';

const stage = document.querySelector<HTMLElement>('#game-stage');
const reset = document.querySelector<HTMLButtonElement>('#reset-game');
const featureList = document.querySelector<HTMLOListElement>('#feature-list');
if (!stage || !reset || !featureList) throw new Error('The sandbox page is missing its required mount points.');

const game = createGame(stage, ({ tick, player }) => {
  // Numeric diagnostics for browser QA, independent of the visible game interface.
  stage.dataset.tick = String(tick);
  stage.dataset.playerX = player.position.x.toFixed(2);
  stage.dataset.playerY = player.position.y.toFixed(2);
  stage.dataset.grounded = String(player.grounded);
});

const labels: Record<string, string> = {
  recording: 'Record movement',
  playback: 'Reverse & change speed',
  overlay: 'Layer recordings',
  abilities: 'Create abilities',
};
for (const feature of game.features) {
  const item = document.createElement('li');
  const title = document.createElement('span');
  const status = document.createElement('span');
  title.textContent = labels[feature.id] ?? feature.id;
  status.textContent = feature.status === 'planned' ? 'Planned' : 'Ready';
  status.className = 'feature-status';
  item.title = feature.detail;
  item.dataset.feature = feature.id;
  item.dataset.status = feature.status;
  item.append(title, status);
  featureList.append(item);
}

const onReset = (): void => {
  game.reset();
  stage.focus({ preventScroll: true });
};
reset.addEventListener('click', onReset);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    reset.removeEventListener('click', onReset);
    featureList.replaceChildren();
    game.destroy();
  });
}
