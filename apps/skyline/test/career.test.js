import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {loadCareer,saveCareer,canFly,equip,award,fleet,legs,totalKm} from '../career.js'
import {makeTour} from '../worldTour.js'
import {newMission,flyMission,gearSwitch,flapSwitch,ARRIVAL} from '../operations.js'

const fresh=()=>loadCareer(null)
const finished=(leg,score=85)=>({mode:'tour',phase:'parked',speed:0,leg,score})
const success={success:true}

test('인천을 출발해 정해진 순서대로만 개방하고 완주한 구간의 최고 점수를 유지한다',()=>{
    const c=fresh()
    assert.equal(legs[0].from.code,'ICN')
    assert.equal(legs.at(-1).to.code,'ICN')
    assert.equal(legs.length,12)
    assert.equal(legs.filter(l=>canFly(c,l.id)).length,1)
    assert.equal(award(c,finished(1),success),0)
    assert.equal(award(c,finished(0),{}),0)
    assert.equal(award(c,{...finished(0),phase:'rollout'},success),0)
    assert.equal(award(c,{...finished(0),speed:1},success),0)
    assert.equal(c.credits,400)
    const flight=finished(0)
    assert.equal(award(c,flight,success),335)
    assert.equal(award(c,flight,success),0)
    assert.equal(award(c,finished(0,51),success),111)
    assert.deepEqual(c.scores,[85])
    assert.equal(totalKm(1),legs[0].km)
    assert.ok(canFly(c,0)&&canFly(c,1))
    for(const i of [-1,1.1,'0',2,12])assert.equal(canFly(c,i),false)
})

test('기체 미리보기와 잔액 부족은 무료이며, 구매 후 재장착은 차감하지 않는다',()=>{
    const c=fresh()
    assert.ok(!equip(c,1)&&!equip(c,3,true)&&!equip(c,7,true)&&!equip(c,'1',true))
    assert.equal(c.credits,400)
    assert.ok(equip(c,1,true)&&equip(c,0)&&equip(c,1,true))
    assert.equal(c.credits,100)
    assert.deepEqual(c.owned,[0,1])
    assert.equal(c.active,1)
    const storage=new Map()
    award(c,finished(0),success)
    assert.ok(saveCareer({setItem:storage.set.bind(storage)},c))
    assert.deepEqual(loadCareer({getItem:storage.get.bind(storage)}),c)
    assert.equal(saveCareer(null,c),false)
})

test('저장값이 깨져도 건너뛴 구간이나 미보유 기체를 허용하지 않는다',()=>{
    const c=loadCareer({getItem:()=>JSON.stringify({credits:-5,scores:[83,null,98],owned:'123',active:2})})
    assert.deepEqual(c,{...fresh(),scores:[83]})
    assert.deepEqual(loadCareer({getItem:()=>'{'}),fresh())
})

test('연습과 일반 모드에서도 완주 보상을 받고 세계 투어 순서는 유지된다',()=>{
    const c=fresh()
    assert.equal(award(c,{...finished(0),mode:'landing'},success),77)
    assert.equal(award(c,{...finished(0),mode:'route'},success),205)
    assert.equal(award(c,{mode:'rings',next:19,hits:15},{}),0)
    assert.equal(award(c,{mode:'rings',next:20,hits:15},{}),150)
    assert.deepEqual(c.scores,[])
})

function fly(leg,plane,terrain){
    const s=Object.assign(newMission('tour',leg.wind),{leg:leg.id,plane,mode:'tour'})
    for(let i=0;i<12000;i++){
        if(s.phase!=='rollout')s.throttle=s.t<910?1:s.t<1780?.65:.4
        if((s.t>440&&s.t<1780&&s.gearDown)||(s.t>1780&&!s.gearDown)){
            assert.ok(gearSwitch(s))
            flapSwitch(s)
        }
        let pitch=0
        if(s.speed>39.9&&s.y<74&&s.t<900)pitch=1
        if(s.t>1900&&s.t<2480)pitch=-.4
        if(s.y<10&&s.t>ARRIVAL)pitch=.19
        const steer=leg.wind&&s.phase==='air'?(s.x>.7?-.274:s.x<-.7?-.17:-.217):0
        const event=flyMission(s,1/120,steer,pitch,s.phase==='rollout',terrain)
        if(event?.end){
            assert.ok(event.success,leg.from.name+' 출발 '+plane.name+' '+event.end+' '+s.t+' m')
            assert.equal(s.phase,'parked')
            assert.equal(s.speed,0)
            return s
        }
    }
    assert.fail('시간 초과')
}

test('세계 투어의 열두 구간에서 기본 기체로 이륙과 착륙을 마치고 다른 기체로 재도전한다',()=>{
    const c=fresh()
    const scene=new Scene(),tour=makeTour(scene,null)
    for(const l of legs){
        assert.ok(canFly(c,l.id))
        assert.ok(!canFly(c,l.id+1))
        tour.set(l.id)
        assert.equal(scene.children[0].children.length,2)
        assert.ok(tour.heightAt(132,2570)>40)
        assert.ok(award(c,fly(l,fleet[0],tour.heightAt),success)>250)
        assert.equal(c.scores.length,l.id+1)
    }
    assert.ok(totalKm(c.scores.length)>40000)
    for(const plane of fleet.slice(1)){
        assert.ok(equip(c,plane.id,true))
        for(const leg of [legs[0],legs[3]]){
            tour.set(leg.id)
            fly(leg,plane,tour.heightAt)
        }
    }
    tour.set(null)
    assert.equal(scene.children[0].visible,false)
})
