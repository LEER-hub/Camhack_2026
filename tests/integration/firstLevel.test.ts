import { describe, expect, it } from 'vitest';
import type { PlayerSnapshot } from '../../src/contracts/index';
import { createOverlayFeature } from '../../src/features/overlay/index';
import { MovementSession } from '../../src/game/MovementSession';

const pose=(x:number,y:number):PlayerSnapshot=>({position:{x,y},velocity:{x:0,y:0},grounded:true,facing:1});
describe('first-level recording to platform flow',()=>{
  it('requires two real takes and produces a stable, seekable platform; reset removes all state',()=>{
    const session=new MovementSession(); const start=pose(430,397);
    for(let take=0;take<2;take+=1){
      session.command({type:'record'},start);
      session.step(pose(490,320));session.step(pose(510,310));
      expect(session.command({type:'record'},pose(510,310))).toEqual(start.position);
    }
    expect(session.state().clipCount).toBe(2);
    session.command({type:'seek',tick:1},start);
    expect(session.state().playing).toBe(false);
    expect(session.effects).toEqual([{kind:'platform',id:'platform:overlay:echo-0+echo-1',position:{x:442,y:320},size:{width:96,height:12}}]);
    session.step(start);expect(session.effects).toHaveLength(1);
    session.command({type:'direction',direction:'reverse'},start);
    session.command({type:'speed',speed:0.5},start);
    expect(session.samples[0]?.sourceTick).toBe(1);
    session.reset();expect(session.effects).toHaveLength(0);expect(session.state().clipCount).toBe(0);
  });
  it('does not create a platform from one take',()=>{
    const session=new MovementSession();const start=pose(430,397);
    session.command({type:'record'},start);session.step(pose(490,320));session.step(start);session.command({type:'record'},start);
    session.command({type:'seek',tick:1},start);expect(session.effects).toEqual([]);
  });
});


describe('overlap seam',()=>{
  it('is order independent, ignores finished tracks and rejects duplicate IDs',()=>{
    const slot=createOverlayFeature(); if(slot.status!=='ready') throw new Error('Overlay unavailable');
    const samples=['right','left'].map((trackId,index)=>({trackId,clipId:'clip',sourceTick:1,finished:false,snapshot:pose(index?100:116,100)}));
    const result=slot.service.evaluate(samples);
    expect(result).toEqual([{id:'overlay:left+right',sourceTrackIds:['left','right'],position:{x:108,y:100},intensity:2}]);
    expect(slot.service.evaluate([...samples].reverse())).toEqual(result);
    expect(slot.service.evaluate(samples.map(item=>({...item,finished:true})))).toEqual([]);
    expect(()=>slot.service.evaluate([samples[0]!,samples[0]!])).toThrow(RangeError);
  });
});
