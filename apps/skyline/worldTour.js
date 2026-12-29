import * as T from 'three'
import {fieldAt,FIELD} from './operations.js'
import {clamp} from './dynamics.js'
import {legs} from './career.js'

const {sin,cos,abs,max,min,PI}=Math
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const isSand=c=>c.zone==='사막'

// 지형과 물리 판정이 같은 해안선과 활주로 높이를 사용한다.
export function shore(leg,x,t){
    const region=t<1830?leg.from:leg.to
    const w=abs(x)
    const shoreWidth=90+29*sin(t*.008+x*.005)+14*sin(t*.025+x*.015)
    const island=smooth((w-shoreWidth)/35)
    const height=(region.zone==='열대'?105:isSand(region)?20:48)
    const hills=smooth((w-278)/160)*height*(1+.37*sin(t*.012)+.23*cos(x*.033+t*.018))
    let y=-6+island*(10+hills+2*sin(t*.024)*cos(x*.041))
    for(const [cx,ct] of [[-132,1150],[132,2570]]){
        if((ct===1150?leg.from:leg.to).code==='SFO'){
            const channel=smooth((94-abs(x-cx))/40)*smooth((145-abs(t-ct))/38)
            y+=(-8-y)*channel
        }else{
            const h=smooth((110-Math.hypot(x-cx,t-ct))/32)
            y+=(6-y)*h
        }
    }
    const mix=fieldAt(x,t)
    return y+(FIELD-.12-y)*mix
}

const vs=`
attribute vec3 pigment;
attribute float glazing;
varying vec3 tint,n,p;
varying float windows;
void main(){
    p=position;
    n=normal;
    tint=pigment;
    windows=glazing;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fs=`
