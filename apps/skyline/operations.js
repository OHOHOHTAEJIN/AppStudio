// SI 단위로 계산하는 가상의 소형 제트기. y는 동체의 기준점이다.
import {approach,clamp,newFlight} from './dynamics.js'

const {abs,min,max,sin,cos,atan2,PI}=Math
export const ARRIVAL=3100, LENGTH=900, WIDTH=40, FIELD=4, WHEELS=1.68
export const STRETCH=1.7, AIM=ARRIVAL+150, GLIDE=Math.tan(3*PI/180)
export const deck=FIELD+WHEELS
export const airfields=[0,ARRIVAL]
export const aboveStrip=(x,t)=>abs(x)<=WIDTH/2 && airfields.some(begin=>t>=begin&&t<=begin+LENGTH)
export const heightAGL=s=>max(0,s.y-deck)
export const glideError=s=>heightAGL(s)-max(0,AIM-s.t)*GLIDE
export const rotationSpeed=s=>(s.flap>=.45?145:160)/3.6
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}

// 양 공항과 접근 구간을 평탄화한다. 지형 셰이더와 동일한 수치다.
export function fieldAt(x,t){
    const along=min(abs(t-450),abs(t-ARRIVAL-450))
    return 1-smooth(max((abs(x)-164)/75,(along-505)/100))
}
export function airportTerrain(sample){
    return (x,t)=>{
        const base=sample(x,t/STRETCH)
        const mix=fieldAt(x,t)
        return base+(FIELD-.12-base)*mix
    }
}

export function newMission(mode='route',wind=false) {
    const practice=mode==='landing'
    return Object.assign(newFlight(),{
        mode,wind,drift:0,throttle:practice?.39:0,power:practice?.39:0,
        gear:1,gearDown:true,flap:practice?1:.5,flapTarget:practice?1:.5,
        phase:practice?'air':'roll',t:practice?2440:24,
        x:practice?21:0,y:practice?deck+54:deck,speed:practice?42:0,
        pitch:practice?.05:0,gamma:practice?-.05:0,
        climb:practice?-2.1:0,vx:0,vt:practice?42*cos(.05):0,braking:false,
        bounce:0,touch:null,stall:false,airTime:0
    })
}

export function gearSwitch(s){
    if(s.phase!=='air'||(heightAGL(s)<3&&s.gearDown))return false
    s.gearDown=!s.gearDown
    return true
}
export function flapSwitch(s) {
    // 이륙 15° → 순항 0° → 착륙 30°
    s.flapTarget=s.flapTarget===.5?0:s.flapTarget===0?1:.5
}

function moveTo(a,b,rate,dt) {
    return a+clamp(b-a,-dt*rate,dt*rate)
}
function fail(end,hint) {return {end,hint}}

function roll(s,dt,dx,dy,brake) {
    const landing=s.phase==='rollout'
    s.braking=brake
    if(brake)s.throttle=0
    const drag=.46+.00094*s.speed*s.speed
    s.speed=max(0,s.speed+dt*(7.65*s.power*(s.plane?.thrust??1)-drag-(brake?7.8*(s.plane?.brake??1):0)))
    s.yaw=approach(s.yaw,dx*.19,4,dt)
    s.vx=s.speed*sin(s.yaw)
    s.vt=s.speed*cos(s.yaw)
    s.x+=s.vx*dt
    s.t+=s.vt*dt
    const rotation=clamp((s.speed-27)/13,0,1)
    s.pitch=approach(s.pitch,landing?0:max(0,dy)*rotation*.219,landing?2.8:4,dt)
    s.y=deck+.85*sin(s.pitch)
    if(landing) {
        const age=s.elapsed-s.touch.time
        s.y-=s.bounce*sin(18*age)*Math.exp(-5.5*age)
    }
    if(abs(s.x)>WIDTH/2-1.23)return fail('활주로 이탈','왼쪽 조종간으로 중앙선을 지켜 주세요.')
    if(s.t>(landing?ARRIVAL:0)+LENGTH)
        return landing?fail('정지 거리 초과','접지 직후 추력을 줄이고 브레이크를 길게 누르세요.'):
            fail('이륙 거리 초과','최대 추력으로 가속해 이륙 속도에서 조종간을 위로 미세요.')
    if(landing&&s.speed<.38&&s.throttle<.05){
        s.speed=0;s.phase='parked'
        const q=s.touch
        const penalty=abs(q.sink-1)*10+abs(q.offset)*1.7+abs(q.distance-150)*.058+abs(q.speed-42)*1.3+abs(q.bank)*35
        s.score=Math.round(clamp(100-penalty,1,100))
        return {end:'착륙 완료',success:true}
    }
    if(!landing&&s.speed>=rotationSpeed(s)&&s.pitch>.115&&!brake){
        s.phase='air'
        s.gamma=max(.025,s.pitch-.096)
        s.climb=sin(s.gamma)*s.speed
        return {liftoff:true}
    }
}

