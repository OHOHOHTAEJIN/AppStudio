import * as T from 'three'
import {ARRIVAL,FIELD,papiWhites} from './operations.js'
import {skyGLSL} from './scenery.js'

// 공항은 진행 방향을 기준으로 구성하고 멀리 떨어진 두 지점에서 같은 버퍼를 공유한다.
function facilities(){
    const vertex=[],normal=[],colors=[],lamps=[],lampColors=[],markers=[]
    const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(.5,16,10)
    const m=new T.Matrix4(),v=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion()
    const rgb=new T.Color()
    function shape(geo,x,y,t,w,h,l,color,rotation=[0,0,0],lit=0){
        q.setFromEuler(new T.Euler(...rotation))
        m.compose(new T.Vector3(x,y,-t),q,new T.Vector3(w,h,l))
        const normals=new T.Matrix3().getNormalMatrix(m)
        rgb.setHex(color,T.LinearSRGBColorSpace)
        const {position,normal:ns}=geo.attributes
        const index=geo.index
        for(let j=0;j<(index?index.count:position.count);j++){
            const k=index?index.getX(j):j
            v.fromBufferAttribute(position,k).applyMatrix4(m)
            n.fromBufferAttribute(ns,k).applyMatrix3(normals).normalize()
            vertex.push(v.x,v.y,v.z);normal.push(n.x,n.y,n.z)
            colors.push(rgb.r,rgb.g,rgb.b,lit)
        }
    }
    const block=(...p)=>shape(box,...p)
    const pole=(x,y,t,top,bottom,height,color,sides=12)=>{
        shape(new T.CylinderGeometry(top,bottom,height,sides),x,y,t,1,1,1,color)
    }
    function lamp(x,y,t,color,size=1,code=0) {
        lamps.push(x,y,-t)
        rgb.setHex(color,T.LinearSRGBColorSpace)
        lampColors.push(rgb.r,rgb.g,rgb.b)
        markers.push(size,code)
    }
    const white=0xfff6d9,blue=0x439dff,yellow=0xffbc49,red=0xff2a12
    const concrete=0xababad,glass=0x386079,roof=0x424956
    // 관제탑 전망실과 통신 안테나
    const tx=68,tt=135
    block(tx,3,tt,18,6,27,concrete)
    block(tx,6,tt,19,.52,28,roof)
    for(let i=0;i<9;i++){
        block(tx-9.05,3.65,tt-11+i*2.7,.15,2.02,2.2,glass)
        block(tx-9.12,4.45,tt-11+i*2.7,.17,.18,2.2,0xffdc97,undefined,1)
    }
    for(let i=0;i<6;i++)block(tx-6.75+i*2.7,3.65,tt-13.55,2.21,2.02,.16,glass)
    block(tx-4.5,1.75,tt-13.68,2.5,3.5,.3,roof)
    pole(tx,16,tt,3.45,5.9,27,0xb4b3af,8)
    for(let j=0;j<7;j++){
        const r=5.7-j*.246
        block(tx-r*.4,8+j*2.7,tt-r*.856,1.45,1.45,.51,glass,[0,-.392,0])
        block(tx-r*.4,8.45+j*2.7,tt-r*.856,1.33,.28,.55,0xffd79f,[0,-.392,0],1)
        pole(tx,7+j*2.7,tt,r+.02,r+.037,.12,roof,8)
    }
    pole(tx,28.6,tt,8,4,4,0x99999a,8)
    pole(tx,30.67,tt,8.45,8.46,.58,roof,8)
    pole(tx,33,tt,7.8,6.4,4.4,0x234e64,8)
    for(let j=0;j<8;j++){
        const a=j*Math.PI/4
        block(tx+6.98*Math.sin(a+.393),33.8,tt+6.98*Math.cos(a+.393),4.97,.23,.33,0xffdd9b,[0,-a-.393,0],1)
        block(tx+7.12*Math.sin(a),33,tt+7.12*Math.cos(a),.36,4.6,.39,0xbfbfc1,[-.31,-a,0])
    }
    pole(tx,35.31,tt,8.52,8.51,.81,0xdadbd5,8)
    pole(tx,36.06,tt,4,8.4,1,roof,8)
    pole(tx,29.8,tt,8.5,8.52,.27,white,8)
    pole(tx,35.61,tt,8.56,8.57,.39,0xb72c23,8)
    pole(tx,39,tt,.19,.29,7,white)
    pole(tx+3.5,37.7,tt,.068,.084,5,white)
    lamp(tx,42.6,tt,red,2,-1)
    for(const off of [-6,6])lamp(tx+off,31,tt,white,.95)
    // 도착 터미널, 유리 파사드와 탑승교
    block(-126,5.8,374,32,11.6,272,concrete)
    block(-126,9.9,374,35,5.8,275,glass)
    for(const y of [7,12.8,14])block(-126,y,374,38,.62,280,0xd0d4d9)
    for(let k=0;k<45;k++) {
        const t=241+k*6.1
        block(-108.45,10.2,t,.32,5.9,.24,0xd5d6d8)
        if(k%4!==0)block(-108.38,10.2,t+2.9,.12,.18,5.45,0xffe0a0,undefined,1)
    }
    for(let k=0;k<4;k++){
        const t=270+66*k
        block(-102,5.57,t,17,3.32,4.5,0xc6ccd2)
        block(-102,5.76,t-2.26,16,1.55,.09,glass)
        block(-94,3.4,t,1.7,6.8,2,roof)
        lamp(-93,7.5,t,red,.75)
    }
    // 격납고 외장과 개폐문
    function hangar(x,t,w,l,accent) {
        block(x,6.8,t,w,13.6,l,0xa0a5ac)
        for(const side of [-1,1]){
            block(x+side*w*.25,14.74,t,w*.52,.73,l+2.5,roof,[0,0,-side*.145])
            block(x+side*w*.5,11.7,t,.25,1.02,l,accent)
            block(x,11.9,t+side*l*.505,w,1.34,.45,accent)
            block(x,5.5,t+side*l*.506,w*.82,10.8,.42,0x535e6a)
            for(let j=-5;j<=5;j++){
                block(x+j*(w*.078),5.37,t+side*(l*.506+.23),.15,10.7,.25,concrete)
            }
            for(let j=-3;j<=3;j++)block(x+side*(w*.5+.1),8.2,t+j*l*.116,.18,2.2,l*.1,glass)
        }
        lamp(x,16.45,t,red,.85,-1)
    }
    hangar(-119,126,47,69,0xc43a2c)
    hangar(-119,202,47,57,0x36719a)
    hangar(-118,670,48,76,0x285d7b)
    hangar(119,335,46,56,0xc13d32)
    hangar(119,405,46,57,0x2d627a)
    // 계류장 소형 제트기
    function commuter(x,t,yaw,accent){
        const part=(geo,px,y,z,w,h,l,col,bank=0,angle=0)=>shape(geo,
            x+px*Math.cos(yaw)+z*Math.sin(yaw),y,t+px*Math.sin(yaw)-z*Math.cos(yaw),
            w,h,l,col,[0,yaw+angle,bank])
        part(sphere,0,2.77,0,3.3,3.33,27,0xeae8e2)
        part(sphere,0,3.24,-10.85,2.08,1.08,4,0x23394e)
        for(const s of [-1,1]){
            part(box,s*6.45,2.49,1.35,13.1,.39,3.1,0xebeae3,0,-s*.318)
            part(box,s*12.63,3.06,3.4,.26,1.49,1.6,accent,-s*.27)
            part(box,s*2.8,3.63,10.24,6.1,.32,1.8,0xc6c9ca,0,-s*.28)
            part(sphere,s*4.2,1.55,.14,1.86,1.86,4.12,accent)
            part(sphere,s*4.2,1.55,-1.6,1.23,1.23,.81,0x1f252d)
            part(box,s*1.23,.72,2.4,.46,1.44,.55,0x1b202a)
            for(let i=-6;i<=6;i++)part(box,s*(1.655-.008*i*i),3.0,i*1.08,.12,.39,.35,glass)
        }
        part(box,0,.72,-7,.35,1.44,.52,0x282e34)
        part(box,0,5.06,10.3,.48,5.3,3.42,accent)
    }
    commuter(-84,306,1.51,0xc7392b)
    commuter(-84,443,1.51,0x265591)
    commuter(-89,588,1.37,0xf59b24)
    commuter(82,259,-1.22,0xd73720)
    for(const [x,t] of [[-73,129],[-88,217],[-84,347],[-92,524],[82,302],[89,446]]){
        block(x,1.51,t,2.7,2.23,6.4,0xdad8cb)
        block(x,1.8,t-3.44,2.63,1.02,1,glass)
        block(x,.63,t,2.84,.78,4.53,0x313440)
        lamp(x,2.78,t,yellow,.41,-1)
    }
    for(let j=0;j<11;j++){
        const t=78+70*j
        pole(-70,8,t,.13,.27,16,0x82858c,8)
        block(-70,16,t,4,.73,1.25,roof)
        for(let k=-1;k<=1;k++)lamp(-70+k,15.87,t-.7,white,1.13)
    }
    // 활주로 경계등, 접근등, 유도로등, 진입각 지시등
    for(let t=8;t<900;t+=24) {
        for(const s of [-1,1]){
            block(s*20.7,.135,t,.32,.27,.32,0x9397a1)
            lamp(s*20.7,.38,t,t<654?white:yellow,1.15)
        }
        for(const x of [-50,-72])lamp(x,.22,t,blue,.75)
        lamp(0,.065,t,t<630?white:t<810&&t%48===8?white:red,.55)
    }
    for(const t of [44,410,853]) {
        for(let j=0;j<6;j++)lamp(-25-j*4.75,.2,t,0x46ff95,.66)
        for(const offset of [-10,10])for(let j=0;j<6;j++)lamp(-25-j*4.75,.26,t+offset,blue,.82)
    }
    for(let k=-10;k<=10;k++){
        lamp(k*1.98,.17,0,0x48ffa1,1.21)
        lamp(k*1.98,.16,900,red,1.15)
    }
    for(let i=1;i<=12;i++){
        const t=-i*18
        pole(0,-2,t,.069,.1,4.56,0xa5a09d,6)
        block(0,.19,t,i===6?26:5,.21,.26,roof)
        const span=i===6?10:2
        for(let k=-span;k<=span;k++)lamp(k*1.15,.43,t,white,1.1,-2)
    }
    for(let i=0;i<4;i++){
        const x=-29-i*5
        block(x,.43,150,1.6,.86,1.1,0x464654)
        lamp(x,.78,149.35,white,2.3,4-i)
    }
    for(const t of [100,350,605,810]){
        for(const side of [-1,1]){
            const x=side*29
            block(x,1,t,3.78,2,.42,0x13181c)
            block(x,.99,t-.22,3.38,1.55,.03,0xfeb52f)
            block(x,1.5,t-.25,1.41,.18,.042,0x141925)
            block(x,1,t-.25,1.41,.18,.042,0x141925)
            for(const sign of [-1,1])block(x+.51*sign,1,t-.25,.23,1.06,.042,0x141925,[0,0,sign*.22])
        }
    }
    for(let j=0;j<41;j++){
        const t=5+j*22
        for(const side of [-1,1]){
            block(side*144,1.6,t,.23,3.2,.23,roof)
            block(side*144,2.82,t,.11,.14,22,roof)
        }
    }
    for(const t of [182,684])pole(34,4,t,.07,.16,8,0xeeeeed,8)
    const geometry=new T.BufferGeometry(),points=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
    geometry.setAttribute('paint',new T.Float32BufferAttribute(colors,4))
    points.setAttribute('position',new T.Float32BufferAttribute(lamps,3))
    points.setAttribute('tint',new T.Float32BufferAttribute(lampColors,3))
    points.setAttribute('marker',new T.Float32BufferAttribute(markers,2))
    return {geometry,points}
}

