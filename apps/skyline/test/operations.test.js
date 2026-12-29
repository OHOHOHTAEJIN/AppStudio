import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {terrainHeight} from '../scenery.js'
import {newMission,flyMission,airportTerrain,heightAGL,gearSwitch,flapSwitch,
    rotationSpeed,papiWhites,ARRIVAL,LENGTH,AIM,GLIDE,deck,FIELD} from '../operations.js'

const bin=readFileSync(new URL('../art/ridge.bin',import.meta.url))
const landscape=airportTerrain(terrainHeight(new Uint16Array(bin.buffer,bin.byteOffset,bin.length/2)))
const step=(s,x=0,y=0,brake=false)=>flyMission(s,1/120,x,y,brake,landscape)

test('시동 후 추력 없이는 정지하고 기수를 들지 않으면 활주로 끝에 도달한다',()=>{
    const s=newMission()
    for(let i=0;i<600;i++)step(s)
    assert.equal(s.t,24)
    assert.equal(s.speed,0)
    assert.equal(gearSwitch(s),false)
    s.throttle=1
    let event
    while(s.elapsed<32&&!event)event=step(s)
    assert.equal(s.phase,'roll')
    assert.equal(event?.end,'이륙 거리 초과')
})

test('양력이 부족하면 이륙하지 않으며, 활주 중 제동으로 정지할 수 있다',()=>{
    const s=newMission()
    s.throttle=1
    for(let i=0;i<600;i++)step(s,0,1)
    assert.ok(s.speed>20 && s.speed<rotationSpeed(s))
    assert.equal(s.phase,'roll')
    for(let i=0;i<600;i++)step(s,0,0,true)
    assert.equal(s.speed,0)
    assert.equal(s.phase,'roll')
})

test('실제 높이 지도와 조종 입력으로 이륙, 기어 수납, 비행, 접근, 접지 및 정지',()=>{
    const s=newMission()
    const sequence=[]
    let result
    for(let i=0;i<12000;i++){
        if(s.phase!=='rollout')s.throttle=s.t<910?1:s.t<1780?.65:.4
        if(s.t>440&&s.t<1780&&s.gearDown){
            assert.ok(gearSwitch(s))
            flapSwitch(s)
        }
        if(s.t>1780&&!s.gearDown){
            assert.equal(s.gear,0)
            assert.equal(s.flap,0)
            assert.ok(gearSwitch(s))
            flapSwitch(s)
        }
        let pitch=0
        if(s.speed>39.9&&s.y<74&&s.t<900)pitch=1
        if(s.t>1900&&s.t<2480)pitch=-.4
        if(s.y<10&&s.t>ARRIVAL)pitch=.19
        const event=step(s,0,pitch,s.phase==='rollout')
        if(event?.liftoff){
            assert.ok(s.speed>=rotationSpeed(s))
            sequence.push('이륙')
        }
        if(event?.touchdown){
            assert.equal(s.gear,1)
            assert.equal(s.flap,1)
            assert.equal(s.score,0)
            assert.ok(s.touch.sink<2)
            assert.ok(Math.abs(s.t-AIM)<10)
            sequence.push('접지')
        }
        if(event?.end){result=event;break}
    }
    assert.ok(result?.success,result?.end)
    assert.deepEqual(sequence,['이륙','접지'])
    assert.equal(s.phase,'parked')
    assert.equal(s.speed,0)
    assert.ok(s.score>90&&s.score<=100)
    assert.ok(s.t>ARRIVAL&&s.t<ARRIVAL+LENGTH)
})

test('착륙 연습 시 조종간으로 중앙선을 맞추고 접지 후 브레이크로 정지',()=>{
    const s=newMission('landing')
    let result
    for(let i=0;i<4300;i++){
        const t=s.elapsed
        const dx=t>=.7&&t<3.14?-.565:0
        const dy=t>=5&&t<6.9?-.295:heightAGL(s)<4?.19:0
        const event=step(s,dx,dy,s.phase==='rollout')
        if(event?.end){result=event;break}
    }
    assert.ok(result?.success,result?.end)
    assert.ok(Math.abs(s.touch.offset)<3)
    assert.ok(s.touch.sink<2)
    assert.ok(s.score>=80)
})