varying vec3 tint,n,p;
varying float windows;
uniform float evening;
uniform sampler2D detail;
float hash(vec2 a){return fract(sin(dot(a,vec2(13.17,71.79)))*29841.47);}
void main(){
    if(p.y<-.02)discard;
    float range=distance(cameraPosition,p);
    vec3 normalDir=normalize(n);
    float sun=max(0.,dot(normalDir,normalize(vec3(.5,.65,-.45))));
    vec3 col=tint*(vec3(.65,.73,.82)+vec3(.78,.55,.29)*sun);
    if(windows<-.5){
        col*=.51+.56*texture2D(detail,p.xz*.041).b+.46*texture2D(detail,p.xz*.009).b;
        col=mix(vec3(.82,.745,.542),col,smoothstep(0.,3.,p.y));
        // 해안 도로와 교차로를 지표에 그려 별도 도로 메시와의 깜빡임을 피한다.
        float x=abs(p.x);
        float u=x-171.-3.*sin(p.z*.019);
        float crossing=abs(mod(p.z+58.,132.)-66.);
        float road=min(abs(u),max(crossing+2.,-u));
        float mask=smoothstep(2.2,3.8,p.y)*(1.-smoothstep(300.,340.,x))*(1.-smoothstep(350.,800.,range));
        vec3 asphalt=mix(vec3(.23,.25,.27),vec3(.85,.78,.59),smoothstep(5.,5.6,road));
        asphalt+=.53*(1.-smoothstep(.1,.4,abs(u)))*step(3.,mod(p.z,7.));
        col=mix(col,asphalt,mask*(1.-smoothstep(6.,6.6,road)));
        float lights=(1.-smoothstep(0.,1.35,abs(abs(u)-6.)))*(1.-smoothstep(0.,2.2,abs(mod(p.z,22.)-11.)));
        col+=vec3(4.,2.4,.55)*evening*mask*lights;
    }
    col*=mix(vec3(1.),vec3(.23,.32,.54),evening);
    if(windows>1.5)col+=evening*vec3(1.,.62,.16);
    else if(windows>.5&&abs(n.y)<.25){
        vec2 grid=vec2((p.x+p.z)*.38,p.y*.28);
        vec2 cell=fract(grid);
        float trim=step(.15,cell.x)*step(.25,cell.y)*step(cell.y,.95);
        float lit=step(.69,hash(floor(grid)));
        vec3 glass=mix(vec3(.16,.28,.37),vec3(.68,.81,.9),smoothstep(8.,144.,p.y));
        glass=mix(glass,vec3(.065,.105,.175)+lit*vec3(1.,.73,.34),evening);
        col=mix(col,glass,.91*trim*(1.-smoothstep(380.,880.,range)));
    }
    vec3 fog=mix(vec3(.76,.826,.88),vec3(.16,.22,.37),evening);
    gl_FragColor=vec4(mix(col,fog,smoothstep(80.,1340.,range)),1.);
}`

// 각각의 상징물과 시가지를 한 번에 그릴 수 있도록 정점 버퍼 하나로 묶는다.
function build(leg){
    const points=[],normals=[],pigments=[],flags=[],blocks=[]
    const v=new T.Vector3(),mat=new T.Matrix4(),norm=new T.Matrix3(),rot=new T.Quaternion()
    const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,10)
    const cone=new T.CylinderGeometry(0,1,1,14),orb=new T.SphereGeometry(1,16,10)
    const crown=new T.DodecahedronGeometry(1)
    const rgba=new T.Color()
    let ox=0,ot=0,oy=0
    function paint(geometry,x,y,t,w,h,d,color,glass=0,rotation=null){
        const {position,normal}=geometry.attributes
        rgba.setHex(color,T.LinearSRGBColorSpace)
        mat.compose(v.set(x+ox,y+oy,-t-ot),rotation||rot.identity(),new T.Vector3(w,h,d))
        norm.getNormalMatrix(mat)
        const index=geometry.index
        for(let i=0;i<(index?index.count:position.count);i++){
            const j=index?index.getX(i):i
            v.fromBufferAttribute(position,j).applyMatrix4(mat)
            points.push(v.x,v.y,v.z)
            v.fromBufferAttribute(normal,j).applyMatrix3(norm).normalize()
            normals.push(v.x,v.y,v.z)
            pigments.push(rgba.r,rgba.g,rgba.b)
            flags.push(glass)
        }
    }
    const box=(...p)=>paint(cube,...p)
    function beam(x,y,t,a,b,c,r,color){
        const dir=new T.Vector3(a-x,b-y,t-c),len=dir.length()
        const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
        paint(cylinder,(x+a)*.5,(y+b)*.5,(t+c)*.5,r,len,r,color,0,q)
    }
    function landmark(city,base,side){
        ox=132*side;ot=base;oy=6
        const ivory=0xf3ece0,blue=0x4981a2,red=0xe34227,iron=0x46505a,stone=0xc6a876
        let top=110,width=27,depth=24
        switch(city.code){
        case 'ICN':
            for(const i of [-1,0,1]){
                for(let j=0;j<10;j++)box(25*i+j*.65,5+10*j-2*abs(i)*j,0,20-j*.65,10-2*abs(i),19,blue,1)
                beam(25*i-9,0,-10,25*i+10,98-abs(i)*20,-10,1.4,ivory)
            }
            width=40;break
        case 'HND':
        case 'CDG': {
            const tokyo=city.code==='HND'
            const col=tokyo?red:0x705746
            for(const sx of [-1,1])for(const sz of [-1,1]){
                const levels=[[26,0],[12,34],[6,63],[1.6,123]]
                for(let i=0;i<3;i++){
                    const [r,y]=levels[i],[a,b]=levels[i+1]
                    beam(sx*r,y,sz*r,sx*a,b,sz*a,3-i,col)
                    for(let j=0;j<5;j++){
                        const k=j/5,m=k+.2,d=r+(a-r)*k,e=r+(a-r)*m
                        beam(sx*d,y+(b-y)*k,sz*d,-sx*e,y+(b-y)*m,sz*e,.66,tokyo&&j%2===1?ivory:col)
                    }
                }
            }
            box(0,33,0,33,4,33,col);box(0,64,0,21,7,21,tokyo?ivory:col)
            for(const [y,w] of [[34,34],[63,22],[119,10]])box(0,y,0,w,1.3,w,stone,2)
            box(0,116,0,9,8,9,col);beam(0,118,0,0,147,0,1.3,col)
            if(tokyo)for(let i=0;i<3;i++)beam(0,122+i*8,0,0,126+i*8,0,1.36,ivory)
            top=147;depth=27;break
        }
        case 'SYD':
            box(0,4,0,88,8,70,stone)
            for(let i=0;i<3;i++)for(const k of [-1,1]){
                const h=33+(i===1?15:0)+(k===1?3:0)
                const q=new T.Quaternion().setFromEuler(new T.Euler(k*.42,0,-.5))
                paint(cone,(i-1)*24,16,k*12,15,h*1.45,20,ivory,0,q)
            }
            width=44;depth=35;top=49;break
        case 'HNL':
        case 'GIG':
            for(let i=0;i<5;i++){
                const rio=city.code==='GIG',h=(rio?116:63)-abs(i-2)*17
                paint(orb,(i-2)*26,0,0,rio?27:40,h,57,rio?0x747b68:0x7f9251,-1)
                paint(orb,(i-2)*26,h*.86,0,14,h*.17,25,0x67833e,-1)
            }
            width=73;depth=57;top=120;break
        case 'SFO':
            for(const j of [-1,1]){
                for(const k of [-1,1])box(k*11,38,j*54,3,88,5,red)
                for(let h=28;h<84;h+=13)box(0,h,j*54,22,3,5,red)
            }
            box(0,18,0,25,4,292,red)
            box(0,20.1,0,21,.2,292,iron)
            for(let i=-140;i<=140;i+=10)box(0,20.3,i,.5,.1,5,ivory)
            for(const x of [-11,11]){
                const cable=t=>abs(t)>54?80-(abs(t)-54)*.63:28+52*(t/54)**2
                for(let i=-144;i<144;i+=6){
                    beam(x,cable(i),i,x,cable(i+6),i+6,.94,red)
                    beam(x,18,i,x,cable(i),i,.39,red)
                }
            }
            width=16;depth=145;top=84;break
        case 'JFK':
            for(let i=0;i<5;i++)box(0,14+i*27,0,38-i*6,28,28-i*4,0xb3a792,1)
            beam(0,130,0,0,163,0,1.4,ivory)
            for(const k of [-1,1])box(k*29,38,8,19,76,25,blue,1)
            top=164;width=39;break
        case 'LHR':
            box(0,36,0,21,72,21,stone,1)
            box(0,78,0,23,23,23,stone)
            for(const k of [-1,1]){
                paint(orb,0,78,k*11.6,8.8,8.8,.5,ivory)
                beam(0,78,k*12.2,0,85,k*12.2,.67,iron)
                beam(0,78,k*12.2,5,75,k*12.2,.67,iron)
            }
            paint(new T.CylinderGeometry(0,16,28,4).rotateY(PI/4),0,103,0,1,1,1,0x334941)
            box(-33,13,8,43,26,25,stone,1)
            top=117;break
        case 'CAI':
            for(let i=0;i<3;i++){
                const size=87-i*20
                paint(new T.CylinderGeometry(0,size*.79,size*.72,4).rotateY(PI/4),-i*30,size*.36,i*94,1,1,1,0xe4b674)
            }
            for(let i=1;i<3;i++)blocks.push({x:ox-i*30,t:ot+i*94,w:39-i*8,d:39-i*8,h:oy+64-i*14})
            width=48;depth=55;top=64;break
        case 'DXB':
            for(let i=0;i<11;i++){
                const r=20-i*1.73
                paint(cylinder,0,9+i*18,0,r,18,r,0x558db1,1)
                beam(0,i*18,-r,0,(i+1)*18,-r,1,ivory)
            }
            beam(0,198,0,0,239,0,1.1,ivory)
            top=239;break
        case 'SIN':
            for(const i of [-1,0,1]){
                box(i*30,36,0,17,73,20,blue,1)
                beam(i*30-9,0,-10,i*30+4,73,-10,1.4,ivory)
            }
            paint(orb,0,76,0,60,5,17,ivory)
            box(0,80,0,88,1,13,0x508589)
            width=58;top=81;break
        }
        blocks.push({x:ox,t:ot,w:width,d:depth,h:top+oy})
        ox=oy=ot=0
    }
    const seed=leg.id+1
    let state=seed*1289
    const random=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296
    for(let i=0;i<64;i++){
        const t=-80+i*66,city=t<1830?leg.from:leg.to
        for(const side of [-1,1]){
            const n=city.zone==='도심'?4:city.zone==='열대'?1:3
            for(let j=0;j<n;j++){
                const x=side*(185+random()*106),z=t+random()*56
                if(abs(z-1150)<135||abs(z-2570)<170)continue
                const h=7+random()**2*(city.code==='JFK'?119:n===4?82:city.code==='CAI'?14:47)
                const w=9+random()*12,d=10+random()*16
                const color=[0x7a9bac,0xb3b4ac,0x6d8292,0x9aafbd,0xc6ab91][Math.floor(random()*5)]
                box(x,h*.5+2,z,w,h+9,d,color,1)
                if(h>34)box(x,h+7,z,w*.6,3,d*.45,0x515f6b)
                blocks.push({x,t:z,w:w/2,d:d/2,h:h+9})
            }
        }
    }
    landmark(leg.from,1150,-1)
    landmark(leg.to,2570,1)
    // 방파제와 도로 사이 가로수, 강변의 작은 배를 같은 버퍼에 배치한다.
    for(const side of [-1,1]){
        for(let t=945;t<3060;t+=11+random()*10){
            const city=t<1830?leg.from:leg.to
            const x=side*(143+random()*14),y=shore(leg,x,t)
            if(y<2||isSand(city)||abs(t-(side===1?2570:1150))<55)continue
            const h=4+random()*6
            box(x,y+.18*h,t,.68,h*.85,.68,0x594a36)
            paint(crown,x,y+.65*h,t,h*.38,h*.47,h*.38,random()>.52?0x477242:0x356044)
            blocks.push({x,t,w:h*.32,d:h*.32,h:y+h})
        }
        for(const t of [1350,1665,2090,2430,2830]){
            const x=side*(52+random()*36),z=t+random()*120
            if(shore(leg,x,z)>-1)continue
            box(x,.52,z,4,1.8,14,0xecf4ff)
            box(x,1.95,z,3.1,1.4,6,0x71869a)
            box(x,2.82,z,3.4,.4,6.2,0xfaf8df)
            blocks.push({x,t:z,w:2,d:7,h:3})
        }
    }
    const g=new T.BufferGeometry()
    for(const [key,data,size] of [['position',points,3],['normal',normals,3],['pigment',pigments,3],['glazing',flags,1]]){
        g.setAttribute(key,new T.Float32BufferAttribute(data,size))
    }
    const terrain=new T.PlaneGeometry(1620,4800,126,360).rotateX(-PI/2).translate(0,0,-2020)
    const pos=terrain.attributes.position,colors=new Float32Array(pos.count*3)
    for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),t=-pos.getZ(i),city=t<1830?leg.from:leg.to
        pos.setY(i,shore(leg,x,t))
        const col=isSand(city)?0xd3a76e:city.zone==='열대'?0x448146:0x688263
        rgba.setHex(col,T.LinearSRGBColorSpace).toArray(colors,i*3)
    }
    terrain.setAttribute('pigment',new T.BufferAttribute(colors,3))
    terrain.setAttribute('glazing',new T.BufferAttribute(new Float32Array(pos.count).fill(-1),1))
    terrain.computeVertexNormals()
    return {geometry:g,terrain,blocks}
}

export function makeTour(scene,detail){
    const material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,side:T.DoubleSide,
        uniforms:{detail:{value:detail},evening:{value:0}}})
    const group=new T.Group()
    scene.add(group)
    let current=-1,blocks=[]
    function set(id){
        group.visible=Number.isInteger(id)
        if(!group.visible||current===id)return
        current=id
        for(const mesh of group.children)mesh.geometry.dispose()
        group.clear()
        const data=build(legs[id])
        blocks=data.blocks
        group.add(new T.Mesh(data.terrain,material),new T.Mesh(data.geometry,material))
        material.uniforms.evening.value=Number(legs[id].dusk)
    }
    function heightAt(x,t){
        let y=shore(legs[current],x,t)
        if(abs(x)>52)for(const block of blocks){
            if(abs(x-block.x)<block.w&&abs(t-block.t)<block.d)y=max(y,block.h)
        }
        return y
    }
    group.visible=false
    return {set,heightAt}
}
