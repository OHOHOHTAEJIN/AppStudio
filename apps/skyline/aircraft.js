import {fleet} from './career.js'
import {makeGear} from './gear.js'
import * as T from 'three'
import {skyGLSL} from './scenery.js'

const {cos,sin,PI}=Math
const wingTip=5.22

// 동체와 수직미익의 도장. 좌표 단위는 기체 모델과 동일한 미터이다.
function livery(fin,model=fleet[0]) {
    const image=document.createElement('canvas')
    image.width=image.height=fin?512:1536
    const c=image.getContext('2d')
    const red=model.color, coal='#1d2837', silver=model.base, cream='#fff9ed'
    c.fillStyle=fin?red:silver
    c.fillRect(0,0,image.width,image.height)
    const shape=(points,fill,stroke,thickness=.012)=>{
        c.beginPath()
        for (const [x,y] of points)c.lineTo(x,y)
        if(fill){c.closePath();c.fillStyle=fill;c.fill()}
        if(stroke){c.lineWidth=thickness;c.strokeStyle=stroke;c.stroke()}
    }
    const line=(points,w=.012,color='#27334299')=>shape(points,null,color,w)
    const ink=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    const type=(str,x,y,size,color=coal)=>{
        c.fillStyle=color;c.font='italic 900 '+size+'px Arial,sans-serif'
        c.fillText(str,x,y)
    }
    if(fin) {
        c.scale(128,-171);c.translate(0,-2.8)
        shape([[0,0],[4,0],[4,1.1],[0,.43]],coal)
        line([[0,.68],[4,1.34]],.12,cream)
        ink(coal,0,2.27,4,.4)
        ink(cream,0,2.21,4,.04)
        line([[2.96,.25],[3.33,2.24]],.022,'#151b23aa')
        c.save();c.scale(1,-1)
        type(model.number,2.1,-1.35,.74,cream)
        type('스카이라인',2.07,-.49,.18,cream)
        c.restore()
    } else {
        c.scale(128,128);c.translate(6,6.3)
        ink(coal,-1.2,-6.3,2.4,1.35)
        ink(red,-1.2,-4.96,2.4,.17)
        ink(coal,-.5,-4.4,1,4.38)
        for(const side of [-1,1]){
            c.save()
            c.scale(side,1)
            // 외판 경계, 점검 덮개와 리벳
            for(let x=.15;x<5.4;x+=.58) {
                for(let z=-5;z<5.3;z+=.87){
                    ink(Math.sin(x*6+z*12)>0?'#11233312':'#ffffff1c',x,z,.58,.87)
                    line([[x+.58,z],[x,z],[x,z+.87]],.008,'#2733427a')
                    for(let n=0;n<9;n++)ink('#1d2a3855',x+.02,z+n*.1,.011,.013)
                }
            }
            shape([[.33,-4.12],[.72,-2.8],[1.31,-1.75],[2.3,-.86],[.96,-.65],[.47,-1.4]],red)
            shape([[.53,-1.58],[1.68,-.22],[5.55,2.07],[5.55,2.67],[4.8,2.67],[.87,.14]],red)
            line([[1.56,.27],[4.65,2.33]],.138,coal)
            line([[1.56,.38],[4.65,2.43]],.044,cream)
            shape([[4.36,.63],[5.6,1.44],[5.6,3.3],[4.62,2.66]],red)
            line([[4.58,.8],[4.87,2.6]],.06,cream)
            line([[1.57,-1.27],[5.39,1.65]],.115,coal)
            line([[1.61,-.96],[4.9,1.58]],.021)
            line([[1.46,.23],[1.46,2.17],[4.87,2.51]],.018)
            line([[1.42,1.38],[3.5,1.77],[4.89,2.12]],.038)
            line([[3.49,1.78],[3.4,2.6]],.03)
            for(let i=0;i<8;i++)ink(coal,1.04,-1.42+i*.09,.27,.047)
            // 날개 표식
            c.save()
            c.translate(2.76,1.12)
            c.rotate(.2)
            c.beginPath();c.arc(0,0,.33,0,PI*2);c.fillStyle=coal;c.fill()
            shape([[-.44,.04],[0,-.24],[.44,.04],[.11,.02],[0,.21],[-.11,.02]],cream)
            shape([[0,-.11],[.075,.024],[0,.15],[-.075,.024]],red)
            c.restore()
            line([[.47,-.73],[.51,2.89],[.27,3.83]],.043)
            ink('#34425366',.54,-.35,.05,3.36)
            shape([[.47,-1.83],[.92,-.38],[.92,2.65],[.63,3.5],[.67,-.09]],red)
            ink('#223447',.61,2.27,.74,1.55)
            ink('#ffbf42',.24,.92,.095,.35)
            for(let i=0;i<10;i++)ink(coal,.13,1.78+i*.06,.24,.031)
            shape([[1.03,2.57],[3.9,4.24],[3.36,5.35],[1.66,4.14]],red)
            line([[1.06,3.14],[3.52,4.71]],.14,cream)
            line([[1.06,3.29],[3.52,4.86]],.108,coal)
            line([[1.1,4.33],[3.43,4.78]],.025)
            ink(coal,3.24,3.47,.53,2.22)
            c.restore()
        }
        type(model.number,-1.22,-.05,.38,cream)
        type('VX',.75,-.03,.32,cream)
        ink('#3c4a5b',-.17,-.28,.34,.79)
        ink('#ffc04d',-.12,-.18,.24,.18)
    }
    if(!fin&&model.id){
        for(const side of [-1,1]){
            c.save();c.scale(side,1)
            const t=model.tip
            shape([[1.3,-1.22],[5.4,t-1.14],[5.5,t+.11],[4.73,t+.08],[1.35,-.41]],red)
            line([[1.43,-1.33],[5.25,t-1.08]],.087,cream)
            line([[1.5,-.38],[5.18,t+.22]],.06,coal)
            if(model.id===3)shape([[1.2,-.75],[5.4,-2.33],[5.45,-.93],[4.81,-.88],[1.12,.05]],red)
            c.restore()
        }
    }
    const texture=new T.CanvasTexture(image)
    texture.flipY=false;texture.anisotropy=4
    return texture
}

