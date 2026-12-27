// 星芒、火粉与笔锋按时间积分以外的确定性公式绘制，拖拽、变速和倒放共用轨迹。
function glow(ctx,x,y,r,power=1,tint='255,184,62') {
  if(power<=.002 || r<.1)return;
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,'rgba(255,250,207,'+clamp(power)+')');
  light.addColorStop(.16,'rgba('+tint+','+clamp(power*.66)+')');
  light.addColorStop(.47,'rgba('+tint+','+clamp(power*.21)+')');
  light.addColorStop(1,'rgba('+tint+',0)');
  ctx.fillStyle=light; ctx.fillRect(x-r,y-r,r*2,r*2);
}
function flare(ctx,x,y,r,opacity=1) {
  if(opacity<.001 || r<=.01)return;
  ctx.save();
  ctx.translate(x,y);
  ctx.globalAlpha*=clamp(opacity);
  glow(ctx,0,0,r*4,.82);
  ctx.fillStyle='#fffef4';
  ctx.beginPath(); ctx.moveTo(0,-r);
  for(let i=0;i<4;i++){
    ctx.quadraticCurveTo(.12*r,-.12*r,r,0);
    ctx.rotate(Math.PI/2);
  }
  ctx.fill(); ctx.restore();
}
// 非等间隔 Hermite 插值，星笔在转弯处仍沿着同一条切线。
function tipPosition(keys,t) {
  let right=1;
  while(right<keys.length-1 && t>keys[right][0])right++;
  const a=keys[right-1], b=keys[right];
  const from=keys[Math.max(0,right-2)],to=keys[Math.min(keys.length-1,right+1)];
  const span=b[0]-a[0], u=clamp((t-a[0])/span);
  return [1,2].map(i=>{
    const v0=span*(b[i]-from[i])/(b[0]-from[0]);
    const v1=span*(to[i]-a[i])/(to[0]-a[0]);
    return lerp(a[i],b[i],u*u*(3-2*u))+u*(1-u)*((1-u)*v0-u*v1);
  });
}
function ribbon(ctx,keys,f,span,width,warm=true,sparks=true) {
  if(f<keys[0][0] || f>keys.at(-1)[0]+span) return;
  const rate=clamp((keys.at(-1)[0]+span-f)/span);
  const points=[];
  for(let i=0;i<=36;i++){
    const at=f-span*i/36;
    if(at>=keys[0][0] && at<=keys.at(-1)[0])points.push(tipPosition(keys,at));
  }
  if(!points.length)return;
  const [x,y]=points[0];
  ctx.save();
  for(let i=3;i<points.length;i+=4){
    const [u,v]=points[i];
    glow(ctx,u,v,width*2.7,rate*.19*(1-i/38),warm?'252,167,60':'67,153,252');
  }
  for(let strand=-4;strand<=4;strand++){
    ctx.beginPath();
    let j=0;
    for(const [u,v] of points){
      const distance=width*strand*.30*Math.sin(j*.091);
      const dx=distance*Math.cos(j*.13+strand);
      const dy=distance*Math.sin(j*.17+strand*.1);
      if(!j)ctx.moveTo(u+dx,v+dy);else ctx.lineTo(u+dx,v+dy);
      j++;
    }
    ctx.lineCap='round';
    ctx.globalAlpha=rate*(strand===0?.96:.6-.11*Math.abs(strand));
    ctx.lineWidth=strand===0?width*.38:width*(.14+.075*Math.cos(strand));
    ctx.strokeStyle=strand===0?'#ffffec': warm?'#ffd578':'#a4deff';
    ctx.stroke();
  }
  ctx.restore();
  if(sparks)flare(ctx,x,y,width*1.65,rate);
}
// 同一笔在不同位置分叉，边缘有飞白。宽度沿曲线法线量取，与朝向无关。
function bristles(ctx,points,width,amount,warm) {
  if(points.length<2||amount<.005)return;
  const last=points.length-1;
  const normals=points.map(([x,y],i)=>{
    const a=points[Math.max(0,i-1)], b=points[Math.min(last,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
    return [-dy/length,dx/length];
  });
  ctx.save();
  ctx.lineJoin='round';ctx.lineCap='round';
  for(let k=-4;k<=4;k++){
    const band=k/4;
    const strand=points.map(([x,y],i)=>{
      const p=i/last;
      const spread=width*(.18+.82*Math.sin(Math.PI*Math.pow(p,.76)));
      const d=spread*(band+.136*Math.sin(8*p+k*.88)+.082*Math.sin(13*p-k));
      return [x+normals[i][0]*d,y+normals[i][1]*d];
    });
    const color=warm?(k%2?'255,197,51':'255,250,149'):(k%2?'114,188,255':'217,240,255');
    const length=Math.hypot(strand[last][0]-strand[0][0],strand[last][1]-strand[0][1]);
    ctx.globalAlpha=clamp(amount*(1-.58*Math.abs(band)));
    if(length>72){
      const wash=ctx.createLinearGradient(...strand[0],...strand[last]);
      wash.addColorStop(0,'rgba('+color+',.92)');
      wash.addColorStop(.45,'rgba('+color+',.76)');
      wash.addColorStop(1,'rgba('+color+',0)');
      ctx.strokeStyle=wash;
    }else ctx.strokeStyle='rgba('+color+',.83)';
    ctx.lineWidth=k===0?3.2:1.7+.73*Math.cos(k*4);
    ctx.beginPath();
    ctx.moveTo(...strand[0]);
    const end=last-Math.floor(5*(1+Math.sin(k)));
    for(let i=1;i<=end;i++)ctx.lineTo(...strand[i]);
    ctx.stroke();
  }
  ctx.restore();
}
function skyBrush(ctx,keys,f,span,width,gain=1,warm=false,spark=false) {
  const start=keys[0][0],end=keys.at(-1)[0];
  if(f<start||f>end+span)return;
  const u=Math.min(f,end), v=Math.max(start,f-span);
  // 起笔先出尖，再铺开笔毛；极短的轨迹不可直接摊成整支笔宽。
  const pressure=smooth(0,Math.min(3,span*.5),u-v);
  const power=gain*smooth(end+span,end,f)*(spark?1:pressure);
  const points=Array.from({length:56},(_,i)=>tipPosition(keys,lerp(u,v,i/55)));
  bristles(ctx,points,width*pressure,power,warm);
  if(spark)flare(ctx,...points[0],10,power);
}
function spiral(ctx,f,x,y){
  // 星笔沿两圈螺线旋出，余迹跟随缩远的镜头，而不是留在固定的屏幕坐标上。
  const tip=tipPosition(RIG.arc,f);
  const theta=Math.atan2(tip[1]-y,tip[0]-x);
  const r=Math.hypot(tip[0]-x,tip[1]-y)*lerp(.8,1,smooth(175,178,f));
  const start=smooth(174.03,175,f),exit=smooth(196,192,f);
  if(start*exit<=0)return;
  const extent=lerp(6.05,3.65,smooth(181,190,f))*start;
  const points=Array.from({length:76},(_,i)=>{
    const u=i/75, a=theta-extent*u;
    const radial=r*(1-u*(.19+.55*smooth(183,176,f))+.051*Math.sin(9*u));
    return [x+Math.cos(a)*radial,y+Math.sin(a)*radial];
  });
  const strength=start*exit;
  glow(ctx,...tip,39,strength,'255,220,81');
  bristles(ctx,points,lerp(5.5,13,smooth(175,180,f)),strength,true);
  flare(ctx,...tip,lerp(8,13,smooth(175,178,f)),strength);
}
function birth(ctx,f) {
  if(f<173 || f>287)return;
  const [x,y]=sample(RIG.camera,f);
  const size=smooth(174.1,181,f)*smooth(196,189,f);
  if(size>0){
    glow(ctx,x,y,107*size,.45,'255,253,180');
    glow(ctx,x,y,56*size,.70,'255,255,199');
    flare(ctx,x,y,30*size,.74);
  }
  spiral(ctx,f,x,y);
  skyBrush(ctx,RIG.arc,f,7.4,15,smooth(189,194,f),f<191||f>216,true);
  skyBrush(ctx,RIG.gold,f,4.3,4.5,1,true,true);
  skyBrush(ctx,RIG.rim,f,4.5,3.7,.85,true,true);
  skyBrush(ctx,RIG.under,f,4,4.8,.92,true,true);
  if(f>274)flare(ctx,1466,689,20*smooth(274,280,f)*smooth(285,280,f));
  for(const [span,width,power,path] of RIG.streamers){
    skyBrush(ctx,path,f,span,width,power);
  }
}
function nightAir(ctx,t,o) {
  if(o.stars){
    const suns=[[749,550,51],[687,376,45],[740,321,31],[615,510,30],[865,332,24],[574,469,17],[789,305,16],[924,382,53]];
    suns.forEach(([x,y,r],i)=>{
      glow(ctx,x,y,1.29*r, (.06+.11*o.twinkle*(.5+.5*Math.sin(t*2.35+3.1*i)))*o.stars);
    });
  }
  if(o.gold) {
    for(let i=0;i<48;i++) {
      const u=(i*.618033989+t*(.021+i%4*.004))%1;
      const x=601+u*1026;
      const y=i%2? 276+20*Math.sin(x*.016)+14*Math.sin(x*.037+i)
                 : 770+20*Math.sin(x*.023+i*.01)+18*Math.cos(i*.82+x*.011);
      ctx.globalAlpha=clamp(Math.sin(t*.67+i)*.6+.3)*o.gold*Math.sin(u*Math.PI);
      ctx.fillStyle=i%3?'#fff3aa':'#9fb9f5';
      ctx.beginPath();ctx.ellipse(x,y,1.5+i%4,.6,-.26,0,TAU);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
}
function toStage(ctx) {
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.globalCompositeOperation='lighter';
  ctx.setTransform(1,0,0,1,-335,-198);
}

// 光束去、回两程的轨迹和尖端朝向均不同。按屏幕弧长收尖，避免在轨迹末端堆成黄点。
function cometStroke(ctx,keys,frame,warm,unfurl) {
  const start=keys[0][0], end=keys.at(-1)[0];
  const power=smooth(start,start+1.6,frame)*smooth(end,end-1.45,frame);
  if(power<.005)return;
  const [x,y]=tipPosition(keys,frame);
  const [x0,y0]=tipPosition(keys,frame+(unfurl?1.4:-1.4));
  const angle=Math.atan2(y0-y,x0-x);
  const span=(warm?121:129)*Math.min(1,Math.hypot(x0-x,y0-y)/45);
  if(span<1)return;
  const distance=Math.hypot(x-1015,y-481);
  const weight=(warm?.9:.76)*smooth(5,64,distance);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.globalAlpha=power*weight;
  const tone=warm?'#ffe58c':'#b7ecff';
  ctx.shadowColor=warm?'#ffbc53aa':'#88eaff88';
  ctx.shadowBlur=2.2;
  const bend=(y>482?1:-1)*(x>1015?1:-1)*Math.min(6.5,.015*distance);
  for(let k=-1;k<=1;k++){
    const gap=k*(warm?2.35:6.6);
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.quadraticCurveTo(.44*span,bend+gap,span,0);
    ctx.lineWidth=k===0?(warm?3.2:1.9):1.52;
    ctx.strokeStyle=k===0?'#fffde9e0':tone;
    ctx.stroke();
  }
  if(warm)flare(ctx,0,0,7.3,.89);
  else if(unfurl)glow(ctx,0,0,8,.42);
  ctx.restore();
}
function trailShower(ctx,dx,dy,s,kind,unfurl=false) {
  if(s<.035 || s>.995)return;
  ctx.save();
  ctx.translate(dx,dy);
  if(kind===1){
    const frame=1473+20*s;
    const paths=unfurl?RIG.foldRays.outward:RIG.foldRays.inward;
    paths.forEach((keys,i)=>cometStroke(ctx,keys,frame,i<3,unfurl));
  } else {
    const path=[[0,615,695],[.2,654,673],[.27,697,661],[.33,737,634],
       [.4,806,561],[.467,862,510],[.534,925,476],[.6,1017,433],
       [.667,1104,399],[.733,1181,376],[.8,1259,362],[.867,1306,357],[1,1395,340]];
    const [x,y]=tipPosition(path,s);
    const strength=smooth(.15,.43,s)*smooth(1,.89,s);
    for(let i=-3;i<=3;i++){
      const px=x+4*i+Math.abs(i%2)*13,py=y+i*11;
      const length=(206+67*Math.sin(i*5))*strength;
      const gradient=ctx.createLinearGradient(px,py,px+length,py-length*.4);
      gradient.addColorStop(0,'#fffde2');gradient.addColorStop(.31,'#ffd66988');
      gradient.addColorStop(1,'#ffd86c00');
      ctx.globalAlpha=(i?.82:1)*strength;
      if(!i)glow(ctx,px,py,56,.96);
      ctx.strokeStyle=gradient;ctx.lineWidth=i?1.65:3;
      ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+length,py-length*.4);ctx.stroke();
      flare(ctx,px,py,i?4.8:24,.87);
    }
  }
  ctx.restore();
}
