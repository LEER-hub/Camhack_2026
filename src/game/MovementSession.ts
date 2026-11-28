import type { AbilityEffect, MovementClip, OverlaySignal, PlaybackSample, PlaybackService, PlayerSnapshot, TimelineCommand, TimelineState, Vec2 } from '../contracts/index';
import { createFeatureSlots } from './createFeatureSlots';
import { createPlaybackFeature } from '../features/playback/index';

export class MovementSession {
  private readonly slots = createFeatureSlots();
  private clips: MovementClip[] = [];
  private tracks: PlaybackService[] = [];
  private origin: Vec2 = {x: 0,y: 0};
  private serial = 0;
  private playing = false;
  private direction: 'forward' | 'reverse' = 'forward';
  private speed = 1;
  private message = 'Jump onto the low perch. Record a jump, then a matching second take.';
  samples: readonly PlaybackSample[] = [];
  signals: readonly OverlaySignal[] = [];
  effects: readonly AbilityEffect[] = [];

  command(command: TimelineCommand, player: PlayerSnapshot): Vec2 | null {
    const recording = this.slots.recording;
    if (recording.status !== 'ready') return null;
    switch (command.type) {
      case 'record':
        if (recording.service.getState() === 'recording') {
          this.saveTake(); return this.origin;
        }
        this.playing = false; this.clearTracks(); this.origin = {...player.position};
        recording.service.start('take-' + ++this.serial, player);
        this.message = 'Recording. Jump to the right; press Stop to save and return to your starting point.';
        break;
      case 'play':
        if (recording.service.getState() === 'recording' || !this.clips.length) break;
        if (!this.tracks.length || this.samples.every(sample => sample.finished)) this.loadTracks();
        this.playing = !this.playing;
        this.message = this.playing ? 'Pause or scrub when the two echoes meet above the gap.' : 'Echoes paused. Jump onto the glowing platform, then to the high ledge.';
        break;
      case 'direction':
        this.direction = command.direction;
        for (const track of this.tracks) track.setRate(this.direction,this.speed);
        break;
      case 'speed':
        if (![0.5,1,2].includes(command.speed)) break;
        this.speed = command.speed;
        for (const track of this.tracks) track.setRate(this.direction,this.speed);
        break;
      case 'seek': {
        if (!this.clips.length || recording.service.getState() === 'recording' || !Number.isFinite(command.tick)) break;
        this.playing = false; this.loadTracks();
        this.tracks.forEach((track,index) => {
          const duration = this.clips[index]!.durationTicks;
          const cursor = Math.max(0,Math.min(duration,command.tick));
          track.advance((this.direction === 'forward' ? cursor : duration-cursor)/this.speed);
        });
        this.message = 'Echoes held in place. Use their platform to climb to the exit.';
        break;
      }
      case 'clear': this.reset(); return null;
    }
    this.refresh(player); return null;
  }

  step(player: PlayerSnapshot): void {
    const recorder = this.slots.recording;
    if (recorder.status === 'ready' && recorder.service.getState() === 'recording') {
      recorder.service.capture(player);
      this.recordedTicks += 1;
      if (this.recordedTicks >= 600) this.saveTake();
    }
    if (this.playing) this.tracks.forEach(track => track.advance(1));
    this.refresh(player);
    if (this.samples.length && this.samples.every(sample => sample.finished)) this.playing = false;
  }
  private recordedTicks = 0;
  private saveTake(): void {
    const recorder = this.slots.recording;
    if (recorder.status !== 'ready') return;
    const clip = recorder.service.stop(); this.recordedTicks = 0;
    if (clip) { this.clips.push(clip); if (this.clips.length > 2) this.clips.shift(); }
    this.clearTracks();
    this.message = this.clips.length < 2 ? 'Take saved. Record the same jump again from this starting point.' : 'Two takes ready. Play, then scrub to overlapping echoes about 96px above the perch.';
  }
  private loadTracks(): void {
    this.tracks = this.clips.map((clip,index) => {
      const slot = createPlaybackFeature();
      if (slot.status !== 'ready') throw new Error('Playback is unavailable');
      slot.service.load(clip,{trackId:'echo-'+index,direction:this.direction,speed:this.speed,loop:false,offset:{x:0,y:0}});
      return slot.service;
    });
  }
  private clearTracks(): void { this.tracks.forEach(track => track.clear()); this.tracks=[]; this.samples=[];this.signals=[];this.effects=[]; }
  private refresh(player: PlayerSnapshot): void {
    this.samples=this.tracks.map(track=>track.sample()).filter((sample):sample is PlaybackSample=>sample!==null);
    this.signals=this.slots.overlay.status==='ready' ? this.slots.overlay.service.evaluate(this.samples) : [];
    this.effects=this.slots.abilities.status==='ready' ? this.slots.abilities.service.resolve(this.signals,player) : [];
  }
  state(won=false): TimelineState {
    return {recording:this.slots.recording.status==='ready' && this.slots.recording.service.getState()==='recording',clipCount:this.clips.length,
      durationTicks:Math.max(0,...this.clips.map(clip=>clip.durationTicks)), cursorTick:this.samples[0]?.sourceTick ?? 0,
      playing:this.playing,direction:this.direction,speed:this.speed,message:won?'Level complete! You built and used an echo platform. Reset to play again.':this.message,won};
  }
  reset(): void {
    if(this.slots.recording.status==='ready') this.slots.recording.service.reset();
    this.clearTracks(); this.clips=[];this.playing=false;this.recordedTicks=0;
    this.message='Jump onto the low perch. Record a jump, then a matching second take.';
  }
}
