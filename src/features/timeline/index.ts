import { SIMULATION_HZ, type TimelineCommand, type TimelineState } from '../../contracts/index';

export interface TimelineView {
  update(state: TimelineState): void;
  destroy(): void;
}

/** Persistent DOM controls: physics telemetry never replaces a focused input. */
export function createTimeline(parent: HTMLElement, onCommand: (command: TimelineCommand) => void): TimelineView {
  const panel = document.createElement('section');
  panel.className = 'timeline-panel';
  panel.setAttribute('aria-labelledby', 'timeline-heading');
  panel.innerHTML = `
    <div class="timeline-heading"><div><p class="eyebrow">Your echoes</p><h2 id="timeline-heading">Record. Layer. Reach the exit.</h2></div><span class="take-count">0 / 2 takes</span></div>
    <p class="timeline-message" role="status" aria-live="polite">Preparing the room…</p>
    <div class="timeline-toolbar">
      <button type="button" data-action="record" class="record-button">Record movement</button>
      <button type="button" data-action="play">Play ghosts</button>
      <button type="button" data-action="reverse" aria-pressed="false">Reverse</button>
      <label class="speed-control">Speed <select aria-label="Ghost playback speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label>
      <button type="button" data-action="clear" class="quiet-button">Clear takes</button>
    </div>
    <div class="timeline-ruler"><span class="timeline-time">0.00 s</span><span class="timeline-duration">0.00 s</span></div>
    <input class="timeline-scrub" type="range" min="0" max="1" step="1" value="0" aria-label="Ghost playback position" />
    <div class="take-lanes"><span data-take="1">Take 1 · empty</span><span data-take="2">Take 2 · empty</span></div>
    <p class="timeline-hint">Save up to two takes. Play them together to create a platform where the ghosts meet. Click the room to move after adjusting playback.</p>`;
  parent.replaceChildren(panel);

  function element<T extends Element>(selector: string): T {
    const found = panel.querySelector<T>(selector);
    if (!found) throw new Error(`Missing timeline element: ${selector}`);
    return found;
  }

  const record = element<HTMLButtonElement>('[data-action="record"]');
  const play = element<HTMLButtonElement>('[data-action="play"]');
  const reverse = element<HTMLButtonElement>('[data-action="reverse"]');
  const clear = element<HTMLButtonElement>('[data-action="clear"]');
  const speed = element<HTMLSelectElement>('select');
  const scrub = element<HTMLInputElement>('.timeline-scrub');
  const message = element<HTMLParagraphElement>('.timeline-message');
  const count = element<HTMLSpanElement>('.take-count');
  const time = element<HTMLSpanElement>('.timeline-time');
  const duration = element<HTMLSpanElement>('.timeline-duration');
  const lanes = [element<HTMLSpanElement>('[data-take="1"]'), element<HTMLSpanElement>('[data-take="2"]')];
  let direction: TimelineState['direction'] = 'forward';
  const listeners: Array<() => void> = [];
  const listen = (target: HTMLElement, type: string, action: () => void): void => {
    target.addEventListener(type, action);
    listeners.push(() => target.removeEventListener(type, action));
  };
  listen(record, 'click', () => onCommand({ type: 'record' }));
  listen(play, 'click', () => onCommand({ type: 'play' }));
  listen(clear, 'click', () => onCommand({ type: 'clear' }));
  listen(reverse, 'click', () => onCommand({ type: 'direction', direction: direction === 'forward' ? 'reverse' : 'forward' }));
  listen(speed, 'change', () => onCommand({ type: 'speed', speed: Number(speed.value) }));
  listen(scrub, 'input', () => onCommand({ type: 'seek', tick: Number(scrub.value) }));
  for (const control of [record, play, reverse, clear, speed, scrub]) control.disabled = true;

  return {
    update(state): void {
      direction = state.direction;
      panel.classList.toggle('is-recording', state.recording);
      panel.classList.toggle('is-complete', state.won);
      record.textContent = state.recording ? 'Stop & save take' : 'Record movement';
      record.disabled = state.won || (!state.recording && state.clipCount >= 2);
      record.setAttribute('aria-pressed', String(state.recording));
      play.textContent = state.playing ? 'Pause ghosts' : 'Play ghosts';
      play.disabled = state.clipCount === 0 || state.recording || state.won;
      reverse.disabled = state.clipCount === 0 || state.recording || state.won;
      reverse.setAttribute('aria-pressed', String(state.direction === 'reverse'));
      clear.disabled = (state.clipCount === 0 && !state.recording) || state.won;
      speed.disabled = state.clipCount === 0 || state.recording || state.won;
      if (document.activeElement !== speed) speed.value = String(state.speed);
      scrub.disabled = state.clipCount === 0 || state.recording || state.won;
      scrub.max = String(Math.max(1, state.durationTicks));
      scrub.value = String(Math.min(state.durationTicks, Math.max(0, state.cursorTick)));
      scrub.setAttribute('aria-valuetext', `${(state.cursorTick / SIMULATION_HZ).toFixed(2)} seconds`);
      time.textContent = `${(state.cursorTick / SIMULATION_HZ).toFixed(2)} s`;
      duration.textContent = `${(state.durationTicks / SIMULATION_HZ).toFixed(2)} s`;
      count.textContent = `${state.clipCount} / 2 takes`;
      const text = state.won ? 'Level complete! Your echoes made a new path. Restart the room to play again.' : state.message;
      if (message.textContent !== text) message.textContent = text;
      lanes.forEach((lane, index) => {
        const saved = index < state.clipCount;
        const capturing = !saved && index === state.clipCount && state.recording;
        lane.classList.toggle('has-take', saved);
        lane.classList.toggle('capturing', capturing);
        lane.textContent = `Take ${index + 1} · ${saved ? 'saved' : capturing ? 'recording…' : 'empty'}`;
      });
    },
    destroy(): void {
      listeners.forEach((remove) => remove());
      panel.remove();
    },
  };
}
