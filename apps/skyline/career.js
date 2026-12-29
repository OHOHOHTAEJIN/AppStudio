// 도시 순서가 저장된 여정과 대응한다. 마지막 구간은 다시 인천으로 연결한다.
export const cities = [
    ['ICN','인천',126.45,37.46,'송도 해안','항구',0x3586a9],
    ['HND','도쿄',139.78,35.55,'도쿄 타워','도심',0x287da4],
    ['SYD','시드니',151.18,-33.95,'오페라 하우스','해안',0x08adbf],
    ['HNL','호놀룰루',-157.92,21.32,'다이아몬드 헤드','열대',0x00c8c3],
    ['SFO','샌프란시스코',-122.38,37.62,'금문교','항구',0x346f8e],
    ['JFK','뉴욕',-73.78,40.64,'맨해튼 스카이라인','도심',0x245979],
    ['GIG','리우',-43.25,-22.81,'슈거로프 산','열대',0x009d9c],
    ['LHR','런던',-.46,51.47,'빅 벤','강변',0x58788a],
    ['CDG','파리',2.55,49.01,'에펠탑','강변',0x54829c],
    ['CAI','카이로',31.41,30.12,'기자 피라미드','사막',0x2b938d],
    ['DXB','두바이',55.36,25.25,'부르즈 할리파','사막',0x059abd],
    ['SIN','싱가포르',103.99,1.36,'마리나 베이','도심',0x0d8e9d]
].map(([code,name,lon,lat,place,zone,sea])=>({code,name,lon,lat,place,zone,sea}))

export const legs = cities.map((from,i)=>{
    const to=cities[(i+1)%cities.length],rad=Math.PI/180
    const arc=Math.sin((to.lat-from.lat)*rad/2)**2+
        Math.cos(from.lat*rad)*Math.cos(to.lat*rad)*Math.sin((to.lon-from.lon)*rad/2)**2
    return {id:i,from,to,km:Math.round(12742*Math.asin(Math.sqrt(arc))),
        dusk:[2,4,7,9,11].includes(i),wind:[3,6,8,10,11].includes(i)}
})

export const fleet = [
    {id:0,name:'레드윙',number:'07',shape:'쌍미익 다목적 제트',color:'#d52420',base:'#d5dce1',
        price:0,thrust:1,turn:1,brake:1,tip:2.5},
    {id:1,name:'블루 델타',number:'12',shape:'단일 수직미익 · 삼각 날개',color:'#1768e5',base:'#e4edf9',
        price:300,thrust:1.04,turn:1.16,brake:1.08,tip:3.15},
    {id:2,name:'솔라',number:'21',shape:'카나드 · 고속 후퇴익',color:'#ffb628',base:'#2b3345',
        price:950,thrust:1.18,turn:1.08,brake:1.14,tip:3.45},
    {id:3,name:'오로라',number:'33',shape:'전진익 · V자형 꼬리날개',color:'#00d6bb',base:'#25365a',
        price:1750,thrust:1.12,turn:1.25,brake:1.25,tip:-.75}
]

const key='skyline-career-1'
export const points=n=>n.toLocaleString('ko-KR')+' CR'
export const totalKm=completed=>legs.slice(0,completed).reduce((s,l)=>s+l.km,0)

export function loadCareer(storage){
    let v
    try {v=JSON.parse(storage.getItem(key))} catch {v=null}
    const scores=[]
    for(const score of Array.isArray(v?.scores)?v.scores.slice(0,legs.length):[]){
        if(!Number.isInteger(score)||score<1||score>100)break
        scores.push(score)
    }
    const owned=fleet.filter(p=>!p.id||(Array.isArray(v?.owned)&&v.owned.includes(p.id))).map(p=>p.id)
    return {credits:Number.isSafeInteger(v?.credits)&&v.credits>=0?v.credits:400,
        scores,owned,active:owned.includes(v?.active)?v.active:0}
}

export function canFly(career,index){
    return Number.isInteger(index)&&index>=0&&index<legs.length&&index<=career.scores.length
}

export function saveCareer(storage,career){
    try {storage.setItem(key,JSON.stringify(career));return true} catch {return false}
}

export function equip(career,id,purchase=false){
    const plane=fleet[id]
    if(!Number.isInteger(id)||!plane)return false
    if(!career.owned.includes(id)){
        if(!purchase||career.credits<plane.price)return false
        career.credits-=plane.price
        career.owned.push(id)
    }
    career.active=id
    return true
}

export function award(career,s,event){
    if(s.paid)return 0
    let gain=0
    if(s.mode==='rings'&&s.next===20)gain=s.hits*10
    if(event.success&&s.phase==='parked'&&s.speed===0){
        if(s.mode==='tour'&&canFly(career,s.leg)){
            const best=career.scores[s.leg]||0
            gain=(best?60:250)+s.score
            career.scores[s.leg]=Math.max(best,s.score)
        }else if(s.mode==='route')gain=120+s.score
        else if(s.mode==='landing')gain=35+Math.floor(s.score/2)
    }
    if(gain>0){s.paid=true;career.credits+=gain}
    return gain
}
