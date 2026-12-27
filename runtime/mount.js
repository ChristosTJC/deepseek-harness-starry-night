// 收拢两尖而非缩窄整条月牙。图标与釉面共用截面位移。
function lunarBend(y){
  const arc=(y-331)/280;
  return arc*arc*(65+18*arc*arc);
}
// 星空是工作台的外壳。位置和时钟只改变天幕、星尘与月牙，不移动可选择的文字。
function mountStarFrame(host) {
  const html=document.documentElement;
  const sky=atmosphere(host);
  const mist=sky.mist;
  const crescent=host.querySelector('#sn-crescent');
  const wrap=makeLayer(host,'div','overflow:visible;isolation:isolate;inset:auto;');
  const map={x:0,y:0,k:1,height:0};
  const paintCanvas=makeLayer(wrap);
  const fx=makeLayer(wrap).getContext('2d');
  const state=paintState();
  const navigation=host.querySelector('#sn-moon');
  state.lunarPose=[0,0,1,1];
  state.swell=state.tiltX=state.tiltY=0;
  const events=new AbortController();
  const opt={signal:events.signal};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const seed=document.createElement('button');
  seed.type='button';
  seed.id='sn-seed';
  seed.title='展开星夜 · 拖动可移动';
  seed.setAttribute('aria-label',seed.title);
  seed.style.cssText='position:fixed;width:84px;height:84px;border:0;border-radius:50%;cursor:grab;touch-action:none;transform:translate(-50%,-50%);z-index:999;outline-offset:2px;padding:0;background:transparent;';
  installStarJewel(seed);
  seed.hidden=true;
  document.body.append(seed);
  let start,paint,frameID,closed=false,baseTime=0,previous=0;
  let aimX=0,aimY=0,tiltX=0,tiltY=0,shade=colors.blue;
  let ballX=innerWidth*.82,ballY=innerHeight*.23,drag,transition,folded=false,focus;
  let pin=[118,197],moonFade=1;
  const quiet=()=>reduce.matches;
  const windowsApp=location.protocol==='dsh-app:' && html.dataset.platform==='win32';
  let clipping,moveFrame=0;
  function sendWindow(action){
    return fetch('/harness-depth/window',{
      method:'POST',
      headers:{
        'X-Star-Window':action,
        'X-Star-Position':[ballX,ballY,innerWidth,innerHeight].join(',')
      },
      keepalive:action==='expand',
      signal:action==='fold'?clipping.signal:undefined
    }).then(response=>{
      if(!response.ok)throw Error('星夜窗口请求失败：'+response.status);
      return response;
    });
  }
  // 保持连接直到用户展开。窗口控制不可用时立即回到会话，不留下蓝色空窗。
  async function clipToStar(){
    const connection=new AbortController();
    clipping=connection;
    try{
      const response=await sendWindow('fold');
      await response.body.pipeTo(new WritableStream());
    }catch(error){
      if(clipping===connection)console.warn(error);
    }
    if(clipping===connection)unfold();
  }
  function releaseWindow(){
    window.setStarDesktopFolded?.(false);
    if(!clipping)return;
    const connection=clipping;
    clipping=null;
    cancelAnimationFrame(moveFrame);
    moveFrame=0;
    sendWindow('expand').catch(console.warn).finally(()=>connection.abort());
  }
  function moveWindow(){
    moveFrame=0;
    if(!clipping)return;
    const connection=clipping;
    sendWindow('move').catch(error=>{
      if(clipping!==connection)return;
      console.warn(error);
      unfold();
    });
  }
  if(windowsApp)window.addEventListener('pagehide',releaseWindow,opt);
  function placeBall(x,y){
    ballX=pixel(clamp(x,42,innerWidth-42)); ballY=pixel(clamp(y,windowsApp?84:42,innerHeight-42));
    seed.style.left=ballX+'px';seed.style.top=ballY+'px';
    if(clipping&&!moveFrame)moveFrame=requestAnimationFrame(moveWindow);
  }
  const pixel=value=>Math.round(value*devicePixelRatio)/devicePixelRatio;
  function sizeCanvas(canvas,width,height,scale){
    const left=pixel((1360-width)*.5*map.k);
    const top=pixel((660-height)*.5*map.k);
    canvas.width=Math.round(width*scale);
    canvas.height=Math.round(height*scale);
    Object.assign(canvas.style,{left:left+'px',top:top+'px',
      width:pixel(width*map.k)+'px',height:pixel(height*map.k)+'px'});
  }
  function resize(){
    placeBall(ballX,ballY);
    // 树干所在的中线保持原尺寸；只把上下两股云带拉开。
    map.k=Math.min(innerWidth/1300,innerHeight/656);
    map.x=pixel((innerWidth-1360*map.k)/2);
    map.y=pixel((innerHeight-660*map.k)/2);
    html.style.setProperty('--map-x',map.x+'px');
    html.style.setProperty('--map-y',map.y+'px');
    html.style.setProperty('--map-unit',map.k+'px');
    Object.assign(wrap.style,{left:map.x+'px',top:map.y+'px',width:1360*map.k+'px',height:660*map.k+'px'});
    const projected=paint?.backend==='WebGL2';
    map.height=projected?clamp((innerHeight/map.k-600)*.433,0,104):0;
    const elongate=pixel(map.height*map.k*.99);
    state.lunarPose[2]=1+elongate/(330*map.k);
    html.style.setProperty('--rise',map.height*map.k+'px');
    html.style.setProperty('--sn-elongate',elongate+'px');
    if(crescent){
      // WebGL 在同一个表面绘制景深和月牙；2D 回退只保留一层原画。
      crescent.hidden=projected;
      const [left,top,width,height]=[57,42,151,578].map(v=>pixel(v*map.k)+'px');
      Object.assign(crescent.style,{left,top,width,height});
    }
    sky.arrange();
    const scale=Math.min(map.k*devicePixelRatio,3.15);
    sizeCanvas(fx.canvas,...frameSize,scale);
    if(projected)sizeCanvas(paintCanvas,...frameSize,scale);
    else sizeCanvas(paintCanvas,1360,660,1);
  }
  function replay(){
    if(transition||folded)return;
    start=performance.now();
    html.setAttribute('data-star-replay','');
  }
  function fold(){
    if(transition||folded||!paint)return;
    focus=document.activeElement;
    const ring=host.querySelector('#sn-orbit');
    if(ring){
      const box=ring.getBoundingClientRect();
      pin=[(box.left+box.width*.5-map.x)/map.k,(box.top+box.height*.5-map.y)/map.k];
    }
    html.setAttribute('data-star-folded','');
    transition={at:performance.now(),back:false};
  }
  function unfold(){
    if(transition||!folded)return;
    releaseWindow();
    transition={at:performance.now(),back:true};
    folded=false;
    host.style.visibility='';
    frameID=requestAnimationFrame(animate);
  }
  function projectFold(t){
    const {at,back}=transition;
    const s=quiet()?1:clamp((t-at)/(back?640:550));
    const p=back?1-s:s;
    const m=sample(RIG.flight,1574+p*15);
    const k=map.k;
    const steer=smooth(.27,1,p);
    const x=(ballX-innerWidth/2-380*k)*steer, y=(ballY-innerHeight/2+188*k)*steer;
    if(paint.backend==='WebGL2'){
      state.bend={matrix:m,pin,coefficients:sample(RIG.bend.flight,1574+p*15),step:p};
      wrap.style.transform='translate3d('+x+'px,'+y+'px,0)';
    }else{
      m[4]*=k;m[5]*=k;m[6]/=k;m[7]/=k;
      m[0]+=x*m[6]/1e4;m[1]+=x*m[7]/1e4;m[2]+=y*m[6]/1e4;m[3]+=y*m[7]/1e4;
      m[4]+=x;m[5]+=y;
      host.style.transform=transform(m);
    }
    mist.style.opacity=1-smooth(0,.34,p);
    host.style.opacity=1-smooth(.81,1,p);
    seed.hidden=p<.6;seed.style.opacity=smooth(.6,.93,p);
    if(s>=1){
      transition=null;folded=!back;
      wrap.style.transform='';
      state.bend=null;
      previous=0;
      host.style.transform='';host.style.opacity='';
      if(back){
        html.removeAttribute('data-star-folded');
        if(focus?.isConnected)focus.focus({preventScroll:true});
      } else {
        host.style.visibility='hidden';
        seed.focus({preventScroll:true});
        if(windowsApp)clipToStar();
        else window.setStarDesktopFolded?.(true);
      }
    }
  }
  seed.addEventListener('pointerdown',e=>{
    if(!folded || e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,u:ballX,v:ballY,moved:false};
    seed.setPointerCapture(e.pointerId);seed.style.cursor='grabbing';
  },opt);
  window.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(Math.hypot(x,y)>4)drag.moved=true;
    if(drag.moved)placeBall(drag.u+x,drag.v+y);
  },opt);
  window.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.moved)unfold();
    drag=null;seed.style.cursor='grab';
  },opt);
  window.addEventListener('pointercancel',()=>{drag=null;seed.style.cursor='grab'},opt);
  seed.addEventListener('click',e=>{if(e.detail===0)unfold()},opt);
  window.addEventListener('keydown',e=>{
    if((folded||transition)&&!e.altKey&&!e.metaKey){
      if(e.key==='Escape')unfold();
      if(e.key!==' '&&e.key!=='Enter')e.preventDefault();
      e.stopPropagation();
    }
  },{capture:true,...opt});
  function point(e){
    if(transition||folded||quiet())return;
    const x=(e.clientX-map.x)/(1360*map.k),y=(e.clientY-map.y)/(660*map.k);
    aimX=clamp(x*2-1,-1,1);aimY=clamp(1-y*2,-1,1);
    state.x=335+x*1360;state.y=198+y*660;
    state.press=.47;
  }
  function rest(){aimX=0;aimY=0;state.press=0}
  // 星雾属于工作台。只有收星完全结束后，星体以外才交给桌面。
  function hit(x,y){
    return !folded||!!drag||Math.hypot(x-ballX,y-ballY)<39;
  }
  function dust(t){
    const n=330;
    for(let i=0;i<n;i++){
      const a=i*86.14661;
      const x=.17+.69*((.153+i*.618034)%1)+.003*Math.cos(a+t*.37);
      const y=.166+.595*((i*.725194)%1)+.003*Math.sin(2*a+t*.32);
      const away=Math.abs(y-.51);
      const power=.42+.42*Math.sin(t*1.64+a);
      const shade=(.48+.31*smooth(.1,.41,away))*(1-state.veil*.83);
      const k=(i%41===0?3.7:i%7===0?1.22:.72)*(.74+power*.55);
      fx.globalAlpha=shade*power;
      const u=1360*x+(i%3-1)*18*state.tiltX,v=660*y+(i%3-1)*13*state.tiltY;
      if(k>2.5) flare(fx,u,v,k,1);
      else {
        fx.fillStyle=i%4?'#c6dcff':'#fff0a1';
        fx.beginPath();fx.ellipse(u,v,k,k*.84,0,0,TAU);fx.fill();
      }
    }
    fx.globalAlpha=1;
    const sweep=t%10;
    if(quiet()||sweep>1.76)return;
    // 赏画时流星穿越星空。阅读时让轨迹沿膨胀后的上缘掠过，避开代码和文字。
    const lift=state.swell;
    const path=html.hasAttribute('data-sn-gallery')
      ? [[0,1190,76],[.45,1090,107],[.97,922,147],[1.5,780,179]]
      : [[0,1188,16],[.45,1070,31-.32*lift],[.97,906,52-.56*lift],[1.5,740,77-.72*lift]];
    ribbon(fx,path,sweep,.26,1.68*state.flow,false);
  }
  function animate(now){
    if(closed)return;
    if(transition)projectFold(now);
    if(folded)return;
    frameID=requestAnimationFrame(animate);
    if(previous&&(document.hidden||!wrap.offsetWidth))return;
    const f=174+Math.max(0,now-start)*.03;
    if(previous && now-previous<(f<284||transition||Math.abs(aimX-tiltX)+Math.abs(aimY-tiltY)>.03?13:31))return;
    // 首次移动或切回窗口后不追赶停顿的时间，避免整片高光在一帧内跃过卷边。
    const dt=Math.max(.001,Math.min(1/30,(now-previous)*.001));
    previous=now;
    const blend=1-Math.exp(-dt*7.8);
    tiltX=lerp(tiltX,quiet()?0:aimX,blend); tiltY=lerp(tiltY,quiet()?0:aimY,blend);
    const turn=quiet()?0:smooth(278,295,f);
    // 相机绕阅读平面旋转：星空在玻璃之后，月牙在之前，正文始终固定。
    const glance=turn*state.flow;
    state.tiltX=tiltX*glance;
    state.tiltY=-tiltY*glance;
    const back=perspective(state.tiltX*.243,state.tiltY*.305);
    back[4]=state.tiltX*8;
    back[5]=state.tiltY*7;
    if(f<278){
      const [tx,ty,mag]=sample(RIG.camera,f);
      back[0]=back[3]=mag;
      back[4]=tx-1015+mag*266;
      back[5]=ty-528-mag*22;
    }
    state.camera=back;
    if(paint.backend==='Canvas2D'){
      const framePose=back.slice();
      framePose[6]/=map.k;framePose[7]/=map.k;
      framePose[4]*=map.k;framePose[5]*=map.k;
      paintCanvas.style.transform=transform(framePose);
    }
    const dx=state.tiltX*map.k,dy=state.tiltY*map.k;
    const nearX=pixel(-dx*11.4),nearY=pixel(-dy*9.6);
    const reveal=smooth(244,267,f);
    state.lunarPose[0]=nearX/map.k;
    state.lunarPose[1]=nearY/map.k;
    sky.draw(state.time,dx,dy);
    host.style.setProperty('--star-pose','translate3d('+nearX+'px,'+nearY+'px,0)');
    host.style.setProperty('--star-reveal',state.bend?0:reveal);
    if(f>=270&&html.hasAttribute('data-star-replay'))html.removeAttribute('data-star-replay');
    state.time=quiet()?0:(now-baseTime)/1000;
    state.frame=f;
    state.stream=state.time*.64;
    const open=html.hasAttribute('data-sn-gallery')||f<269;
    const editor=document.activeElement;
    const writing=!open && editor?.matches('[data-composer-input]') && !!editor.querySelector('[data-lexical-text]');
    html.toggleAttribute('data-sn-writing',!!writing);
    state.flow=lerp(state.flow,writing?.28:1,blend*.58);
    const dimMoon=writing&&!html.matches('[data-sn-wheel],[data-sn-drawer]')&&!navigation?.matches(':hover,:focus-within');
    moonFade=lerp(moonFade,dimMoon?.59:1,blend*(dimMoon?.61:1));
    state.lunarPose[3]=reveal*moonFade;
    const welcome=!!document.querySelector('[data-content-phase="hero"]');
    const full=!welcome || !!document.querySelector('[data-global-panel], [data-shortcut-modal="settings"], [data-sidebar-right-open]');
    state.veil=lerp(state.veil,open?0:(!full&&innerWidth>=980?.35:1),blend);
    const expansion=f<262?0:full?1:open?.97:.91;
    state.swell=lerp(state.swell,map.height*expansion,blend);
    state.pigment=shade.map((x,i)=>lerp(state.pigment[i],x,blend));
    paint(state);
    fx.setTransform(1,0,0,1,0,0);
    fx.clearRect(0,0,fx.canvas.width,fx.canvas.height);
    fx.globalCompositeOperation='lighter';
    fx.scale(fx.canvas.width/frameSize[0],fx.canvas.height/frameSize[1]);
    fx.translate((frameSize[0]-1360)*.5-335,(frameSize[1]-660)*.5-198);
    if(state.bend){
      trailShower(fx,0,0,state.bend.step,2);
      return;
    }
    if(f<287) birth(fx,f);
    fx.translate(335,198);
    if(f>258)dust(state.time);
  }
  resize();
  const ready=initArt().then(images=>{
    if(closed)return;
    paint=createPaint(paintCanvas,images,true);
    resize();
    wrap.dataset.painter=paint.backend;
    state.swell=map.height*.91;
    baseTime=performance.now();start=baseTime-4000;
    // 首帧也属于加载过程。此时原版仍可见，切换快照不必等待下一次动画帧。
    animate(baseTime);
    window.starHitTest=hit;
    window.addEventListener('resize',resize,opt);
    window.addEventListener('pointermove',point,{passive:true,...opt});
    window.addEventListener('blur',rest,opt);
    window.addEventListener('pointerdown',e=>{
      if(quiet()||window.starControlHit?.(e.clientX,e.clientY)||folded)return;
      point(e);
      state.wave={x:state.x,y:state.y,t:state.time};
    },opt);
  });
  return {ready,replay,fold,setTheme(name){shade=colors[name]||colors.blue;sky.tint(name)},destroy(){
    if(folded)releaseWindow();
    closed=true;cancelAnimationFrame(frameID);paint?.release();
    html.removeAttribute('data-star-folded');html.removeAttribute('data-star-replay');
    html.removeAttribute('data-sn-writing');
    events.abort();wrap.remove();mist.remove();seed.remove();
    for(const name of ['--map-x','--map-y','--map-unit','--rise','--sn-elongate'])html.style.removeProperty(name);
    if(window.starHitTest===hit)delete window.starHitTest;
  }};
}
mountStarFrame.lunarBend=lunarBend;
mountStarFrame.sail=material.arc;
mountStarFrame.orbit=material.orbit;
window.mountStarFrame=mountStarFrame;