test('무조작 접근은 자동으로 활주로에 정렬되지 않는다',()=>{
    const s=newMission('landing')
    let result
    for(let i=0;i<4200&&!result;i++)result=step(s)
    assert.equal(result?.end,'활주로 밖 접지')
})

test('측풍을 왼쪽으로 보정하면 화면 갱신 주기가 달라도 중심선 가까이 착륙한다',()=>{
    for(const fps of [20,30,45,60,90]){
        const s=newMission('landing',true)
        const steps=Math.ceil(120/fps)
        let result
        for(let frame=0;frame<fps*35&&!result;frame++){
            const t=frame/fps
            const dx=s.phase==='rollout'?0:t>=.7&&t<3.14?-.735:-.25
            const dy=t>=5&&t<6.9?-.295:heightAGL(s)<4?.19:0
            for(let i=0;i<steps;i++){
                const event=flyMission(s,1/(fps*steps),dx,dy,s.phase==='rollout',landscape)
                if(event?.end){result=event;break}
            }
        }
        assert.ok(result?.success,result?.end)
        assert.ok(Math.abs(s.touch.offset)<2)
        assert.equal(s.speed,0)
    }
})

test('기어 전개 중에는 바퀴가 잠기지 않으며 완전히 내려간 다음에만 접지할 수 있다',()=>{
    for(const ready of [false,true]){
        const s=newMission('landing')
        assert.ok(gearSwitch(s))
        for(let i=0;i<240;i++)step(s)
        assert.equal(s.gear,0)
        assert.ok(gearSwitch(s))
        for(let i=0;i<(ready?240:80);i++)step(s)
        Object.assign(s,{x:0,t:AIM,y:FIELD+.75,gamma:-.045,pitch:.05})
        const event=step(s)
        if(ready)assert.ok(event?.touchdown)
        else assert.equal(event?.end,'동체 착륙')
    }
})

test('3° 접근 경로는 적백 2개씩, 너무 높으면 백색 4개, 너무 낮으면 적색 4개',()=>{
    const s=newMission('landing')
    s.y=deck+GLIDE*(AIM-s.t)
    assert.equal(papiWhites(s),2)
    s.y+=22
    assert.equal(papiWhites(s),4)
    s.y-=44
    assert.equal(papiWhites(s),0)
})

test('착륙 장치, 하강률, 뱅크각, 속도 및 활주로 위치별 실패 판정',()=>{
    for(const [override,end] of [
        [{gear:0,gearDown:false,y:FIELD+.75},'동체 착륙'],
        [{gamma:-.17},'과도한 하강률'],
        [{bank:.32},'착륙 자세 불안정'],
        [{speed:57},'착륙 속도 초과'],
        [{x:19.6},'활주로 이탈'],
        [{x:68,y:24,t:ARRIVAL+135},'공항 시설 충돌']
    ]){
        const s=Object.assign(newMission('landing'),{x:0,y:deck,t:AIM},override)
        assert.equal(step(s)?.end,end)
    }
})

test('접지 뒤 브레이크 없이 활주로를 넘으면 점수를 얻지 못한다',()=>{
    const s=Object.assign(newMission('landing'),{x:0,y:deck,t:AIM})
    assert.ok(step(s)?.touchdown)
    let result
    for(let i=0;i<4800&&!result;i++)result=step(s)
    assert.equal(result?.end,'정지 거리 초과')
    assert.equal(s.score,0)
})

test('측풍과 실속 상태가 실제 이동 경로와 하강률에 영향을 준다',()=>{
    const s=newMission('landing',true)
    for(let i=0;i<500;i++)step(s)
    assert.ok(s.x>28)
    s.speed=23
    for(let i=0;i<120;i++)step(s)
    assert.ok(s.stall)
    assert.ok(s.climb<-4)
})
