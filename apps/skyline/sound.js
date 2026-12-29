// 속도에 맞춰 엔진음과 풍절음의 대역을 바꾼다.
export function makeAudio(){
    let ctx,master,turbine,wind,thrust,whine,rolling,noise
    function start(){
        if(!ctx) {
            ctx=new AudioContext()
            master=ctx.createGain()
            master.gain.value=0
            master.connect(ctx.destination)
            noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
            const samples=noise.getChannelData(0)
            for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
            const source=ctx.createBufferSource()
            source.buffer=noise
            source.loop=true
            const filter=(type,hz,volume)=>{
                const f=ctx.createBiquadFilter()
                f.type=type;f.frequency.value=hz
                const gain=ctx.createGain()
                gain.gain.value=volume
                source.connect(f).connect(gain).connect(master)
                return f
            }
            thrust=filter('lowpass',162,.84)
            wind=filter('bandpass',620,.123)
            const vibration=ctx.createBiquadFilter()
            vibration.type='bandpass';vibration.frequency.value=90
            rolling=ctx.createGain()
            rolling.gain.value=0
            source.connect(vibration).connect(rolling).connect(master)
            source.start()
            const tone=(frequency,level)=>{
                const o=ctx.createOscillator()
                o.frequency.value=frequency
                const g=ctx.createGain()
                g.gain.value=level
                o.connect(g).connect(master)
                o.start()
                return o
            }
            turbine=tone(67,.021);whine=tone(532,.0055)
        }
        ctx.resume()
    }
    function step(s,inside) {
        if(!ctx)return
        const adjust=(param,value)=>param.setTargetAtTime(value,ctx.currentTime,.076)
        const ground=s.phase==='roll'||s.phase==='rollout'
        adjust(master.gain,(inside?.56:.81)*(ground?.42+.58*s.power:1))
        adjust(rolling.gain,ground?Math.min(1.4,s.speed*.026)*(s.braking?2:1):0)
        adjust(thrust.frequency,135+s.power*253+s.speed*1.8)
        adjust(wind.frequency,130+s.speed*16+s.load*204)
        adjust(turbine.frequency,39+s.speed*.84+s.power*19)
        adjust(whine.frequency,197+s.speed*8.2+s.power*125)
    }
    function chime(pass,combo) {
        if(!ctx)return
        const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime
        o.frequency.value=pass?620+combo*26:134
        o.frequency.exponentialRampToValueAtTime(o.frequency.value*(pass?1.6:.4),now+.18)
        g.gain.value=.085
        g.gain.exponentialRampToValueAtTime(.001,now+.32)
        o.connect(g).connect(ctx.destination);o.start();o.stop(now+.34)
    }
    function mute(){
        if(ctx)master.gain.setTargetAtTime(0,ctx.currentTime,.02)
    }
    function touchdown(sink){
        if(!ctx)return
        const source=ctx.createBufferSource()
        source.buffer=noise
        const low=ctx.createBiquadFilter(),gain=ctx.createGain()
        const now=ctx.currentTime
        low.type='lowpass'
        low.frequency.setValueAtTime(1040,now)
        low.frequency.exponentialRampToValueAtTime(82,now+.24)
        gain.gain.setValueAtTime(.28+sink*.13,now)
        gain.gain.exponentialRampToValueAtTime(.002,now+.6)
        source.connect(low).connect(gain).connect(master)
        source.start();source.stop(now+.65)
    }
    return {start,step,mute,chime,touchdown}
}
