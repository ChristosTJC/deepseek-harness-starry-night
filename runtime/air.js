// 星屑填在画框之外的空隙里。远层、近层、映光用不同的景深，中央不叠粒子。
function atmosphere(host){
  // 工作时整层遮住系统壁纸。只有收卷动画才改变雾幕的不透明度。
  const mist=makeLayer(host,'div',
    'overflow:hidden;'+
    'background:radial-gradient(ellipse at 38% 43%,#163663,#0f2143 42%,#06132d 70%,#030819);');
  const haze=makeLayer(mist,'div',
    'background:radial-gradient(ellipse 38% 52% at 24% 51%,#2945839c,transparent 88%),radial-gradient(ellipse 66% 52% at 61% 48%,#173f84b0,transparent 90%);transform-origin:50% 50%;');
  const wash=makeLayer(mist,'div',
    'background:radial-gradient(ellipse 30% 28% at 23% 29%,#ffc66a12,transparent 76%),'+
    'radial-gradient(ellipse 43% 20% at 58% 79%,#305da434,transparent 85%),'+
    'radial-gradient(ellipse at 50% 55%,transparent 46%,#060b1b75 100%);');
  const starPlanes=[makeLayer(mist),makeLayer(mist)];
  function arrange(){
    // 在尺寸变化时只散布一次。移动靠合成层，避免连续读写高分屏像素。
    starPlanes.forEach((canvas,layer)=>{
      const width=innerWidth+112,height=innerHeight+112;
      Object.assign(canvas.style,{left:'-56px',top:'-56px',width:width+'px',height:height+'px'});
      const w=canvas.width=Math.min(4608,Math.round(width*devicePixelRatio));
      const h=canvas.height=Math.round(height*w/width);
      const scale=Math.max(w/1664,devicePixelRatio*.58);
      const ctx=canvas.getContext('2d');
      ctx.globalCompositeOperation='lighter';
      let random=3215+layer;
      function next(){random=(1664525*random+1013904223)>>>0;return random/4294967296}
      for(let i=0;i<(layer?246:1420);i++){
        const x=next()*w,y=next()*h;
        const temp=next();
        const r=scale*(layer?1:.8)*(.39+temp*temp*.7);
        const warm=next()>.69;
        ctx.globalAlpha=(layer?.98:.78)*(.29+next()*.7);
        ctx.fillStyle=warm?'#ffe7ac':'#c3daff';
        if(layer===1&&i%16===0)flare(ctx,x,y,scale*(1.8+temp*2.04),.9);
        else {
          if(temp>.87)glow(ctx,x,y,r*5,.4,warm?'253,193,85':'85,148,255');
          ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
        }
      }
    });
  }
  function tint(name) {
    mist.style.transition='filter .45s ease-out';
    mist.style.filter=name==='dim'?'brightness(.46)':name==='violet'?'hue-rotate(33deg) saturate(.7)':'none';
  }
  function draw(t,dx,dy){
    haze.style.transform='translate3d('+(dx*7)+'px,'+(dy*6)+'px,0) scale('+(1.07+.012*Math.sin(t*.28))+')';
    wash.style.transform='translate3d('+(-dx)+'px,'+(-dy)+'px,0) scale(1.04)';
    starPlanes.forEach((layer,i)=>{
      const k=i?-17:16;
      const px=x=>Math.round(x*devicePixelRatio)/devicePixelRatio;
      layer.style.transform='translate3d('+px(k*dx+5*Math.sin(t*.087+i))+'px,'+px(k*dy+5*Math.sin(t*.125+i))+'px,0)';
      layer.style.opacity=i?.8:.89;
    });
  }
  tint('blue');
  return {mist,arrange,tint,draw};
}
