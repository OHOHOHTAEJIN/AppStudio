import {heightAGL} from './operations.js'
import * as T from 'three'

// 계기판의 고정 부분은 한 번만 그리고, 비행 중에는 작은 표시 장치만 갱신한다.
function paintPanel(w,h,draw) {
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    draw(canvas.getContext('2d'))
    const texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    return texture
}
function circle(c,x,y,r,fill,outline='#546473',w=2) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2)
    c.fillStyle=fill;c.fill();c.strokeStyle=outline;c.lineWidth=w;c.stroke()
}
function panel(c){
    const g=c.createLinearGradient(0,0,0,320)
    g.addColorStop(0,'#58616a');g.addColorStop(.09,'#27303b');g.addColorStop(.4,'#151e2b');g.addColorStop(1,'#060a10')
    c.fillStyle=g;c.fillRect(0,0,1536,320)
    c.textAlign='center'
    for(const x of [92,328,1208,1444]) {
        circle(c,x,162,109,'#090e15','#111922',9)
        circle(c,x,162,98,'#0e171d','#717981',3)
        c.save();c.translate(x,162)
        for(let j=0;j<50;j++){
            const a=(j-25)*.101
            c.save();c.rotate(a)
            c.fillStyle=j>39?'#ff9e52':'#d2e3d9'
            c.fillRect(-1,-91,2,j%5===0?14:7)
            c.restore()
            if(j%5===0){
                c.font='bold 14px monospace'
                c.fillText(String(j*2),65*Math.sin(a),-65*Math.cos(a)+5)
            }
        }
        c.font='bold 13px monospace';c.fillText(x<500?'RPM':'TEMP',0,31)
        c.restore()
    }
    for(const x of [467,1069]){
        for(let j=0;j<6;j++)circle(c,x,60+j*39,10,'#475056','#090d10',5)
    }
    c.fillStyle='#070d12';c.fillRect(496,23,544,256)
    for(const x of [527,1008]){
        circle(c,x,46,8,'#27323a')
        circle(c,x,248,8,'#27323a')
    }
    c.font='bold 13px monospace'
    c.fillStyle='#d7dfcb'
    c.fillText('F L I G H T   /   0 7',768,45)
}
export function makeCockpit(cam) {
    const cockpit=new T.Group()
    cam.add(cockpit)
    const dark=new T.MeshStandardMaterial({color:0x202633,metalness:.5,roughness:.44})
    const bevel=new T.MeshStandardMaterial({color:0x55606a,metalness:.46,roughness:.32})
    const outline=new T.MeshBasicMaterial({color:0x0b1016})
    function attach(g,m,x,y,z){
        const mesh=new T.Mesh(g,m)
        mesh.position.set(x,y,z)
        mesh.layers.set(1);mesh.renderOrder=6
        cockpit.add(mesh)
        return mesh
    }
    const frame=new T.Group()
    cockpit.add(frame)
    for(const s of [-1,1]){
        const curve=new T.CatmullRomCurve3([
            new T.Vector3(s*1.21,-.65,-1.06),new T.Vector3(s*1.14,-.07,-1.07),
            new T.Vector3(s*.917,.42,-1.13),new T.Vector3(s*.32,.94,-1.25)
        ])
        for(const [r,mat,z] of [[.061,outline,-.018],[.049,dark,0],[.011,bevel,.032]]){
            const bar=attach(new T.TubeGeometry(curve,36,r,10,false),mat,s*(r-.043),0,z)
            frame.add(bar)
        }
        for(let i=0;i<6;i++){
            const p=curve.getPoint(.06+i*.122)
            frame.add(attach(new T.CylinderGeometry(.013,.013,.026,6),bevel,p.x,p.y,p.z+.045))
        }
        const wall=attach(new T.BoxGeometry(1,.4,.29),dark,s*.91,-.677,-1.01)
        wall.rotation.z=-s*.18
        const cap=attach(new T.BoxGeometry(1,.041,.296),outline,s*.91,-.47,-1.02)
        cap.rotation.z=-s*.18
    }
    // 계기를 가리는 차광판과 작동하는 계기
    const shade=new T.Shape()
    shade.moveTo(-.91,-.74);shade.lineTo(-.77,-.466);shade.lineTo(-.55,-.352)
    shade.lineTo(-.31,-.32);shade.lineTo(.31,-.32);shade.lineTo(.55,-.352)
    shade.lineTo(.77,-.466);shade.lineTo(.91,-.74)
    attach(new T.ExtrudeGeometry(shade,{depth:.12,bevelSize:.015,bevelThickness:.013,bevelSegments:3}),dark,0,0,-1.18)
    const fixed=paintPanel(1536,320,panel)
    const screen=paintPanel(512,210,()=>{})
    screen.generateMipmaps=false
    screen.minFilter=T.LinearFilter
    const screenContext=screen.image.getContext('2d')
    attach(new T.PlaneGeometry(1.26,.263),new T.MeshBasicMaterial({map:fixed}),0,-.502,-1.02)
    attach(new T.PlaneGeometry(.39,.16),new T.MeshBasicMaterial({map:screen}),0,-.489,-1.007)
    const needles=[]
    for(const x of [92,328,1208,1444]){
        const needle=attach(new T.BoxGeometry(.004,.069,.002).translate(0,.032,0),new T.MeshBasicMaterial({color:0xffc67c}),(x-768)/1536*1.26,-.503,-1.013)
        needles.push(needle)
    }
    function update(s,active) {
        cockpit.visible=active
        if(!active)return
        frame.scale.x=cam.aspect/2.04
        const height=Math.tan(cam.fov*Math.PI/360)/.624
        cockpit.scale.set(height,height,1)
        cockpit.position.set(.008*s.rollRate,-.01*s.load,0)
        cockpit.rotation.z=s.rollRate*.006
        needles.forEach((n,i)=>n.rotation.z=-.42-i*.11-.97*s.power-.13*s.load)
        const c=screenContext
        c.fillStyle='#061820';c.fillRect(0,0,512,210)
        c.save()
        c.beginPath();c.rect(194,0,124,210);c.clip()
        c.translate(256,103);c.rotate(s.bank)
        c.translate(0,s.pitch*113)
        c.fillStyle='#1682a8';c.fillRect(-170,-220,340,220)
        c.fillStyle='#87512e';c.fillRect(-170,0,340,220)
        c.fillStyle='#ffffff';c.fillRect(-170,-2,340,4)
        for(let j=-4;j<=4;j++)c.fillRect(-25,j*26,50,2)
        c.restore()
        c.textAlign='center'
        c.fillStyle='#7adedc';c.font='bold 19px monospace'
        c.fillText('KM/H',86,49);c.fillText('ALT M',426,49)
        c.fillStyle='#97ffbe';c.font='bold 52px monospace'
        c.fillText(Math.round(s.speed*3.6),86,112);c.fillText(Math.round(s.phase?heightAGL(s):s.y),426,112)
        c.fillStyle='#ffcf70';c.fillRect(213,100,34,6);c.fillRect(265,100,34,6)
        screen.needsUpdate=true
    }
    return update
}
