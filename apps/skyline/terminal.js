import {coast} from './coast.js'
import {legs, canFly, points, totalKm, fleet, equip} from './career.js'

const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
const pin=c=>[(c.lon+180)*3,(85-c.lat)*3]
// 날짜 변경선을 통과하는 구간은 지도의 두 끝에 나눠 그린다.
function arc(leg){
    const [x,y]=pin(leg.from),[tx,ty]=pin(leg.to)
    const end=tx+(tx-x>540?-1080:tx-x< -540?1080:0)
    const dx=end-x,dy=ty-y
    return 'M'+x+' '+y+' q'+(dx*.5+dy*.22)+' '+(dy*.5-Math.abs(dx)*.26)+' '+dx+' '+dy
}
function drawChart(index,done){
    const selected=legs[index]
    const part=legs.map(l=>{
        const on=l.id===index
        const line=on?'#ffc657':l.id<done?'#72d4b1':'#68829b'
        return '<path d="'+arc(l)+'" fill="none" stroke="'+line+'" stroke-width="'+(on?6:3)+'" '+(l.id>=done&&!on?'stroke-dasharray="7 7"':'')+'/>'
    }).join('')
    const dots=legs.map(l=>{
        const [x,y]=pin(l.from)
        const at=selected.from===l.from||selected.to===l.from
        return '<circle cx="'+x+'" cy="'+y+'" r="'+(at?10:6)+'" fill="'+(at?'#ffc657':l.id<=done?'#a1efd1':'#8fa9c0')+'" stroke="#081c31" stroke-width="2"/>'
    }).join('')
    const labels=[selected.from,selected.to].map((city,i)=>{
        const [x,y]=pin(city)
        const cx=Math.max(52,Math.min(1028,x)),cy=y+(i?45:-44)
        return '<g transform="translate('+cx+' '+cy+')"><rect x="-51" y="-25" width="102" height="50" rx="7" fill="'+(i?'#ffc657':'#ebf6fe')+'"/><text y="11" text-anchor="middle" font-size="32" font-weight="700" fill="#081d32">'+city.code+'</text></g>'
    }).join('')
    $('map').innerHTML='<defs><clipPath id="border"><rect width="1080" height="452"/></clipPath></defs>'+
        '<g clip-path="url(#border)"><path d="'+coast+'" fill="#284966" stroke="#477394" stroke-width="1"/>'+
        part+'<g transform="translate(-1080 0)">'+part+'</g><g transform="translate(1080 0)">'+part+'</g></g>'+dots+labels
}

