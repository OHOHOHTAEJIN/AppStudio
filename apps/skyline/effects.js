import * as T from 'three'
import {path} from './scenery.js'
import {clamp} from './dynamics.js'

// 통과 지점은 멀리서도 식별되도록 밝은 발광 띠와 안쪽 표시를 쓴다.
export function makeGates(scene) {
    const geometry=new T.RingGeometry(8.6,13.4,96)
    const vertexShader=`
        varying vec2 xy;
        void main(){
            xy=position.xy;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`
    const fragmentShader=`
        varying vec2 xy;
        uniform float highlight;
        void main() {
            float r=length(xy)-11.;
            float a=atan(xy.x,xy.y);
            float phase=abs(fract(a*1.27323954+.5)-.5);
            float tick=1.-smoothstep(.022,.034,phase);
            float rim=abs(r);
            float width=mix(.28,.45,highlight);
            float core=1.-smoothstep(width-.06,width+.06,rim);
            vec3 tint=mix(vec3(1.,.48,.025),vec3(1.,.95,.58),1.-smoothstep(.06,.29,rim));
            float tab=(1.-smoothstep(.68,.88,rim))*tick;
            tint=mix(tint,vec3(1.,1.,.94),tab);
            float glow=.84*exp(-rim*1.41);
            gl_FragColor=vec4(tint,max(core+glow,tab)*(.73+highlight*.27));
        }`
    return Array.from({length:20},(_,i)=>{
        const t=125+i*110
        const gate=new T.Mesh(geometry,new T.ShaderMaterial({
            vertexShader,fragmentShader,uniforms:{highlight:{value:0}},
            depthWrite:false,transparent:true
        }))
        gate.position.set(path(t),28+14*Math.sin(i*1.31),-t)
        gate.layers.set(1)
        scene.add(gate)
        return gate
    })
}

export function makeTrails(scene) {
    const count=23,points=new Float32Array(count*3*4)
    const indices=[],alphas=new Float32Array(count*4)
    for(const b of [0,count*2]) {
        for(let j=0;j<count-1;j++){
            const k=2*j+b
            indices.push(k,k+1,k+2,k+1,k+2,k+3)
        }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage))
    geo.setAttribute('opacity',new T.BufferAttribute(alphas,1).setUsage(T.DynamicDrawUsage))
    geo.setIndex(indices)
    const vapor=new T.Mesh(geo,new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.DoubleSide,
        vertexShader:`attribute float opacity; varying float fade;
            void main(){fade=opacity;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying float fade;
            void main(){gl_FragColor=vec4(.95,.98,1.,fade);}`
    }))
    vapor.layers.set(1)
    vapor.frustumCulled=false
    scene.add(vapor)
    const history=[[],[]]
    function update(jet,s,visible) {
        vapor.visible=visible
        if(!visible){history.forEach(h=>h.length=0);return}
        jet.updateMatrixWorld()
        for(let side=0;side<2;side++){
            const h=history[side]
            const p=new T.Vector3(side?5.18:-5.18,.078,(s.plane?.tip??2.5)+.05).applyMatrix4(jet.matrixWorld)
            if(!h.length||h[0].distanceToSquared(p)>.54){
                h.unshift(p)
                if(h.length>count)h.pop()
            }
            for(let j=0;j<count;j++){
                const pt=j===0?p:h[Math.min(j-1,h.length-1)]
                const k=2*(side*count+j),w=.025+.007*j
                const a=clamp(s.power*.56+s.load-.16,0,.63)*(1-j/count)**2
                alphas[k]=alphas[k+1]=a
                points.set([pt.x-w,pt.y+w,pt.z,pt.x+w,pt.y-w,pt.z],k*3)
            }
        }
        geo.attributes.position.needsUpdate=true
        geo.attributes.opacity.needsUpdate=true
    }
    return update
}
