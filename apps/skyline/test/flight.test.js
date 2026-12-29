import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {newFlight,advance} from '../dynamics.js'
import {makeGates} from '../effects.js'
import {terrainHeight} from '../scenery.js'

const ridge=readFileSync(new URL('../art/ridge.bin',import.meta.url))
const height=terrainHeight(new Uint16Array(ridge.buffer,ridge.byteOffset,ridge.length/2))
const gates=makeGates(new T.Scene())
const dt=1/120

test('실제 코스에서 방향 입력만으로 20개 링 통과',()=>{
    const s=newFlight()
    let total=0
    for(let frame=0;frame<9000 && s.next<gates.length;frame++){
        const goal=gates[s.next].position
        const dx=(goal.x-s.x-Math.sin(s.yaw)*s.speed*.29)/21
        const dy=(goal.y-s.y-s.climb*.23)/17
        const d=Math.max(1,Math.hypot(dx,dy))
        const event=advance(s,dt,dx/d,dy/d,frame<204,goal,height)
        assert.ok(!event?.end,'충돌 '+s.t)
        if(event?.pass) total+=event.gain
    }
    assert.equal(s.hits,20)
    assert.equal(s.combo,20)
    assert.equal(s.score,total)
    assert.ok(s.elapsed>45&&s.elapsed<70)
})
test('수면과 지면, 선회 중 날개 끝의 충돌을 구별한다',()=>{
    const s=newFlight()
    s.y=.8
    const tick=()=>advance(s,dt,0,0,false,gates[0].position,height)
    assert.equal(tick().end,'수면 충돌')
    s.x=167
    assert.equal(tick().end,'지형 충돌')
    s.x=0;s.y=3;s.bank=-.87
    assert.equal(tick().end,'수면 충돌')
})
test('가속과 선회에 지연이 있고 기체에서부터 카메라로 전해진다',()=>{
    const s=newFlight()
    for(let i=0;i<60;i++)advance(s,dt,1,0,true,gates[0].position,height)
    assert.ok(s.bank<s.camRoll&&s.camRoll<0)
    assert.ok(s.yaw>s.camYaw&&s.camYaw>0)
    assert.ok(s.speed>44&&s.speed<68)
    assert.ok(s.energy<1)
})
test('링을 놓치면 연속 통과가 초기화된다',()=>{
    const s=newFlight()
    s.t=124.9;s.combo=4
    const event=advance(s,dt,0,0,false,gates[0].position,height)
    assert.equal(event.pass,false)
    assert.equal(s.combo,0)
    assert.equal(s.score,0)
})
test('부스트를 소진하면 재충전 전까지 사용할 수 없다',()=>{
    const s=newFlight()
    s.energy=.001
    advance(s,dt,0,0,true,gates[0].position,height)
    for(let i=0;i<10;i++)advance(s,dt,0,0,true,gates[0].position,height)
    assert.ok(s.energy>0&&s.energy<.2)
    assert.equal(s.fast,false)
})