function touchdown(s) {
    if(s.gear<.99)return fail('동체 착륙','접근 중 랜딩기어를 내리고 녹색 표시를 확인하세요.')
    if(abs(s.x)>WIDTH/2-1.23)return fail('활주로 이탈','활주로 중앙선과 기체를 맞추세요.')
    if(s.climb< -4.4)return fail('과도한 하강률','지면 가까이에서 기수를 살짝 들어 하강률을 줄이세요.')
    if(abs(s.bank)>.18||abs(s.yaw)>.21)return fail('착륙 자세 불안정','날개를 수평으로 펴고 활주로와 나란히 접근하세요.')
    if(s.pitch<-.055||s.pitch>.285)return fail('기수 각도 초과','기수를 수평보다 조금만 들어 뒷바퀴부터 닿게 하세요.')
    if(s.speed>54)return fail('착륙 속도 초과','기어와 플랩을 내리고 145~165 km/h로 접근하세요.')
    if(s.t<ARRIVAL)return fail('이륙 중 재접지','기수를 완만히 올리고 충분히 상승한 뒤 기어를 접으세요.')
    s.touch={time:s.elapsed,sink:max(0,-s.climb),offset:s.x,distance:s.t-ARRIVAL,speed:s.speed,bank:s.bank}
    s.phase='rollout'
    s.bounce=clamp(-s.climb*.047,.03,.21)
    s.y=deck+.85*sin(s.pitch)
    s.bank=0;s.gamma=0;s.climb=0;s.stall=false;s.drift=0
    s.load=0;s.rollRate=0
    return {touchdown:true}
}

// 공항 시설의 위치와 크기. 활주로 양옆의 낮은 건물도 충돌 검사에 포함한다.
const structures=[
    [68,135,9,13.5,6],[68,135,6,6,36.5],[-126,374,19,140,14],
    [-119,126,24,36,16],[-119,202,24,30,16],[-118,670,24,39,16],
    [119,335,23,29,16],[119,405,23,30,16],[-84,306,14,14,7.6],
    [-84,443,14,14,7.6],[-89,588,14,14,7.6],[82,259,14,14,7.6]
]
function buildingHit(s){
    if(s.y>FIELD+40||abs(s.x)<48)return false
    const z=s.t-(s.t>1800?ARRIVAL:0)
    for(const [x,t,w,l,h] of structures){
        if(abs(s.x-x)<w+4.7&&abs(z-t)<l+4.1&&s.y<FIELD+h+1)return true
    }
    return false
}

