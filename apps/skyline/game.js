import {fleet,legs,canFly,loadCareer,saveCareer,award,points} from './career.js'
import {terminal} from './terminal.js'
import {makeTour} from './worldTour.js'
import {newMission,flyMission,airportTerrain,gearSwitch,flapSwitch,heightAGL} from './operations.js'
import {bindControls,missionHud,showMenu,showGuide,showResult} from './instruments.js'
import {makeAirport} from './airport.js'
import * as T from 'three'
import {makeScenery} from './scenery.js'
import {makeAircraft} from './aircraft.js'
import {makeCockpit} from './cockpit.js'
import {makeGates,makeTrails} from './effects.js'
import {newFlight,advance,clamp} from './dynamics.js'
import {makeAudio} from './sound.js'

const $=id=>document.getElementById(id)
const {sin,cos,min,max}=Math

async function setup(){
    const r=new T.WebGLRenderer({antialias:true,stencil:true,powerPreference:'high-performance'})
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(56,1,.09,1400)
    cam.layers.enable(1)
    scene.add(cam)
    document.body.prepend(r.domElement)
    let resolution=1
    function resize(){
        cam.aspect=innerWidth/innerHeight
        cam.updateProjectionMatrix()
        r.setPixelRatio(min(devicePixelRatio,1.75,1650/innerWidth,900/innerHeight)*resolution)
        r.setSize(innerWidth,innerHeight)
    }
    resize()
    const world=await makeScenery(r,scene)
    const airport=await makeAirport(scene,world.detail)
    const tour=makeTour(scene,world.detail)
    const alpine=airportTerrain(world.heightAt)
    const fieldHeight=(x,t)=>mode==='tour'?tour.heightAt(x,t):alpine(x,t)
    const aircraft=makeAircraft(world.panorama),jet=aircraft.jet
    jet.traverse(m=>m.layers.set(1))
    scene.add(jet)
    scene.add(new T.HemisphereLight(0xf7efe4,0x647a99,1.32))
    const light=new T.DirectionalLight(0xffd6a3,2.1)
    light.position.set(.37,.305,-1)
    scene.add(light)
    const gates=makeGates(scene)
    const trails=makeTrails(scene)
    const cockpit=makeCockpit(cam)
    const audio=makeAudio()
    let mode='route',wind=false,dusk=false
    let state='menu',s=newMission(),inside=false,sound=true,noticeUntil=0
    let axisX=0,axisY=0,boost=false,pointer=null,keys={},ox=0,oy=0
    const controls=bindControls(()=>s)
    const mission=()=>mode!=='rings'
    let leg=0,nextLeg=null,normal=null
    const career=loadCareer(localStorage)
    const save=()=>saveCareer(localStorage,career)
    aircraft.select(career.active)
    function startTour(index){
        if(!canFly(career,index))return
        normal={mode,wind,dusk}
        leg=index
        mode='tour'
        wind=legs[leg].wind
        dusk=legs[leg].dusk
        tour.set(leg)
        start()
    }
    const panels=terminal(career,save,aircraft.select,startTour,requestDraw)
    function reset(){
        s=mission()?newMission(mode,wind):newFlight()
        Object.assign(s,{mode,plane:fleet[career.active]})
        if(mode==='tour')s.leg=leg
    }
    function menu(){
        if(mode==='tour'){
            mode=normal.mode
            wind=normal.wind
            dusk=normal.dusk
            tour.set(null)
        }
        nextLeg=null
        state='menu'
        reset()
        showMenu(mode,wind,dusk)
        requestDraw()
    }
    for(const button of document.querySelectorAll('[data-mode]')){
        button.onclick=()=>{mode=button.dataset.mode;menu()}
    }
    $('daytime').onclick=()=>{dusk=!dusk;menu()}
    $('wind').onclick=()=>{wind=!wind;menu()}
    function policy(open){
        $('policy').hidden=!open
        $('instructions').hidden=open
        $('policySwitch').textContent=open?'비행 가이드':'개인정보처리방침'
        $('guideHeading').textContent=open?'개인정보처리방침':'비행 가이드'
    }
    $('guide').onclick=()=>{policy(false);showGuide(mode)}
    $('policySwitch').onclick=()=>policy($('policy').hidden)
    $('dismiss').onclick=()=>{$('help').hidden=true}
    $('home').onclick=()=>{
        const map=mode==='tour'&&nextLeg===null
        menu()
        if(map)panels.journey(leg)
    }
    $('sound').onclick=()=>{
        sound=!sound
        $('sound').setAttribute('aria-label',sound?'소리 끄기':'소리 켜기')
        $('soundIcon').setAttribute('d',sound?'M16 8q3 4 0 8M19 5q6 7 0 14':'M16 9l6 6M16 15l6-6')
        if(sound)audio.start()
        else audio.mute()
    }
    function resetPad(){
        pointer=null;axisX=axisY=0
        $('nub').style.transform=''
    }
    function stop(event,paused=false){
        if(state!=='fly')return
        state=paused?'paused':'over'
        boost=false;keys={};resetPad();controls.clear()
        audio.mute()
        const bonus=paused?0:award(career,s,event)
        const saved=!bonus||save()
        showResult(s,mode,wind,event,paused)
        if(bonus){
            $('message').innerHTML+='<br><strong>비행 보상　+'+points(bonus)+'</strong>　'+(saved?'잔액 '+points(career.credits):'저장 공간을 확인하세요.')
        }
        if(mode==='tour'){
            $('home').textContent='세계 지도'
            $('record').textContent=(career.scores[leg]||0)+' 점'
            if(event.success){
                const last=leg===legs.length-1
                nextLeg=last?leg:leg+1
                $('tag').textContent=last?'세계 일주 완료':legs[leg].to.name+' 도착 · 다음 구간 개방'
                $('action').textContent=last?'완주 기록':'다음 구간'
                $('home').textContent='메뉴'
            }
        }else $('home').textContent='메뉴'
    }
    window.pauseFlight=()=>stop({end:'일시 정지'},true)
    $('pause').onclick=window.pauseFlight
    document.onvisibilitychange=()=>{if(document.hidden)window.pauseFlight()}
    window.onblur=window.pauseFlight
    function start(){
        if(nextLeg!==null){
            const id=nextLeg
            menu()
            panels.journey(id)
            return
        }
        frameCount=period=0
        if(sound)audio.start()
        if(state!=='paused'){
            reset()
            $('hud').classList.toggle('airport',mission())
            noticeUntil=0
            $('notice').textContent=''
            trails(jet,s,false)
        }
        if(mission())missionHud(s)
        last=performance.now()
        state='fly'
        $('menu').hidden=true;$('hud').hidden=false
        requestDraw()
    }
    function switchView(){
        inside=!inside
        $('viewLabel').textContent=inside?'외부':'조종석'
        $('hud').classList.toggle('inside',inside)
    }
    $('view').onclick=switchView
    $('start').onclick=start
    window.onkeydown=e=>{
        if(e.repeat&&e.code==='Enter'){e.preventDefault();return}
        if(e.code==='Enter'&&e.target.matches('button')&&state!=='fly')return
        if(panels.tab){
            if(panels.keyboard(e.code))e.preventDefault()
            return
        }
        if(e.repeat)return
        if(!$('help').hidden){
            if(e.code==='Escape')$('help').hidden=true
            e.preventDefault()
            return
        }
        if(state==='fly'&&mission()){
            if(e.code==='KeyG')gearSwitch(s)
            if(e.code==='KeyF')flapSwitch(s)
        }
        if(e.code==='Escape')window.pauseFlight()
        if(e.code==='Enter'&&state!=='fly'){e.preventDefault();start()}
        if(e.code==='KeyC'&&state==='fly')switchView()
        if(e.code==='Space')e.preventDefault()
        keys[e.code]=true
    }
    window.onkeyup=e=>keys[e.code]=false
    $('hud').onpointerdown=e=>{
        if(e.target.closest('button,#thrust')||pointer!==null)return
        pointer=e.pointerId;ox=e.clientX;oy=e.clientY
        $('hud').setPointerCapture(pointer)
    }
    $('hud').onpointermove=e=>{
        if(pointer!==e.pointerId)return
        const dx=e.clientX-ox,dy=e.clientY-oy,d=max(innerHeight*.103,Math.hypot(dx,dy))
        axisX=dx/d;axisY=-dy/d
        $('nub').style.transform='translate('+axisX*8+'vh,'+-axisY*8+'vh)'
    }
    $('hud').onlostpointercapture=e=>{if(pointer===e.pointerId)resetPad()}
    $('boost').onpointerdown=e=>{boost=true;$('boost').setPointerCapture(e.pointerId)}
    $('boost').onlostpointercapture=()=>boost=false
    const key=(a,b)=>Number(!!(keys[a]||keys[b]))
    function simulate(dt){
        const dx=clamp(axisX+key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),-1,1)
        const dy=clamp(axisY+key('ArrowUp','KeyW')-key('ArrowDown','KeyS'),-1,1)
        // 프레임이 늦어져도 좁은 지형과 링을 건너뛰지 않게 분할한다.
        const steps=Math.ceil(dt*120)
        if(mission()){
            s.throttle=clamp(s.throttle+dt*.54*(Number(!!keys.KeyR)-Number(!!keys.KeyV)),0,1)
            for(let i=0;i<steps;i++){
                const event=flyMission(s,dt/steps,dx,dy,controls.braking()||!!keys.KeyB,fieldHeight)
                if(event?.end){stop(event);break}
                if(event?.touchdown&&sound)audio.touchdown(s.touch.sink)
            }
            return
        }
        for(let i=0;i<steps;i++){
            const event=advance(s,dt/steps,dx,dy,boost||keys.Space,gates[s.next].position,world.heightAt)
            if(!event)continue
            if(sound)audio.chime(event.pass,s.combo)
            if(event.end){stop(event);break}
            $('notice').textContent=event.pass?
                (event.perfect?'PERFECT':'GOOD')+'  +'+event.gain+'   ×'+s.combo:'MISS'
            noticeUntil=s.elapsed+.85
            if(s.next===gates.length){
                stop({end:s.hits===gates.length?'완벽한 비행':'코스 완주'})
                break
            }
        }
    }
    function hud(){
        $('bank').style.transform='translate(-50%,-50%) rotate('+(s.bank*.76)+'rad) translateY('+(s.pitch*55)+'vh)'
        if(mission()){missionHud(s);return}
        $('fuel').style.width=s.energy*100+'%'
        $('boost').classList.toggle('lit',s.fast)
        $('speed').textContent=Math.round(s.speed*3.6)
        $('alt').textContent=Math.round(s.y)
        $('progress').style.width=100*s.t/2215+'%'
        $('hits').textContent=s.hits
        $('score').textContent=s.score.toLocaleString()
        if(s.elapsed>noticeUntil){
            const target=gates[s.next].position
            const gap=-target.z-s.t
            const aimX=target.x-s.x-gap*Math.tan(s.camYaw)
            const aimY=target.y-s.y-gap*Math.tan(s.camPitch)
            $('notice').textContent=gap<92&&Math.abs(aimX)>max(11,gap*.74)?(aimX<0?'◀  RING':'RING  ▶'):
                gap<82&&Math.abs(aimY)>max(11,gap*.4)?(aimY>0?'▲  RING':'▼  RING'):''
        }
    }
    const apronPose=newMission()
    const velocity=new T.Vector3(),inverseView=new T.Quaternion()
    function placeCamera(time,front){
        const pilot=inside&&!front
        const ground=mission()&&s.phase!=='air'
        const shop=panels.tab==='shop'
        const parked=front&&(mode==='route'||shop)
        jet.visible=!pilot
        if(front){
            const range=clamp(2.1/cam.aspect,1,1.67)
            if(parked){
                jet.position.set(0,apronPose.y,-24)
                jet.rotation.set(0,0,0)
                cam.fov=47
                if(shop){
                    const a=-.86+panels.angle+.52*sin(time*.35)
                    cam.position.set(sin(a)*15*range,12.3,-24+cos(a)*15*range)
                }else cam.position.set((-12+.76*sin(time*.33))*range,8.83,-24+8.9*range)
                cam.lookAt(0,5.68,-24)
            }else{
                const t=mode==='landing'?2770:mode==='tour'?2120:0
                jet.position.set(0,44+.25*sin(time*.73),-t)
                jet.rotation.set(.045,.048,.14+.052*sin(time*.67),'YXZ')
                cam.fov=53.5
                cam.position.set((-11.4+.89*sin(.26*time))*range,47.44,10.8*range-t)
                cam.lookAt(0,44,-t)
            }
            cam.setViewOffset(innerWidth,innerHeight,-innerWidth*(shop?.18:.208),-innerHeight*(shop?0:.05),innerWidth,innerHeight)
        }else{
            if(cam.view?.enabled)cam.clearViewOffset()
            const charge=mission()?max(0,(s.power-.72)*2.25):s.power
            const strength=ground?s.speed*.00093:.012+.037*charge+.031*s.load
            const rumble=strength*(sin(time*19.3)+.47*sin(time*28.6))
            jet.position.set(s.x,s.y,-s.t)
            jet.rotation.set(s.pitch+(mission()?0:.036+.008*sin(time*2.9)),-s.yaw,s.bank,'YXZ')
            if(pilot){
                cam.fov=64+8*charge
                cam.position.set(s.x+sin(s.yaw)*2.3,s.y+.86+sin(s.pitch)*2.3+rumble*.14,-s.t-cos(s.yaw)*2.3)
                cam.rotation.set(.88*s.pitch-(mission()?.072:.026)+rumble*.024,-s.yaw*.89,s.bank*.76,'YXZ')
            }else{
                cam.fov=56+9*charge
                const arm=17.3+charge*.98
                const cx=s.x-sin(s.camYaw)*arm,ct=s.t-cos(s.camYaw)*arm
                const lower=mission()?2.6*clamp(1-heightAGL(s)/14,0,1):0
                const terrain=mission()?fieldHeight:world.heightAt
                const cy=max(1.7,terrain(cx,ct)+2,s.y+5.0-lower-arm*sin(s.camPitch)+rumble)
                cam.position.set(cx,cy,-ct)
                const pitch=Math.atan2(s.y-cy,arm)+.16
                cam.rotation.set(pitch,-s.camYaw,s.camRoll+rumble*.014,'YXZ')
            }
        }
        cam.updateProjectionMatrix()
        // 조종석에서 기수와 별개로 바람을 포함한 대지 속도 벡터를 투영한다.
        const showVelocity=pilot&&mission()&&!ground
        $('hud').classList.toggle('velocity',showVelocity)
        if(showVelocity){
            velocity.set(s.vx,s.climb,-s.vt).applyQuaternion(inverseView.copy(cam.quaternion).invert())
            velocity.applyMatrix4(cam.projectionMatrix)
            $('vector').style.left=(1+velocity.x)*50+'%'
            $('vector').style.top=(1-velocity.y)*50+'%'
        }
        cockpit(s,pilot)
        trails(jet,s,!pilot&&!front&&!ground)
        aircraft.update(time,front?.055:mission()?max(.02,(s.power-.47)*1.8):s.power,
            front?0:s.bank,front?0:s.pitch,front?Number(mission()||shop):s.gear,front?.5:s.flap,dusk)
    }
    function render(time){
        const front=state==='menu'||state==='over'
        placeCamera(time,front)
        gates.forEach((gate,i)=>{
            gate.visible=!mission()&&!front&&i>=s.next&&i<s.next+3
            gate.material.uniforms.highlight.value=i===s.next?1:0
        })
        const shop=panels.tab==='shop'
        const pose=front?(mode==='tour'&&!shop?{...s,t:2120,x:0,y:44}:mode==='landing'&&!shop?{...s,t:2770,x:0,y:44}:apronPose):s
        airport(pose,time,mission()||shop,dusk,front&&(mode==='route'||shop))
        world.update(cam,jet,time,-jet.position.z,mission()||shop,dusk,mode==='tour'?legs[leg]:null)
        r.render(scene,cam)
    }
    let last=performance.now(),pending=false,frameCount=0,period=0
    function requestDraw(){
        if(!pending){pending=true;requestAnimationFrame(frame)}
    }
    function frame(now){
        pending=false
        const delta=max(0,(now-last)/1000)
        last=now
        if(state==='fly'){
            simulate(min(.085,delta))
            if(state==='fly'){
                hud()
                if(sound)audio.step(s,inside)
                period+=delta;frameCount++
                if(frameCount===40){
                    const fps=frameCount/period
                    const next=clamp(resolution+(fps<32?-.1:fps>55 ? .05 : 0),.68,1)
                    if(next!==resolution){resolution=next;resize()}
                    period=frameCount=0
                }
            }
        }
        if(panels.tab==='journey')return
        render(state==='menu'?now*.001:s.elapsed)
        if(state==='menu'||state==='fly')requestDraw()
    }
    window.onresize=()=>{resize();requestDraw()}
    render(0)
    showMenu(mode,wind,dusk)
    $('start').disabled=false
    requestDraw()
}

setup().catch(e=>{
    console.error(e)
    $('message').textContent='그래픽을 불러오지 못했습니다. Android System WebView를 업데이트해 주세요.'
    $('action').textContent='다시 불러오기'
    $('start').disabled=false
    $('start').onclick=()=>location.reload()
})
