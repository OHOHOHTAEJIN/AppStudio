import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// 앞바퀴와 주 착륙 장치를 각각 회전축에서 접는다.
export function makeGear(jet) {
    const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.58})
    const tires=new T.MeshStandardMaterial({color:0x15181b,roughness:.87})
    const legs=[]
    for(const side of [-1,0,1]){
        const leg=new T.Group(),parts=[]
        const r=side?.365:.277
        const length=1.68-.45-r
        leg.position.set(side*1.17,-.45,side?.85:-3.14)
        function part(g,color,x,y,z,horizontal=false){
            if(horizontal)g.rotateZ(Math.PI/2)
            g.translate(x,y,z)
            const col=new T.Color(color),colors=[]
            for(let i=0;i<g.attributes.position.count;i++)colors.push(col.r,col.g,col.b)
            g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
            parts.push(g)
        }
        part(new T.CylinderGeometry(.094,.066,length,10),0xb4b8b9,0,-length/2,0)
        part(new T.CylinderGeometry(.119,.106,.28,10),0x525866,0,-.19,0)
        part(new T.CylinderGeometry(.083,.083,.59,10),0x464c57,0,-length,0,true)
        part(new T.CylinderGeometry(.032,.043,.91,8).rotateX(-.65),0xabaeac,0,-.31,-.22)
        part(new T.BoxGeometry(.06,.62,.41),0xb1bbc5,side*.24,-.22,-.07)
        for(const dir of [-1,1]){
            const tire=new T.Mesh(new T.TorusGeometry(.7*r,.3*r,10,24),tires)
            tire.rotation.y=Math.PI/2
            tire.position.set(.148*dir,-length,0)
            leg.add(tire)
            part(new T.CylinderGeometry(.52*r,.52*r,.167,16),0x81858c,.148*dir,-length,0,true)
        }
        leg.add(new T.Mesh(mergeGeometries(parts),metal))
        jet.add(leg)
        legs.push(leg)
    }
    return amount=>{
        legs.forEach((leg,i)=>{
            leg.visible=amount>.04
            leg.rotation.x=(1-amount)*(i===1?1.52:-1.52)
            leg.position.y=-.45+(1-amount)*.46
        })
    }
}