const flightVS=`
attribute float surface;
attribute vec3 tint;
varying vec3 local,normalWorld,world,albedo;
varying float tag;
uniform vec2 deflect;
uniform float flap;
void main(){
    tag=surface;
    local=position;
    albedo=tint;
    vec3 p=position,n=normal;
    if(surface==0. && abs(p.x)>1.44 && abs(p.x)<3.6 && p.z>1.6) {
        p.y-=(p.z-1.6)*flap*.59;
        n.z+=.59*flap*n.y;
    }
    if(surface==6.){
        float a=deflect.x*sign(p.x)*.18+deflect.y*.24;
        p.y+=(p.z-3.85)*a;
        n.z-=a*n.y;
    }
    normalWorld=normalize(mat3(modelMatrix)*n);
    vec4 pos=modelMatrix*vec4(p,1.);
    world=pos.xyz;
    gl_Position=projectionMatrix*viewMatrix*pos;
}`
const flightFS=skyGLSL+`
varying vec3 local,normalWorld,world,albedo;
varying float tag;
uniform sampler2D hull,fin;
uniform float power;
void main(){
    vec3 n=normalize(normalWorld);
    vec3 v=normalize(cameraPosition-world);
    vec3 rd=reflect(-v,n);
    vec3 env=mix(vec3(.13,.25,.30),skyColor(rd),smoothstep(-.22,.2,rd.y));
    float edge=pow(1.-clamp(dot(n,v),0.,1.),4.);
    float lambert=max(0.,dot(n,sun));
    float spec=max(0.,dot(rd,sun));
    vec3 paint=albedo;
    float gloss=.11;
    float metal=.06;
    if(tag<.5 || tag>5.5) {
        paint=texture2D(hull,(local.xz+vec2(6.,6.3))/12.).rgb;
        float occlusion=exp(-3.*abs(abs(local.x)-1.04))*smoothstep(-1.,1.,local.z);
        paint*=1.-.28*occlusion;
    } else if (tag<1.5) {
        paint=texture2D(fin,vec2((local.z-.46)*.25,(2.8-local.y)/3.)).rgb;
    } else if(tag<2.5){
        gloss=.3;
        metal=.27;
    } else if(tag<3.5){
        gl_FragColor=vec4(mix(vec3(.021,.067,.097),env*vec3(.91,1.02,1.1),.34+edge*.63)
            +vec3(1.,.83,.55)*pow(spec,54.)*.88,1.);
        return;
    } else if(tag<4.5) {
        float radius=length(vec2(abs(local.x)-.895,local.y+.115))/.39;
        float ring=pow(max(0.,cos(27.*radius)),5.);
        vec3 cold=vec3(.39,.105,.039)*(.74+ring)+vec3(.84,.26,.03)*smoothstep(.46,1.,radius);
        vec3 hot=vec3(1.85,1.12,.61)-vec3(.4,.7,.55)*radius+ring*.5;
        gl_FragColor=vec4(mix(cold,hot,power),1.);
        return;
    }
    vec3 ambient=mix(vec3(.33,.425,.5),vec3(.82,.88,.97),n.y*.5+.5);
    vec3 key=vec3(1.03,.796,.511);
    vec3 base=paint*(ambient+key*lambert*.67);
    vec3 sheen=key*(pow(spec,22.)*.21+pow(spec,260.)*1.16);
    vec3 color=mix(base,env,metal)+env*(gloss*.34+edge*.32)+sheen;
    gl_FragColor=vec4(mix(color,color*vec3(.58,.62,.8),dusk),1.);
}`