export function terminal(career,save,changePlane,fly,redraw) {
    let tab='',leg=0,model=0,confirm=false,rotation=0,drag=null
    const showCredits=()=>$('balance').textContent=points(career.credits)
    function open(section){
        tab=section
        $('menu').hidden=true
        $('terminal').hidden=false
        $('terminal').classList.toggle('hangar',tab==='shop')
        $('terminalName').textContent=tab==='shop'?'기체 상점':'세계 투어'
        $('shop').hidden=tab!=='shop'
        $('journey').hidden=tab!=='journey'
        showCredits()
        redraw()
    }
    function close(){
        tab=''
        changePlane(career.active)
        $('menu').hidden=false
        $('terminal').hidden=true
        redraw()
    }
    function selectLeg(id){
        if(!canFly(career,id))return
        leg=id
        const l=legs[id],done=career.scores.length,best=career.scores[id]
        $('sector').textContent=pad(id+1)+' / '+legs.length+'　'+l.from.code+' → '+l.to.code
        $('pair').textContent=l.from.name+' → '+l.to.name
        $('conditions').textContent=(l.dusk?'황혼':'낮')+' · '+(l.wind?'측풍':'무풍')+' · '+l.km.toLocaleString('ko-KR')+' km\n실제 거리를 3.1 km로 압축한 코스'
        $('place').textContent='도착지　'+l.to.place
        $('legBest').textContent=best?'완료 · 최고 '+best+'점':'착륙 후 정지하면 '+(id===legs.length-1?'세계 일주 완료':'다음 구간 개방')
        $('depart').textContent=best?'다시 비행':'이륙 준비'
        $('visited').textContent=done===legs.length?'세계 일주 완료':done+' / '+legs.length+' 구간 완료'
        $('mileage').textContent='누적 거리　'+totalKm(done).toLocaleString('ko-KR')+' km'
        Array.from($('stops').children).forEach((b,i)=>{
            b.disabled=!canFly(career,i)
            b.setAttribute('aria-pressed',i===id)
            b.classList.toggle('done',i<done)
            const icon=i<done?'<path d="m3 10 5 5 9-10"/>':b.disabled?
                '<rect x="4" y="8" width="12" height="10" rx="2"/><path d="M6 8V6a4 4 0 0 1 8 0v2"/>':''
            b.innerHTML=pad(i+1)+(icon?'<svg aria-hidden="true" viewBox="0 0 20 20">'+icon+'</svg>':'')
            b.setAttribute('aria-label',(i+1)+'구간 '+legs[i].from.name+'에서 '+legs[i].to.name+
                (i<done?' 완료':b.disabled?' 잠김':''))
        })
        drawChart(id,done)
    }
    function journey(id=Math.min(career.scores.length,legs.length-1)){
        open('journey')
        selectLeg(id)
    }
    for(const l of legs){
        const b=document.createElement('button')
        b.onclick=()=>selectLeg(l.id)
        $('stops').append(b)
    }
    function depart(){
        if(!canFly(career,leg))return
        close()
        fly(leg)
    }
    function preview(id){
        model=id
        confirm=false
        const p=fleet[id],owned=career.owned.includes(id),using=career.active===id
        changePlane(id)
        showCredits()
        $('serial').textContent='VX-'+p.number+'　·　'+(using?'장착 중':owned?'보유':'미보유')
        $('model').textContent=p.name
        $('shape').textContent=p.shape
        $('spec').innerHTML=[['가속',p.thrust],['선회',p.turn],['제동',p.brake]].map(([name,k])=>
            '<div>'+name+'<i><b style="width:'+k*80+'%"></b></i><strong>'+Math.round(k*100)+'</strong></div>').join('')
        $('buy').textContent=using?'장착 중':owned?'장착하기':points(p.price)+' · 구매'
        $('buy').disabled=using||(!owned&&career.credits<p.price)
        $('purchaseInfo').textContent=!owned&&career.credits<p.price?points(p.price-career.credits)+' 부족 · 비행으로 적립':'비행 보상으로만 구매할 수 있습니다.'
        Array.from($('models').children).forEach((b,i)=>b.setAttribute('aria-pressed',id===i))
        redraw()
    }
    for(const p of fleet){
        const b=document.createElement('button')
        b.innerHTML='<span style="background:'+p.color+'"></span>'+p.name
        b.onclick=()=>preview(p.id)
        $('models').append(b)
    }
    function purchase(){
        if($('buy').disabled)return
        if(!career.owned.includes(model)&&!confirm){
            confirm=true
            $('buy').textContent='구매 후 장착'
            $('purchaseInfo').textContent='구매 후 잔액　'+points(career.credits-fleet[model].price)
            return
        }
        if(equip(career,model,confirm)){
            const saved=save()
            preview(model)
            $('purchaseInfo').textContent=saved?fleet[model].name+' 장착 완료':'기기 저장 실패 · 이번 실행에만 적용'
        }
    }
    $('back').onclick=close
    $('openTour').onclick=()=>journey()
    $('openShop').onclick=()=>{rotation=0;open('shop');preview(career.active)}
    $('depart').onclick=depart
    $('buy').onclick=purchase
    $('orbit').onpointerdown=e=>{
        drag=e.clientX
        $('orbit').setPointerCapture(e.pointerId)
    }
    $('orbit').onpointermove=e=>{
        if(drag===null)return
        rotation+=(e.clientX-drag)*6/innerWidth
        drag=e.clientX
    }
    $('orbit').onlostpointercapture=()=>drag=null
    function keyboard(code){
        if(!tab)return false
        const d=code==='ArrowRight'?1:code==='ArrowLeft'?-1:0
        if(code==='Escape')close()
        else if(d&&tab==='shop')preview((model+d+fleet.length)%fleet.length)
        else if(d)selectLeg(leg+d)
        else if(code==='Enter')tab==='shop'?purchase():depart()
        else if(code==='Tab'||code==='Space')return false
        return true
    }
    return {journey,keyboard,close,get tab(){return tab},get angle(){return rotation}}
}