function airborne(s,dt,dx,dy,heightAt) {
    s.airTime+=dt
    s.braking=false
    s.gear=moveTo(s.gear,Number(s.gearDown),.57,dt)
    const steer=u=>u*(.38+.62*abs(u))
    // 좌우 입력은 안정화된 방향 명령이다. 경사각으로 선회율이 정해진다.
    const desiredYaw=.46*steer(dx)
    const bank=clamp((s.yaw-desiredYaw)*4.3,-.91,.91)
    s.rollRate+=((bank-s.bank)*65-13*s.rollRate)*dt
    s.bank+=dt*s.rollRate
    s.yaw-=dt*9.81*(s.plane?.turn??1)*Math.tan(s.bank)/max(25,s.speed)
    const stallSpeed=36-6*s.flap
    s.stall=s.speed<stallSpeed
    const trim=.05
    const command=trim+.32*steer(dy)
    s.pitch=approach(s.pitch,command,3.45,dt)
    // 양력은 속도 제곱과 받음각에 비례한다. 실속 영역에서는 양력이 줄어든다.
    const alpha=s.pitch-s.gamma
    const cl=clamp(.08+.12*s.flap+5.65*alpha,-.46,1.24+.29*s.flap)
    const lift=9.81*(s.speed/37)**2*cl*(1-.45*smooth((alpha-.245)/.35))
    const drag=.38+s.speed**2*(.00113+.000192*s.gear+.00036*s.flap+.00028*cl*cl)
    s.speed=clamp(s.speed+dt*(7.45*(s.power+max(0,s.power-.7)*((s.plane?.thrust??1)-1))-drag-9.81*sin(s.gamma)),9,95)
    const normal=lift*cos(s.bank)-9.81*cos(s.gamma)
    s.gamma=clamp(s.gamma+dt*clamp(normal/s.speed,-.64,.64),-.95,.54)
    s.load=approach(s.load,clamp(abs(s.rollRate)*.13+abs(s.bank)*.44+abs(normal)*.06,0,1),6,dt)
    s.drift=s.wind?(2.6+.52*sin(s.elapsed*.66))*smooth(s.airTime/2):0
    s.climb=sin(s.gamma)*s.speed
    s.vx=sin(s.yaw)*cos(s.gamma)*s.speed+s.drift
    s.vt=cos(s.yaw)*cos(s.gamma)*s.speed
    s.x+=s.vx*dt
    s.t+=s.vt*dt
    s.y+=s.climb*dt
    if(buildingHit(s))return fail('공항 시설 충돌','활주로 중앙선에 맞춰 접근하세요.')
    const pavement=aboveStrip(s.x,s.t)
    if(pavement&&s.y<=FIELD+.76+s.gear*(WHEELS-.76)+.85*sin(s.pitch)&&s.climb<=0)
        return touchdown(s)
    const surface=heightAt(s.x,s.t)
    if(!pavement&&s.y<max(0,surface)+.72+s.gear*.94)
        return surface<=0?fail('수면 충돌','속도와 고도를 확보한 뒤 활주로까지 비행하세요.'):
            fail('활주로 밖 접지','적색과 백색 유도등이 두 개씩 보이도록 접근하세요.')
    for(const side of [-1,1]){
        const wing=side*5.18*cos(s.bank)
        const land=heightAt(s.x+wing*cos(s.yaw),s.t-wing*sin(s.yaw))
        if(s.y+side*5.18*sin(s.bank)<max(0,land))return fail('날개 충돌','낮게 날 때는 날개의 기울기를 줄이세요.')
    }
    if(s.t>ARRIVAL+LENGTH)return fail('활주로 통과','착륙 연습에서 3° 진입 경로를 다시 맞춰 보세요.')
    if(s.y>340)return fail('운항 고도 초과','이 구간의 권장 순항 고도는 70~110 m입니다.')
}

export function flyMission(s,dt,dx,dy,brake,heightAt) {
    if(s.phase==='parked')return
    s.elapsed+=dt
    s.power=approach(s.power,s.throttle,2.15,dt)
    s.flap=moveTo(s.flap,s.flapTarget,.48,dt)
    const event=s.phase==='air'?airborne(s,dt,dx,dy,heightAt):roll(s,dt,dx,dy,brake)
    s.camYaw=approach(s.camYaw,s.yaw*.82,5,dt)
    s.camPitch=approach(s.camPitch,s.gamma*.71,5.1,dt)
    s.camRoll=approach(s.camRoll,s.bank*.28,4.3,dt)
    return event
}

export function papiWhites(s) {
    const angle=atan2(heightAGL(s),max(.1,AIM-s.t))*180/PI
    return [2.5,2.83,3.17,3.5].filter(a=>angle>a).length
}
