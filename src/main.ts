import './style.css';
import { createGame, type GameHandle } from './game/createGame';
import { createTimeline } from './features/timeline/index';

const stage = document.querySelector<HTMLElement>('#game-stage');
const reset = document.querySelector<HTMLButtonElement>('#reset-game');
const timelineMount = document.querySelector<HTMLElement>('#timeline-mount');
if (!stage || !reset || !timelineMount) throw new Error('The game page is missing its required mount points.');

let game: GameHandle | undefined;
const timeline = createTimeline(timelineMount, (command) => {
  game?.command(command);
  if (command.type !== 'seek' && command.type !== 'speed') stage.focus({ preventScroll: true });
});

game = createGame(stage, ({ tick, player, timeline: state }) => {
  // Numeric diagnostics for browser QA, independent of the visible game interface.
  stage.dataset.tick = String(tick);
  stage.dataset.playerX = player.position.x.toFixed(2);
  stage.dataset.playerY = player.position.y.toFixed(2);
  stage.dataset.grounded = String(player.grounded);
  stage.dataset.won = String(state.won);
  timeline.update(state);
  reset.textContent = state.won ? 'Play again' : 'Restart room';
});

const onReset = (): void => {
  game?.reset();
  stage.focus({ preventScroll: true });
};
reset.addEventListener('click', onReset);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    reset.removeEventListener('click', onReset);
    timeline.destroy();
    game?.destroy();
  });
}