const groundVS=`
varying vec3 world;
varying vec2 tex;
void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    tex=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const groundFS=skyGLSL+`
varying vec3 world;
varying vec2 tex;
uniform sampler2D groundMap,grain;
uniform vec3 aircraft;
uniform float yaw,lightOn;
void main(){
    vec3 base=texture2D(groundMap,tex).rgb;
    float rough=texture2D(grain,world.xz*.09).b;
    vec3 d=world-cameraPosition;
    vec3 v=normalize(d);
    vec3 c=base*(.79+rough*.4);
    float nearEdge=smoothstep(.45,.5,max(abs(tex.x-.5),abs(tex.y-.5)));
    c=mix(c,vec3(.33,.39,.205)*(.56+rough*.84),nearEdge);
    c+=vec3(.26,.19,.118)*pow(max(0.,dot(reflect(v,vec3(0.,1.,0.)),sun)),18.)*rough;
    vec2 a=world.xz-aircraft.xz;
    float ahead=dot(a,vec2(sin(yaw),-cos(yaw)));
    float lateral=dot(a,vec2(cos(yaw),sin(yaw)));
    float beam=exp(-lateral*lateral/(14.+max(0.,ahead)*2.1))*exp(-abs(ahead-25.)*.026);
    beam*=smoothstep(1.,9.,ahead)*lightOn*exp(-max(0.,aircraft.y-7.)*.06);
    float lit=exp(-length(vec2(world.x+70.,mod(world.z+43.,70.)-35.))*.052);
    vec3 scene=mix(c,c*(vec3(.29,.36,.52)+vec3(1.,.82,.44)*lit+.95*beam),dusk);
    vec2 taxi=vec2(abs(world.x)-20.7,mod(-world.z-8.+12.,24.)-12.);
    scene+=dusk*vec3(.26,.24,.18)*exp(-length(taxi)*.63);
    vec3 fog=mix(vec3(.74,.775,.79),vec3(.19,.24,.39),dusk);
    gl_FragColor=vec4(mix(scene,fog,.82*smoothstep(30.,940.,length(d))),1.);
}`
const lampVS=`
attribute vec3 tint;
attribute vec2 marker;
uniform float clock,whites,dusk;
varying vec3 light;
void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    float z=max(1.,-view.z);
    float flash=marker.y==-1.?step(.58,fract(clock*1.12)):1.;
    if(marker.y==-2.)flash+=3.*step(.87,fract(clock*1.72+position.z/216.));
    light=tint*flash;
    if(marker.y>0.)light=marker.y<=whites?vec3(1.,.99,.87):vec3(1.,.03,.01);
    light*=(1.-smoothstep(800.,1100.,z));
    float falloff=smoothstep(105.,390.,z);
    if(marker.y==0.)light*=mix(1.,mix(.48,.61,dusk),falloff);
    if(marker.y==-2.)light*=mix(.81,.31,falloff);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp((3.4+450./z)*marker.x*(1.+dusk*.46),1.,39.);
}`
const lampFS=`
varying vec3 light;
void main(){
    float r=length(gl_PointCoord-.5)*2.;
    float lightness=.66*exp(-r*r*7.)+.77*(1.-smoothstep(.07,.27,r));
    gl_FragColor=vec4(light*lightness,1.);
}`

function shadow(){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=256
    const c=canvas.getContext('2d')
    c.translate(128,128);c.scale(18,18)
    c.fillStyle='black'
    for(const s of [-1,1]){
        c.beginPath()
        for(const [x,z] of [[0,-6.3],[.7,-4],[1.25,-1.65],[5.23,1.44],[5.23,2.52],[1.42,2.26],[3.5,4.22],[3.4,4.7],[1.43,4.18],[0,4.45]])c.lineTo(s*x,z)
        c.closePath();c.fill()
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(14.2,14.2),new T.MeshBasicMaterial({
        map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,color:0x070e16
    }))
    mesh.rotation.x=-Math.PI/2
    return mesh
}

export async function makeAirport(scene,grain){
    const root=new T.Group()
    const apron=await new T.TextureLoader().loadAsync('art/apron.jpg')
    apron.anisotropy=8
    const uniforms={groundMap:{value:apron},grain:{value:grain},aircraft:{value:new T.Vector3()},
        yaw:{value:0},dusk:{value:0},lightOn:{value:0},clock:{value:0},whites:{value:2}}
    const surface=new T.Mesh(new T.PlaneGeometry(320,1000),new T.ShaderMaterial({uniforms,vertexShader:groundVS,fragmentShader:groundFS}))
    surface.position.z=-450;surface.rotation.x=-Math.PI/2
    const {geometry,points}=facilities()
    const field=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader:`
        attribute vec4 paint;
        varying vec4 base; varying float distanceM; varying float diffuse; varying vec3 point;
        void main(){
            point=position;
            base=paint;
            vec4 p=modelViewMatrix*vec4(position,1.);
            distanceM=length(p);
            diffuse=max(0.,dot(normal,normalize(vec3(.37,.305,-1.))));
            gl_Position=projectionMatrix*p;
        }`,fragmentShader:`
        varying vec4 base; varying float distanceM; varying float diffuse; varying vec3 point;
        uniform float dusk;
        void main(){
            vec3 c=base.rgb*(vec3(.55,.625,.71)+diffuse*vec3(.85,.61,.4));
            float mortar=smoothstep(.93,.99,fract(point.y*.97));
            float seam=smoothstep(.93,.99,fract((point.x+point.z)*.29));
            if(point.y>1.)c*=1.-.092*mortar-.063*seam;
            c*=.68+.32*smoothstep(.0,4.,point.y);
            c=mix(c,c*vec3(.34,.42,.67)+base.w*base.rgb,dusk);
            vec3 fog=mix(vec3(.81,.801,.793),vec3(.16,.22,.36),dusk);
            gl_FragColor=vec4(mix(c,fog,smoothstep(15.,810.,distanceM)),1.);
        }`}))
    const shadows=new T.Mesh(geometry,new T.ShaderMaterial({
        uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
        vertexShader:`
            void main(){
                vec3 p=position;
                p.x-=p.y*.77;
                p.z+=p.y*1.6;
                p.y=.021;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
            }`,
        fragmentShader:`uniform float dusk;
            void main(){gl_FragColor=vec4(.031,.06,.11,.34*(1.-dusk*.87));}`
    }))
    // 스텐실로 그림자가 겹쳐서 너무 어두워지는 현상을 방지한다.
    Object.assign(shadows.material,{stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp})
    const lights=new T.Points(points,new T.ShaderMaterial({uniforms,vertexShader:lampVS,fragmentShader:lampFS,
        transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
    lights.renderOrder=4
    root.add(surface,field,lights,shadows)
    const socks=[]
    for(const t of [182,684]){
        const sock=new T.Group()
        for(let i=0;i<5;i++){
            const segment=new T.Mesh(new T.CylinderGeometry(.61-i*.075,.535-i*.075,1,10,1,true),
                new T.MeshLambertMaterial({color:i%2?0xfaf3df:0xff3714,side:T.DoubleSide}))
            segment.rotation.z=Math.PI/2
            segment.position.x=i+.5
            sock.add(segment)
        }
        sock.position.set(34,8,-t)
        socks.push(sock);root.add(sock)
    }
    const tireMarks=[]
    const smokeMap=document.createElement('canvas')
    smokeMap.width=smokeMap.height=64
    const ctx=smokeMap.getContext('2d')
    const fade=ctx.createRadialGradient(32,32,0,32,32,32)
    fade.addColorStop(0,'white');fade.addColorStop(.49,'#ffffff7a');fade.addColorStop(1,'#ffffff00')
    ctx.fillStyle=fade;ctx.fillRect(0,0,64,64)
    const map=new T.CanvasTexture(smokeMap)
    for(const side of [-1,1]){
        const puff=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,color:0xeaf1fc}))
        const contact=new T.Mesh(new T.PlaneGeometry(1.9,2.3),new T.MeshBasicMaterial({
            map,color:0x000000,transparent:true,depthWrite:false
        }))
        contact.rotation.x=-Math.PI/2
        root.add(puff,contact)
        tireMarks.push({side,puff,contact})
    }
    const silhouette=shadow()
    root.add(silhouette)
    root.traverse(m=>m.layers.set(1))
    scene.add(root)
    return (s,time,active,dusk,menu)=>{
        const t=menu?24:s.t
        const base=t>1800?ARRIVAL:0
        root.visible=active&&t>=base-1170&&t<=base+1130
        if(!root.visible)return
        root.position.set(0,FIELD,-base)
        uniforms.dusk.value=Number(dusk)
        uniforms.lightOn.value=Number(s.gearDown||menu)
        uniforms.whites.value=papiWhites(s)
        uniforms.clock.value=time
        uniforms.aircraft.value.set(s.x,s.y,-t)
        uniforms.yaw.value=s.yaw
        for(const sock of socks){
            sock.rotation.z=(s.wind?-.21:-1.19)+.061*Math.sin(time*4)
            sock.rotation.y=.1*Math.sin(time*1.5)
        }
        const h=Math.max(0,s.y-FIELD)
        for(const {side,puff,contact} of tireMarks){
            const age=s.touch?s.elapsed-s.touch.time:10
            puff.visible=age<1.37&&s.phase==='rollout'
            if(puff.visible){
                puff.position.set(s.touch.offset+side*(1.17+age*.84),.21+age*1.2,-s.touch.distance+age*2)
                puff.scale.set(1.35+age*5.4,.54+age*3.7,1)
                puff.material.opacity=.79*(1-age/1.37)
            }
            contact.visible=h<2.1&&t>base&&t<base+900
            contact.position.set(s.x+side*1.17,.03,base-t+.85)
            contact.material.opacity=.85*Math.max(0,1-(h-1.68)*2)
        }
        silhouette.visible=h<48&&t>=base-40&&t<base+940
        silhouette.position.set(s.x-.42*h,.027,base-t+h*.92)
        silhouette.rotation.z=-s.yaw
        silhouette.material.opacity=(dusk?.32:.65)*Math.exp(-h*.069)
    }
}
