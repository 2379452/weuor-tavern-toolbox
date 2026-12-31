export function createMotion({ S, clamp }) {
    // Foot-only rig: split the two exposed shoes/ankles into small masks, keep skirt and tail static.
    function makeKickRig(source, mirror) {
        const base=document.createElement('canvas'); base.width=740; base.height=900;
        const b=base.getContext('2d'); b.drawImage(source,0,0);
        const masks=[
            [[535,915],[537,943],[536,952],[539,977],[538,987],[533,994],[525,998],[513,1000],[502,997],[495,990],[492,980],[494,967],[499,956],[503,950],[504,937],[513,938],[524,933],[532,925]],
            [[550,915],[554,925],[562,934],[572,941],[580,944],[582,954],[586,965],[590,979],[588,990],[582,996],[573,1000],[561,999],[552,995],[546,987],[545,976],[547,966],[551,956],[550,941]]
        ];
        const map=([x,y])=>[mirror?820-x:x-240,460+(y-460)*440/564];
        const polygon=(ctx,pts,dx=0,dy=0)=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x-dx,y-dy):ctx.moveTo(x-dx,y-dy));ctx.closePath();};
        const feet=masks.map(shape=>{
            const pts=shape.map(map), xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
            const x=Math.floor(Math.min(...xs))-2,y=Math.floor(Math.min(...ys))-2;
            const w=Math.ceil(Math.max(...xs))-x+2,h=Math.ceil(Math.max(...ys))-y+2;
            const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;
            const p=sprite.getContext('2d');polygon(p,pts,x,y);p.clip();p.drawImage(source,-x,-y);
            b.save();b.globalCompositeOperation='destination-out';polygon(b,pts);b.fill();b.restore();
            return {x,y,w,h,sprite,ax:pts[0][0],ay:pts[0][1]};
        });
        const x=Math.floor(Math.min(...feet.map(f=>f.x)))-16,y=Math.floor(Math.min(...feet.map(f=>f.y)))-22;
        const w=Math.ceil(Math.max(...feet.map(f=>f.x+f.w)))-x+16,h=Math.ceil(Math.max(...feet.map(f=>f.y+f.h)))-y+10;
        return {base,feet,box:{x,y,w,h}};
    }
    function renderKick(target,rig,offset) {
        const p=target.getContext('2d'),{x,y,w,h}=rig.box;
        p.clearRect(x,y,w,h);
        p.save();p.beginPath();p.rect(x,y,w,h);p.clip();
        rig.feet.forEach((foot,i)=>{
            const amount=offset*(i?.88:1);
            const angle=-amount/14*4*Math.PI/180;
            p.save();p.translate(foot.ax+amount*.72,foot.ay-Math.abs(amount)*.12);p.rotate(angle);
            p.drawImage(foot.sprite,foot.x-foot.ax,foot.y-foot.ay);p.restore();
        });
        p.drawImage(rig.base,x,y,w,h,x,y,w,h);p.restore();
    }
    const footSwingTarget=(dx,dt)=>clamp(-dx/Math.max(12,dt)*20,-14,14);
    function startKick() {
        const root=S.els.root,target=S.els.kickCanvas;
        if (!target || !S.settings.motion || document.hidden || S.settings.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const side=root.dataset.liftSide || S.settings.side;
        let rig=S.els.kickRigs?.[side];
        if (!rig && S.els.kickSources?.[side]) {
            try { rig=S.els.kickRigs[side]=makeKickRig(S.els.kickSources[side],side==='left'); }
            catch (e) { console.warn('[收纳盒] 摆脚形象加载失败，保留静态形象',e); }
            S.els.kickSources[side]=null;
        }
        if (!rig) return;
        target.style.cssText=S.els.lift.style.cssText;
        const p=target.getContext('2d');if(!p)return;
        p.clearRect(0,0,740,900);p.drawImage(rig.base,0,0);
        S.footMotion={rig,offset:0,target:0,inputAt:performance.now(),last:performance.now(),lastPaint:-Infinity};
        renderKick(target,rig,0);root.classList.add('kick-ready');
    }
    function advanceFootSwing(now) {
        const root=S.els.root,m=S.footMotion;
        S.kickFrame=null;
        if(!m || !root.classList.contains('is-dragging') || !root.classList.contains('kick-ready') || document.hidden || S.settings.hidden || !S.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches){stopKick();return;}
        const age=Math.max(0,now-m.inputAt);
        const wanted=m.target*Math.exp(-Math.max(0,age-55)/95);
        const dt=Math.min(65,Math.max(0,now-m.last));m.last=now;
        m.offset+=(wanted-m.offset)*(1-Math.exp(-dt/65));
        if(age>200 && Math.abs(wanted)<.075 && Math.abs(m.offset)<.075){
            m.offset=0;renderKick(S.els.kickCanvas,m.rig,0);return;
        }
        if(now-m.lastPaint>=1000/24){renderKick(S.els.kickCanvas,m.rig,m.offset);m.lastPaint=now;}
        S.kickFrame=requestAnimationFrame(advanceFootSwing);
    }
    function moveFeet(dx,dt,now) {
        if(!S.els.root.classList.contains('kick-ready'))startKick();
        const m=S.footMotion;if(!m)return;
        m.target=footSwingTarget(dx,dt);m.inputAt=now;
        if(S.kickFrame==null){m.last=now;S.kickFrame=requestAnimationFrame(advanceFootSwing);}
    }
    function stopKick() {
        if(S.kickFrame!=null)cancelAnimationFrame(S.kickFrame);
        S.kickFrame=null;S.footMotion=null;S.els.root?.classList.remove('kick-ready');
    }

    return { stopKick, moveFeet };
}