// 단면을 이어 붙여 날개와 동체의 두께가 부드럽게 변하도록 한다.
function airframe(model=fleet[0]){
    const pos=[],indices=[],surfaces=[],colors=[]
    function loft(sections,point,kind,color=0xffffff,reverse=false,sides=32) {
        const first=pos.length/3
        for(let i=0;i<sections.length;i++) {
            for(let j=0;j<sides;j++){
                const a=first+i*sides+j,b=first+i*sides+(j+1)%sides
                pos.push(...point(sections[i],j*PI*2/sides))
                surfaces.push(kind)
                colors.push((color>>16)/255,(color>>8&255)/255,(color&255)/255)
                if(i>0) {
                    if(reverse)indices.push(a-sides,a,b-sides,b-sides,a,b)
                    else indices.push(a-sides,b-sides,a,b-sides,b,a)
                }
            }
        }
    }
    function body(x,sections,kind=0,color) {
        loft(sections,([z,rx,ry,y=0],a)=>[x+rx*cos(a),y+ry*sin(a),z],kind,color)
    }
    function foil(side,sections,vertical=false,kind=0) {
        loft(sections,([x,y,front,back,h],a)=>{
            const d=sin(a)*h*(1+.37*cos(a))
            return [side*(x+(vertical?d:0)),y+(vertical?0:d),front+(back-front)*(.5-.5*cos(a))]
        },kind,0xffffff,(side<0)!==vertical,20)
    }
    body(0,[[-6.27,.008,.008,-.21],[-5.98,.13,.12,-.17],[-5.43,.315,.28,-.12],[-4.8,.48,.428,-.06],
        [-4.18,.57,.5,.01],[-3.45,.647,.566,.04],[-2.6,.702,.62,.06],[-1.4,.796,.64,.067],
        [-.21,1.095,.625,.054],[1.65,1.26,.495,.01],[2.74,1,.42,-.022],[3.6,.49,.33,-.06],
        [4.2,.27,.22,-.08],[4.69,.035,.035,-.1],[4.7,.002,.002,-.1]])
    body(0,[[-4.38,.25,.12,.422],[-3.36,.53,.263,.52],[-2.44,.584,.28,.543],[-1.44,.57,.239,.57],[-.39,.425,.127,.63],[1.51,.124,.04,.5]],5,0x16212b)
    body(0,[[-4.35,.075,.08,.481],[-3.92,.365,.318,.517],[-3.43,.474,.527,.55],
        [-2.94,.512,.599,.571],[-2.5,.523,.62,.581],[-1.85,.519,.56,.59],[-1.35,.455,.46,.59],[-.44,.29,.19,.62]],3)
    for(const [z,r,h,y] of [[-3.4,.491,.55,.55],[-1.84,.53,.58,.59]]){
        body(0,[[z-.037,r,h,y],[z+.037,r,h,y]],2,0x263038)
    }
    body(0,[[-1.36,.459,.482,.587],[-.97,.502,.415,.61],[-.05,.4,.235,.614],[1.5,.32,.136,.463],[2.9,.24,.108,.291],[3.7,.125,.063,.21]])
    const nozzle=(x,z1,r1,z2,r2,color,kind=2)=>body(x,[[z1,r1,r1,-.115],[z2,r2,r2,-.115]],kind,color)
    for(const s of [-1,1]){
        if(model.id===0){
            foil(s,[[.42,.05,-3.57,2.98,.42],[.94,.048,-2.23,2.41,.335],[1.33,.045,-1.43,2.23,.232],
               [2,.036,-.863,2.23,.158],[3.4,.044,.182,2.34,.114],[4.65,.068,1.11,2.48,.074],[5.2,.084,1.6,2.54,.045],[5.22,.087,1.65,2.49,.016]])
            foil(s,[[1.416,.061,2.69,4.31,.094],[1.54,.03,2.73,4.46,.092],[3.27,-.113,4.02,4.81,.063],[3.45,-.116,4.25,4.78,.013]],false,6)
            foil(s,[[.876,.163,.19,3.71,.14],[.941,.51,.99,3.77,.104],[1.337,1.547,2.11,3.98,.078],
                [1.666,2.396,2.916,4.12,.044],[1.687,2.445,2.97,4.09,.012]],true,1)
        }else{
            // 삼각익, 카나드를 단 후퇴익, 전진익을 각각 다른 단면으로 구성한다.
            const profiles=[
                null,
                [[.5,.05,-3.2,3.8,.42],[1.6,.04,-1.87,3.6,.21],[5.2,.09,2.32,3.15,.045]],
                [[.5,.05,-2.68,3.28,.42],[1.7,.05,-1.68,1.85,.22],[3.7,.08,1.27,2.9,.08],[5.2,.09,2.8,3.45,.036]],
                [[.45,.05,-1.96,3.77,.42],[1.48,.025,-.69,3.04,.22],[5.2,.09,-1.99,-.75,.048]]
            ]
            foil(s,profiles[model.id])
            if(model.id===1){
                if(s===1)foil(1,[[0,.2,.23,4.36,.19],[0,1.31,1.52,4.35,.13],[0,2.86,3.14,4.37,.044]],true,1)
                foil(s,[[5.14,.04,2.29,3.16,.045],[5.21,.73,2.79,3.12,.023]],true,1)
            }else{
                foil(s,[[.46,.25,-3.47,-1.9,.1],[2.13,.17,-2.03,-1.65,.04]],false,2)
                if(model.id===2){
                    foil(s,[[.88,.24,.36,3.81,.149],[1.12,2.57,2.51,4.1,.052]],true,1)
                    foil(s,[[1.12,.06,2.9,4.32,.1],[2.88,.24,4.14,4.8,.025]],false,6)
                }else{
                    foil(s,[[.81,.1,1.21,4.22,.15],[2.94,1.94,3.57,4.46,.053]],true,1)
                    foil(s,[[1.2,.06,2.2,4.22,.112],[3.37,-.04,2.34,3.34,.035]],false,6)
                }
            }
        }
        const x=s*.895
        body(x,[[-2.005,.442,.41,-.213],[-1.75,.515,.492,-.17],[-.5,.613,.591,-.114],
            [.84,.649,.63,-.104],[1.9,.617,.613,-.114],[2.95,.576,.58,-.115],[3.25,.556,.55,-.115]])
        body(x,[[-2.01,.445,.415,-.213],[-2.04,.371,.371,-.213],[-1.2,.09,.09,-.192]],5,0x0e141d)
        const tip=model.tip
        body(s*5.18,[[tip-1.3,.012,.012,.084],[tip-.85,.072,.069,.084],[tip-.01,.056,.058,.084],[tip+.19,.025,.028,.084]],2,0x454d5c)
        nozzle(x,3.24,.555,3.68,.524,0x58545a)
        for(let j=0;j<4;j++) nozzle(x,3.27+j*.113,.561-j*.008,3.3+j*.113,.56-j*.008,0x232734)
        nozzle(x,3.66,.525,4.19,.458,0x191e27)
        // 노즐을 둘러싼 티타늄 판
        for(let j=0;j<18;j++) {
            const angle=PI*j/9
            loft([[3.65,.541],[4.204,.466]],([z,r],k)=>{
                const a=angle+.16*cos(k),radius=r+.016*sin(k)
                return [x+cos(a)*radius,-.115+sin(a)*radius,z]
            },2,j%2?0x635e5c:0x534c4a,true,8)
        }
        nozzle(x,4.2,.461,4.228,.381,0x312d2d)
        nozzle(x,4.227,.383,3.99,.368,0x3a2525)
        nozzle(x,3.99,.37,3.989,.001,0xff8437,4)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('surface',new T.Float32BufferAttribute(surfaces,1))
    geo.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return geo
}

function radial(){
    const c=document.createElement('canvas')
    c.width=c.height=128
    const ctx=c.getContext('2d')
    const glow=ctx.createRadialGradient(64,64,0,64,64,64)
    for(const [radius,opacity] of [[0,1],[.12,.8],[.3,.29],[.6,.074],[1,0]])glow.addColorStop(radius,'rgba(255,255,255,'+opacity+')')
    ctx.fillStyle=glow
    ctx.fillRect(0,0,128,128)
    return new T.CanvasTexture(c)
}

export function makeAircraft(panorama){
    const jet=new T.Group()
    const gear=makeGear(jet)
    const uniforms={
        panorama:{value:panorama},hull:{value:livery(false)},fin:{value:livery(true)},
        dusk:{value:0},flap:{value:0},power:{value:0},deflect:{value:new T.Vector2()},time:{value:0}
    }
    const shell=new T.Mesh(airframe(),new T.ShaderMaterial({
        uniforms,side:T.DoubleSide,vertexShader:flightVS,fragmentShader:flightFS
    }))
    jet.add(shell)
    const sprite=radial()
    function lamp(x,y,z,color,size){
        const glow=new T.Sprite(new T.SpriteMaterial({
            color,map:sprite,transparent:true,blending:T.AdditiveBlending,depthWrite:false
        }))
        glow.scale.setScalar(size)
        glow.position.set(x,y,z)
        jet.add(glow)
        return glow
    }
    const lamps=[],exhaust=[],plumes=[]
    const flameMaterial=new T.ShaderMaterial({
        uniforms,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
        vertexShader:`varying vec2 vUv;
            void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 vUv;uniform float time,power;
            void main(){
                float s=1.-vUv.y;
                float striation=.77+.23*sin(vUv.x*100.5+time*9.);
                float diamond=.75+.25*cos(s*24.-time*5.);
                vec3 c=mix(vec3(1.,.31,.064),vec3(.34,.61,.98),s);
                gl_FragColor=vec4(c,striation*diamond*(1.-s)*(.21+.68*power));
            }`
    })
    for(const s of [-1,1]){
        lamps.push(lamp(wingTip*s,.098,2.51,s<0?0xff2314:0x09ff9a,.68))
        exhaust.push(lamp(.895*s,-.115,4.29,0xff671b,2.8))
        const plume=new T.Mesh(new T.CylinderGeometry(.38,.006,1,28,1,true),flameMaterial)
        plume.rotation.x=Math.PI/2
        plume.position.set(s*.895,-.115,4.22)
        plume.geometry.rotateX(Math.PI)
        plume.geometry.translate(0,.5,0)
        jet.add(plume);plumes.push(plume)
    }
    function update(time,power,bank,pitch,extension=0,flap=0,dusk=false) {
        gear(extension)
        uniforms.flap.value=flap
        uniforms.dusk.value=Number(dusk)
        uniforms.time.value=time
        uniforms.power.value=power
        uniforms.deflect.value.set(bank,pitch)
        const flicker=.97+.03*sin(86*time)*sin(time*43)
        for(const g of lamps)g.scale.setScalar(time%1.54<.08?1.1:.52)
        for(const g of exhaust) {
            g.material.opacity=(.37+.77*power)*flicker
            g.scale.setScalar(2.3+power*1.45)
        }
        for(const plume of plumes)plume.scale.y=(.29+power*3.87)*flicker
    }
    let current=0
    function select(id){
        if(id===current)return
        const p=fleet[id]
        shell.geometry.dispose()
        shell.geometry=airframe(p)
        uniforms.hull.value.dispose()
        uniforms.fin.value.dispose()
        uniforms.hull.value=livery(false,p)
        uniforms.fin.value=livery(true,p)
        for(const light of lamps)light.position.z=p.tip+.01
        current=id
    }
    return {jet,update,select}
}
