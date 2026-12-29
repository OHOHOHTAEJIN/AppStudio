// 월드 좌표는 오른쪽 +x, 위쪽 +y, 코스 진행 방향 -z다.
const {sin,cos,exp,abs,hypot}=Math
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const approach=(a,b,rate,dt)=>a+(b-a)*(1-exp(-rate*dt))

export function newFlight() {
    return {
        x:0,y:28,t:0,elapsed:0,energy:1,depleted:false,speed:39,
        yaw:0,pitch:0,bank:0,rollRate:0,climb:0,load:0,power:0,
        camYaw:0,camPitch:0,camRoll:0,
        hits:0,score:0,next:0,combo:0
    }
}

export function advance(s,dt,dx,dy,boost,target,heightAt) {
    s.elapsed+=dt
    s.fast=!!(boost&&!s.depleted&&s.energy>0)
    s.energy=clamp(s.energy+dt*(s.fast?-.25:.065),0,1)
    if(s.energy===0)s.depleted=true
    else if(s.energy>.2)s.depleted=false
    s.power=approach(s.power,s.fast?1:0,5,dt)
    // 작은 입력은 미세 조종에 쓰고, 스틱을 놓으면 다음 링 쪽으로 조금 유도한다.
    const steer=u=>u*(.68+.32*abs(u))
    const help=(err,axis)=>clamp(err*.012,-.181,.181)*(1-.78*abs(axis))
    const desiredYaw=steer(dx)*.744+help(target.x-s.x,dx)
    const desiredPitch=steer(dy)*.56+help(target.y-s.y,dy)
    const turn=clamp((desiredYaw-s.yaw)*2.55,-1,1)
    const desiredBank=clamp(-.59*desiredYaw-.71*turn,-.98,.98)
    s.rollRate+=((desiredBank-s.bank)*94-16*s.rollRate)*dt
    s.bank+=s.rollRate*dt
    // 선회와 상승 때의 속도 손실, 하강 가속을 적용한다.
    s.yaw=approach(s.yaw,desiredYaw,(2.7+abs(s.bank)*1.5)*(s.plane?.turn??1),dt)
    const prevPitch=s.pitch
    s.pitch=approach(s.pitch,desiredPitch,4.3,dt)
    const throttle=39+29*s.power*(s.plane?.thrust??1)
    s.speed=approach(s.speed,throttle-8.7*sin(s.pitch)-2.5*s.bank*s.bank,2.1,dt)
    s.load=approach(s.load,clamp(abs(s.rollRate)*.16+abs(s.bank)*.56+abs(s.pitch-prevPitch)/dt*.42,0,1),6,dt)
    s.climb=sin(s.pitch)*s.speed
    s.x+=sin(s.yaw)*cos(s.pitch)*s.speed*dt
    s.t+=cos(s.yaw)*cos(s.pitch)*s.speed*dt
    s.y+=s.climb*dt
    if(s.y>100){s.y=100;s.pitch=Math.min(0,s.pitch)}
    s.camYaw=approach(s.camYaw,s.yaw*.8,5.4,dt)
    s.camPitch=approach(s.camPitch,s.pitch*.75,5.5,dt)
    s.camRoll=approach(s.camRoll,s.bank*.27,4.4,dt)

    const ground=heightAt(s.x,s.t)
    if(ground>0&&s.y<ground+1.1)return {end:'지형 충돌'}
    if(s.y<1)return {end:'수면 충돌'}
    for(const side of [-1,1]){
        const w=side*5.18*cos(s.bank)
        const y=s.y+sin(s.bank)*side*5.18
        const land=heightAt(s.x+w*cos(s.yaw),s.t-w*sin(s.yaw))
        if(land>0&&y<land)return {end:'지형 충돌'}
        if(y<0)return {end:'수면 충돌'}
    }
    if(s.t<-target.z)return
    const distance=hypot(s.x-target.x,s.y-target.y)
    s.next++
    if(distance>11) {
        s.combo=0
        return {pass:false}
    }
    s.hits++
    s.combo++
    s.energy=Math.min(1,s.energy+.18)
    const gain=(distance<4?200:100)+s.combo*10+(s.fast?50:0)
    s.score+=gain
    return {pass:true,perfect:distance<4,gain}
}
