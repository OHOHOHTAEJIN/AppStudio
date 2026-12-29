import {legs} from './career.js'
import {ARRIVAL,LENGTH,glideError,heightAGL,rotationSpeed,papiWhites,flapSwitch,gearSwitch} from './operations.js'
import {clamp} from './dynamics.js'

const $=id=>document.getElementById(id)
const {abs,round,max,min}=Math
const text=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value}
const briefing={
    route:['RWY 36　/　ALPINE AIR','설봉 공항에서 이륙해 호수 공항에 착륙하세요.<br>추력을 100%로 올리고 145 km/h에서 기수를 드세요.'],
    landing:['FINAL　/　LAKE AIRPORT','착륙 660 m 전부터 시작합니다. 왼쪽으로 정렬하고<br>적색과 백색 유도등을 두 개씩 맞춰 보세요.'],
    rings:['01　/　ALPINE RUN','황금 링 20개를 따라 협곡을 비행하세요.<br>왼쪽 드래그로 조종 · 오른쪽 길게 눌러 가속']
}
const help=[
    ['01　활주와 이륙','오른쪽 추력 레버를 위로 밀어 100%로 올리세요. 145 km/h부터 왼쪽 조종간을 위로 밀면 기수가 올라갑니다.'],
    ['02　상승과 순항','고도 10 m 이상에서 기어를 접고 플랩을 0°로 바꾸세요. 70~110 m에서 수평을 유지합니다.'],
    ['03　접근 준비','1.3 km 전부터 추력 40%, 기어 내림, 플랩 30°로 맞추세요. 목표 속도는 145~165 km/h입니다.'],
    ['04　높이와 정렬','유도등은 흰색이 많으면 높고, 빨간색이 많으면 낮습니다. 조종석의 녹색 원은 측풍을 반영한 실제 진행 방향입니다.'],
    ['05　접지와 정지','고도 4 m에서 기수를 살짝 들어 하강률을 줄이세요. 날개를 수평으로 맞추고 바퀴가 닿으면 브레이크를 계속 누르세요.'],
    ['06　키보드 조작','방향키로 조종하고 R·V로 추력을 조절합니다. G는 기어, F는 플랩, B는 브레이크, C는 시점, Esc는 일시 정지입니다.']
]
const ringHelp=[
    ['링 통과','왼쪽 조종간으로 방향을 조절합니다. 링 중앙을 통과하거나 여러 개를 연속 통과하면 추가 점수를 획득합니다.'],
    ['가속','오른쪽 BOOST를 길게 눌러 가속하세요. 가속 중 링을 통과하면 에너지가 일부 충전됩니다.'],
    ['시점 전환','오른쪽 위의 조종석 버튼으로 시점을 전환할 수 있습니다. 낮은 고도에서는 날개 끝에 주의하세요.'],
    ['키보드 조작','방향키 또는 WASD로 조종합니다. 스페이스바로 가속하고 C로 시점을 바꿉니다.']
]
export function showGuide(mode){
    $('instructions').innerHTML=(mode==='rings'?ringHelp:help).map(([a,b])=>'<div><b>'+a+'</b>'+b+'</div>').join('')
    $('help').hidden=false
}
export function bestKey(mode,wind) {
    return mode==='rings'?'best':mode+(wind?'-wind':'-calm')
}
export function showMenu(mode,wind,dusk){
    for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode)
    $('tag').textContent=briefing[mode][0]
    $('message').innerHTML=briefing[mode][1]
    $('daytime').querySelector('span').textContent=dusk?'황혼':'낮'
    $('daytime').setAttribute('aria-pressed',dusk)
    $('wind').hidden=mode==='rings'
    $('wind').querySelector('span').textContent=wind?'측풍':'무풍'
    $('wind').setAttribute('aria-pressed',wind)
    $('action').textContent=mode==='landing'?'착륙 연습 시작':'비행 시작'
    $('modes').hidden=$('options').hidden=false
    $('home').hidden=true
    const record=Number(localStorage.getItem(bestKey(mode,wind)))||0
    $('record').textContent=record.toLocaleString()+' 점'
}
export function showResult(s,mode,wind,event,paused){
    const rings=mode==='rings'
    $('hud').hidden=true;$('menu').hidden=false
    $('modes').hidden=$('options').hidden=true
    $('home').hidden=false
    $('tag').textContent=event.end
    $('action').textContent=paused?'계속 비행':event.success?'다시 비행':'다시 도전'
    if(mode!=='tour'){
        const key=bestKey(mode,wind)
        let record=Number(localStorage.getItem(key))||0
        if(!paused&&(rings||event.success)){
            record=max(s.score,record)
            try {localStorage.setItem(key,record)} catch {}
        }
        $('record').textContent=record.toLocaleString()+' 점'
    }
    if(rings){
        $('message').innerHTML='링 통과　'+s.hits+' / 20　　 '+s.score.toLocaleString()+' 점<br>비행 시간　'+s.elapsed.toFixed(1)+' 초'
    }else if(event.success){
        const q=s.touch
        $('message').innerHTML='<strong>착륙 점수　'+s.score+' / 100</strong>　　 '+s.elapsed.toFixed(1)+' 초<br>'+
            '접지 속도 '+round(q.speed*3.6)+' km/h　하강률 '+q.sink.toFixed(1)+' m/s<br>'+
            '중심선 오차 '+abs(q.offset).toFixed(1)+' m　제동 거리 '+round(s.t-ARRIVAL-q.distance)+' m'
    }else if(paused){
        $('message').innerHTML='고도 '+round(heightAGL(s))+' m　속도 '+round(s.speed*3.6)+' km/h<br>'+advice(s)[0]
    }else{
        $('message').innerHTML='<strong>'+event.end+'</strong><br>'+event.hint
    }
}

