import type { FeatureSlot, OverlayService, OverlaySignal } from '../../contracts/index';

export function createOverlayFeature(): FeatureSlot<OverlayService> {
  return { id: 'overlay', status: 'ready', service: {
    evaluate(samples): readonly OverlaySignal[] {
      if (new Set(samples.map(item => item.trackId)).size !== samples.length) throw new RangeError('Duplicate track ID');
      const pending = samples.filter(item => !item.finished).sort((a,b) => a.trackId < b.trackId ? -1 : a.trackId > b.trackId ? 1 : 0);
      const signals: OverlaySignal[] = [];
      while (pending.length) {
        const group = [pending.shift()!];
        for (let i = 0; i < group.length; i += 1) {
          const a = group[i]!.snapshot.position;
          for (let j = pending.length - 1; j >= 0; j -= 1) {
            const b = pending[j]!.snapshot.position;
            if (Math.hypot(a.x-b.x, a.y-b.y) <= 32) group.push(pending.splice(j,1)[0]!);
          }
        }
        if (group.length < 2) continue;
        const ids = group.map(item => item.trackId).sort();
        signals.push({ id: 'overlay:' + ids.map(encodeURIComponent).join('+'), sourceTrackIds: ids, intensity: ids.length,
          position: { x: group.reduce((sum,item) => sum+item.snapshot.position.x,0)/group.length, y: group.reduce((sum,item) => sum+item.snapshot.position.y,0)/group.length } });
      }
      return signals.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }, reset(): void {},
  } };
}
