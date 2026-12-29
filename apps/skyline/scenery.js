import * as T from 'three'
import {ARRIVAL,STRETCH,FIELD} from './operations.js'

export const path = t => 32*Math.sin(t*.009)+18*Math.sin(t*.016)
export const skyGLSL = `
uniform sampler2D panorama;
uniform float dusk;
vec3 twilight(vec3 color) {
    return color*mix(vec3(1.),vec3(.26,.36,.61),dusk);
}
const vec3 sun = normalize(vec3(.37,.305,-1.));
vec3 skyColor(vec3 v) {
    vec2 uv = vec2(.5 + atan(v.x,-v.z)*.15915494, 1.-(asin(clamp(v.y,-1.,1.))+.04)*.63661977);
    vec3 color=texture2D(panorama,uv).rgb;
    vec3 night=pow(color,vec3(2.3))*vec3(.33,.48,.82);
    night+=vec3(.49,.164,.057)*exp(-length(v-sun)*3.95)*smoothstep(.5,1.,color.r);
    return mix(color,night,dusk);
}`

const aerial = `
vec3 atmosphere(vec3 base, vec3 p) {
    vec3 ray=p-cameraPosition;
    float dist=length(ray);
    float angle=length(normalize(ray)-sun);
    float glow=exp(-angle*3.2);
    float haze=1.-exp(-dist*(.00182+.0013*exp(-max(0.,p.y)*.029)));
    vec3 air=mix(vec3(.53,.656,.773),vec3(1.13,.879,.70),min(1.,glow*1.83));
    vec3 color=mix(base,air,haze)+vec3(.24,.175,.103)*glow*glow;
    return mix(twilight(color),skyColor(normalize(ray)),smoothstep(400.,625.,dist));
}`
const stretchUniform = 'uniform float stretch;\n'
const mapUV = `
vec2 mapUV(vec3 p){return vec2((768.375+p.x)/1536.,(256.375-p.z/stretch)/3072.);}
`
const fieldGLSL=stretchUniform + `
float plaza(vec3 p) {
    float along=min(abs(p.z+450.),abs(p.z+${ARRIVAL+450}.));
    return step(1.1,stretch)*(1.-smoothstep(0.,1.,max((abs(p.x)-164.)/75.,(along-505.)/100.)));
}
`
const groundVS = fieldGLSL + `
attribute float distant;
uniform float travel;
varying vec3 world;
void main() {
    world=position;world.z*=stretch;
    world.y=mix(position.y,distant,smoothstep(76.,145.,-world.z-travel));
    world.y=mix(world.y,${FIELD-.12},plaza(world));
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const groundFS = skyGLSL + aerial + fieldGLSL + mapUV + `
varying vec3 world;
uniform sampler2D alpine,detail;
void main() {
    if(world.y<-.04)discard;
    vec3 color=texture2D(alpine,mapUV(world)).rgb;
    vec2 rockUV=world.xz+world.y*vec2(.68,-.83);
    float detail1=texture2D(detail,rockUV*.018).b;
    float detail2=texture2D(detail,rockUV.yx*.073).b;
    float contrast = .026 + 1.26*detail1 + .65*detail2;
    color=mix(color,vec3(.38,.43,.21),plaza(world));
    color=pow(color,vec3(1.13))*clamp(contrast,.41,1.78);
    float fog=texture2D(detail,world.xz*.0028).b;
    float veil=exp(-abs(world.y-51.-fog*17.)*.115)*smoothstep(45.,180.,length(world-cameraPosition));
    color=mix(color,vec3(.79,.84,.89),smoothstep(.37,.79,fog)*.43*veil);
    gl_FragColor=vec4(atmosphere(color,world),1.);
}`
const groveVS = fieldGLSL + `
attribute vec2 shade;
varying vec3 world;
varying vec2 tex;
varying float light;
void main() {
    tex=uv;
    vec3 right=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
    world=position+right*shade.x;
    world.z*=stretch;
    if(plaza(world)>.035)world.y=-150.;
    light=shade.y;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const groveFS = skyGLSL + aerial + `
varying vec3 world;
varying vec2 tex;
varying float light;
uniform sampler2D pine;
void main() {
    vec4 leaf=texture2D(pine,tex);
    if(leaf.a<.41+.6*smoothstep(225.,315.,length(world-cameraPosition)) || world.y<0.)discard;
    vec3 color=leaf.rgb*vec3(.97,1.,.96)*light;
    gl_FragColor=vec4(atmosphere(color,world),1.);
}`
const lakeVS = `
varying vec3 world;
varying vec4 proj;
uniform mat4 reflected;
void main() {
    world=(modelMatrix*vec4(position,1.)).xyz;
    proj=reflected*vec4(world,1.);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const lakeFS = skyGLSL + stretchUniform + mapUV + `
varying vec3 world;
varying vec4 proj;
uniform sampler2D alpine,detail,mirror;
uniform vec3 sea;
uniform float clock;
uniform vec3 jetPosition;
void main(){
    vec3 ray=world-cameraPosition;
    vec3 eye=normalize(ray);
    float dist=length(ray);
    vec2 uv=world.xz;
    vec2 drift=clock*vec2(.18,.36);
    vec2 w1=texture2D(detail,(uv+drift)*.026).rg-.5;
    vec2 w2=texture2D(detail,(uv.yx-drift*.67)*vec2(.068,.14)).rg-.5;
    vec2 w3=texture2D(detail,(uv+drift*.44)*vec2(.22,.26)).rg-.5;
    vec2 w=(w1+w2*.56+w3*.34)*vec2(.083,.126);
    vec3 n=normalize(vec3(w.x,1.,w.y));
    vec3 reflected=reflect(eye,n);
    float fresnel=.17+.81*pow(1.-max(0.,dot(n,-eye)),3.);
    vec2 q=proj.xy/proj.w*.5+.5+w*vec2(.28,.74);
    vec3 refl=texture2D(mirror,clamp(q,.002,.998)).rgb;
    vec3 bed=texture2D(alpine,mapUV(world+vec3(w.x,0.,w.y)*8.)).rgb;
    if(sea.b>0.)bed=sea*(.78+.35*texture2D(detail,uv*.003).b);
    vec3 c=mix(twilight(bed)*vec3(.84,1.04,1.16),refl,fresnel);
    float lit=smoothstep(.19,.29,bed.g);
    float sunDot=clamp(dot(sun,reflected),0.,1.);
    float glint=pow(sunDot,1750.)*4.7+pow(sunDot,135.)*.45;
    c+=vec3(1.,.805,.48)*glint*lit*(1.-.97*dusk);
    // 저공 비행 때 수면에 비치는 기체의 그림자
    vec2 delta=world.xz-jetPosition.xz+jetPosition.y*sun.xz/sun.y;
    c*=1.-.42*exp(-dot(delta,delta)*.032)*exp(-jetPosition.y*.043);
    gl_FragColor=vec4(mix(c,twilight(vec3(.684,.745,.792)),smoothstep(112.,560.,dist)),1.);
}`

async function binary(path) {
    const response=await fetch('art/'+path)
    if (!response.ok) throw Error(path)
    return response.arrayBuffer()
}
const width=683
function terrainGeometry(heights, first, last) {
    const verts=[],triangles=[],low=[],distant=[]
    // 계곡 가까이는 2.25m, 양 끝 능선에서는 9m 간격을 쓴다.
    const cols=[]
    for(let c=0;c<width-1;) {
        cols.push(c)
        const edge=Math.abs(c-341)
        c+=edge>144?4:edge>74?2:1
    }
    const stride=cols.length
    for(let i=first;i<=last;i++) {
        for(let k=0;k<stride;k++) {
            const j=cols[k]
            const h=heights[i*width+j]/64-32
            verts.push(j*2.25-768,h,256-i*3)
            const part=(i-first)%3,base=(i-part)*width+j
            const far=part===0?h:((3-part)*heights[base]+part*heights[base+3*width])/192-32
            distant.push(far)
            if(i>first && (i-first)%3===0 && k>0){
                const a=verts.length/3-1,b=a-3*stride
                low.push(b-1,b,a,b-1,a,a-1)
            }
            if(i>first&&k>0){
                const a=verts.length/3-1
                if(Math.abs(j*2.25-768)>240&&h<-.2&&verts[(a-1)*3+1]<-.2&&verts[(a-stride)*3+1]<-.2&&verts[(a-stride-1)*3+1]<-.2
                    &&far<0&&distant[a-1]<0&&distant[a-stride]<0&&distant[a-stride-1]<0)continue
                triangles.push(a-stride-1,a-stride,a,a-stride-1,a,a-1)
            }
        }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('distant',new T.Float32BufferAttribute(distant,1))
    g.setIndex(triangles)
    g.userData.close=g.index
    g.userData.far=new T.Uint16BufferAttribute(low,1)
    return g
}

function treeGeometry(trees, start, end) {
    const vertices=[],uvs=[],shades=[],indices=[]
    for(let i=0;i<trees.length;i+=5){
        const t=trees[i+2]
        if(t<start||t>=end)continue
        const x=trees[i],y=trees[i+1]-.95,h=trees[i+3],b=trees[i+4]
        const a=vertices.length/3,u=(i%3)/3,v=u+1/3
        vertices.push(x,y,-t,x,y,-t,x,y+h,-t,x,y+h,-t)
        uvs.push(u,1,v,1,v,0,u,0)
        shades.push(-h*.25,b*.46,h*.25,b*.46,h*.25,b*1.24,-h*.25,b*1.24)
        indices.push(a,a+1,a+2,a,a+2,a+3)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    g.setAttribute('shade',new T.Float32BufferAttribute(shades,2))
    g.setIndex(indices)
    return g
}

export async function makeScenery(renderer,scene) {
    const loader=new T.TextureLoader()
    async function map(file) {
        const m=await loader.loadAsync('art/'+file)
        m.flipY=false
        return m
    }
    const [panorama,alpine,detail,pine,ridge,grove]=await Promise.all([
        map('sky.jpg'),map('alpine.jpg'),map('detail.png'),map('pine.png'),
        binary('ridge.bin'),binary('grove.bin')])
    const heights=new Uint16Array(ridge), trees=new Float32Array(grove)
    detail.wrapS=detail.wrapT=panorama.wrapS=T.RepeatWrapping
    alpine.anisotropy=4
    const lakeTarget=new T.WebGLRenderTarget(512,256)
    const reflected=new T.Matrix4()
    const uniforms={
        panorama:{value:panorama},alpine:{value:alpine},pine:{value:pine},detail:{value:detail},
        stretch:{value:1},dusk:{value:0},travel:{value:0},clock:{value:0},mirror:{value:lakeTarget.texture},reflected:{value:reflected},
        sea:{value:new T.Color(0)},jetPosition:{value:new T.Vector3()}
    }
    const material=(vertexShader,fragmentShader,side=T.DoubleSide)=>new T.ShaderMaterial({
        uniforms,vertexShader,fragmentShader,side
    })
    const sky=new T.Mesh(new T.SphereGeometry(1050,48,24),material(`
        varying vec3 dir;
        void main(){
            dir=position;
            gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        }`,skyGLSL+`
        varying vec3 dir;
        uniform vec3 sea;
        void main(){
            vec3 v=normalize(dir);
            vec3 c=skyColor(v);
            if(sea.b>0.){
                vec3 horizon=mix(vec3(.81,.85,.91),vec3(.2,.27,.46),dusk);
                float light=pow(max(0.,dot(v,normalize(vec3(.37,.13,-1.)))),18.);
                c=mix(horizon,c,smoothstep(.03,.26,v.y))+vec3(.45,.22,.07)*light;
            }
            gl_FragColor=vec4(c,1.);
        }
    `,T.BackSide))
    sky.frustumCulled=false
    sky.renderOrder=5
    sky.material.depthWrite=false
    const ground=material(groundVS,groundFS)
    const forest=material(groveVS,groveFS)
    scene.add(sky)
    const tiles=[]
    for(let row=0;row<1023;row+=48) {
        const start=row*3-256,end=start+144
        const land=new T.Mesh(terrainGeometry(heights,row,Math.min(1023,row+48)),ground)
        const grove=new T.Mesh(treeGeometry(trees,start,end),forest)
        land.frustumCulled=grove.frustumCulled=false
        scene.add(land,grove)
        tiles.push({land,grove,start,end})
    }
    const lake=new T.Mesh(new T.PlaneGeometry(1800,5500),material(lakeVS,lakeFS))
    lake.position.set(0,0,-2200)
    lake.rotation.x=-Math.PI/2
    scene.add(lake)
    // 수면 반사에는 배경만 사용한다. 기체와 HUD는 기본 카메라에만 보인다.
    const mirrorCam=new T.PerspectiveCamera()
    const target=new T.Vector3(), up=new T.Vector3(0,1,0)
    function update(cam,jet,clock,t,airport=false,dusk=false,route=null) {
        const scale=airport?STRETCH:1
        uniforms.sea.value.setHex(route?route.to.sea:0,T.LinearSRGBColorSpace)
        uniforms.stretch.value=scale
        uniforms.dusk.value=Number(dusk)
        for(const {land,grove,start,end} of tiles) {
            land.visible=!route&&start*scale<t+630 && end*scale>t-190
            const mesh=land.geometry
            mesh.index=start*scale-t>145?mesh.userData.far:mesh.userData.close
            grove.visible=!route&&start*scale<t+325 && end*scale>t-180
        }
        uniforms.travel.value=t
        uniforms.clock.value=clock
        uniforms.jetPosition.value.copy(jet.position)
        mirrorCam.position.copy(cam.position)
        mirrorCam.position.y*=-1
        mirrorCam.up.copy(up).applyQuaternion(cam.quaternion)
        mirrorCam.up.x*=-1
        mirrorCam.up.z*=-1
        cam.getWorldDirection(target)
        target.y*=-1
        mirrorCam.lookAt(target.add(mirrorCam.position))
        mirrorCam.projectionMatrix.copy(cam.projectionMatrix)
        mirrorCam.updateMatrixWorld()
        reflected.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
        lake.visible=false
        renderer.setRenderTarget(lakeTarget)
        renderer.render(scene,mirrorCam)
        renderer.setRenderTarget(null)
        lake.visible=true
    }
    return {update,heightAt:terrainHeight(heights),panorama,detail}
}

export function terrainHeight(heights){
    return function heightAt(x,t) {
        const u=T.MathUtils.clamp((x+768)/2.25,0,width-1.001)
        const v=T.MathUtils.clamp((t+256)/3,0,1022.999)
        const k=Math.floor(v)*width+Math.floor(u)
        const a=u%1,b=v%1
        const h=heights[k]*(1-a)+heights[k+1]*a
        const h2=heights[k+width]*(1-a)+heights[k+width+1]*a
        return (h*(1-b)+h2*b)/64-32
    }
}