function advice(s){
    if(s.phase==='roll'){
        if(s.braking)return ['브레이크를 놓고 추력을 올리세요']
        if(s.speed>=rotationSpeed(s))return ['↑　왼쪽 조종간을 위로 · 이륙']
        if(s.throttle<.98)return ['오른쪽 추력을 100%까지 올리세요']
        return [Math.ceil(rotationSpeed(s)*3.6)+' km/h에서 기수를 드세요']
    }
    if(s.phase==='rollout')return [s.braking?'감속 중 · 정지할 때까지 누르세요':'브레이크를 길게 눌러 정지하세요',!s.braking]
    if(s.stall)return ['실속 경고 · 추력 증가, 기수 내림',true]
    const h=heightAGL(s)
    if(s.t<ARRIVAL-1300){
        if(h<10&&s.climb<.5)return ['저고도 · 기수를 올리세요',true]
        if(h<10)return ['가볍게 상승하세요']
        if(s.gearDown)return ['기어 버튼을 눌러 바퀴를 접으세요']
        if(s.flapTarget>0)return ['플랩을 0°로 접으세요']
        if(h>110)return ['기수를 낮춰 고도 70~110 m 유지']
        if(h<66)return ['고도 70~110 m까지 상승하세요']
        return ['수평 비행 · 추력 65% 권장']
    }
    if(!s.gearDown)return ['착륙 준비 · 기어를 내리세요',true]
    if(s.flapTarget<1)return ['플랩 버튼을 눌러 30°로 맞추세요']
    if(h<4.5&&s.t>=ARRIVAL-20)return [s.climb<-1.6?'기수를 살짝 들어 하강률을 줄이세요':'날개를 수평으로 · 부드럽게 접지']
    if(s.speed>47||s.throttle>.58)return ['감속 · 추력 40% / 목표 150 km/h']
    if(s.speed<37||s.throttle<.28)return ['속도 낮음 · 추력을 높이세요',true]
    if(abs(s.x)>10)return [s.x>0?'←　왼쪽으로 중앙선 정렬':'오른쪽으로 중앙선 정렬　→']
    if(s.climb<-4.3&&s.t>ARRIVAL-220)return ['급하강 · 기수를 올리세요',true]
    if(s.t>=ARRIVAL)return ['수평 정렬 · 하강률 1~2 m/s']
    const white=papiWhites(s)
    if(white>2)return ['높음 · 기수를 조금 내리세요']
    if(white<2)return ['낮음 · 기수를 조금 올리세요']
    return ['진입각 3° · 자세 유지']
}
export function missionHud(s) {
    const rolling=s.phase==='roll',landed=s.phase==='rollout'
    const final=s.t>=ARRIVAL-1300&&!landed
    const distance=round((rolling?LENGTH:landed?ARRIVAL+LENGTH:ARRIVAL)-s.t)
    text('phase',rolling?(s.speed<1?'이륙 대기':'이륙 활주'):landed?'착륙 활주':final?'최종 접근':s.t<900?'상승':'순항')
    text('distance',rolling||landed?'잔여 '+distance+' m':distance<=0?'RWY 36':distance>999?(distance/1000).toFixed(2)+' km':distance+' m')
    const [prompt,alert]=advice(s)
    text('advice',prompt)
    $('advice').classList.toggle('warn',Boolean(alert))
    const route=s.mode==='tour'?legs[s.leg]:null
    const label=route?route.from.code+' → '+route.to.code+'　·　':''
    text('windReadout',label+(s.wind?'측풍 → '+(s.drift||2.6).toFixed(1)+' m/s':route?'무풍':'RWY 36　·　무풍'))
    $('guidance').hidden=!final
    if(final) {
        const white=papiWhites(s)
        $('papi').hidden=s.t>=ARRIVAL
        Array.from($('papi').children).forEach((el,i)=>el.classList.toggle('white',i<white))
        text('slope',s.t>=ARRIVAL?'접지 구역':white===2?'높이 적정':(white>2?'높음 ':'낮음 ')+max(1,round(abs(glideError(s))))+' m')
        text('centerline',abs(s.x)<1?'중심선 정렬':(s.x>0?'← ':'→ ')+round(abs(s.x))+' m')
    }
    const th=round(s.throttle*100)
    $('fill').style.height=$('lever').style.bottom=th+'%'
    $('thrust').setAttribute('aria-valuenow',th)
    text('percent',th+'%')
    const gear=$('gear').querySelector('b'),flap=$('flaps').querySelector('b')
    const moving=abs(s.gear-Number(s.gearDown))>.001
    gear.textContent=moving?'작동':s.gearDown?'내림':'접힘'
    gear.classList.toggle('transit',moving)
    flap.textContent=round(s.flapTarget*30)+'°'
    flap.classList.toggle('transit',abs(s.flapTarget-s.flap)>.001)
    $('gear').disabled=rolling||landed||(heightAGL(s)<3&&s.gearDown)
    $('brake').disabled=s.phase==='air'
    $('brake').classList.toggle('lit',s.braking)
    text('speed',round(s.speed*3.6))
    text('alt',round(heightAGL(s)))
    text('rate',(s.climb>0?'+':'')+s.climb.toFixed(1))
}

export function bindControls(getState) {
    let throttlePointer=null,brakePointer=null
    function setThrust(e){
        const rect=$('rail').getBoundingClientRect()
        getState().throttle=clamp((rect.bottom-e.clientY)/rect.height,0,1)
    }
    $('thrust').onpointerdown=e=>{
        if(throttlePointer!==null)return
        throttlePointer=e.pointerId
        $('thrust').setPointerCapture(e.pointerId)
        setThrust(e)
    }
    $('thrust').onpointermove=e=>{if(e.pointerId===throttlePointer)setThrust(e)}
    $('thrust').onlostpointercapture=e=>{if(e.pointerId===throttlePointer)throttlePointer=null}
    $('brake').onpointerdown=e=>{
        if(brakePointer!==null)return
        brakePointer=e.pointerId
        $('brake').setPointerCapture(e.pointerId)
    }
    $('brake').onlostpointercapture=e=>{if(e.pointerId===brakePointer)brakePointer=null}
    $('flaps').onclick=()=>flapSwitch(getState())
    $('gear').onclick=()=>gearSwitch(getState())
    return {braking:()=>brakePointer!==null,clear:()=>{throttlePointer=brakePointer=null}}
}
