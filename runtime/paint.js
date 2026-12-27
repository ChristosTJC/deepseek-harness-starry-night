// 绝对坐标均在录屏 1920×1080 内；画卷矩形为 (335,198)—(1695,858)。
const TAU = 2 * Math.PI;
const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
const lerp = (a,b,x) => a + (b-a)*x;
function smooth(a,b,v) {
  const t=clamp((v-a)/(b-a));
  return t*t*(3-2*t);
}
function sample(keys,frame) {
  if (frame<=keys[0][0]) return keys[0].slice(1);
  let end=1;
  while(end<keys.length && keys[end][0]<frame) end++;
  if (end===keys.length) return keys.at(-1).slice(1);
  const a=keys[end-1], b=keys[end];
  const t=(frame-a[0])/(b[0]-a[0]);
  return a.slice(1).map((v,i)=>lerp(v,b[i+1],t));
}
function identity() { return [1,0,0,1,0,0,0,0]; }
function transform([a,b,c,d,x,y,k,h]) {
  return 'matrix3d('+[a,c,0,k/10000,b,d,0,h/10000,0,0,1,0,x,y,0,1].join(',')+')';
}
function unproject(u,v,m) {
  // 逆投影作浮窗拾取；直接用边界矩形会让透明处也截住桌面鼠标。
  const [a,b,c,d,tx,ty,k,h]=m;
  const xx=a-u*k/1e4,xy=b-u*h/1e4,yx=c-v*k/1e4,yy=d-v*h/1e4;
  const det=xx*yy-xy*yx;
  if(Math.abs(det)<1e-6)return [-10000,-10000];
  return [((u-tx)*yy-(v-ty)*xy)/det,((v-ty)*xx-(u-tx)*yx)/det];
}
function perspective(x,y,depth=0) {
  // 投影分母来自三组静态特征点；玻璃层在弧形导航之前约 30 px/单位。
  const rx=x*.172, ry=y*.172;
  return [Math.cos(rx),0,-Math.sin(rx)*Math.sin(ry),Math.cos(ry),
          (.36+depth*31.14)*x,(.36+depth*31.94)*y,x,y];
}
function opening(f) {
  const [x,y,k]=sample(RIG.camera,f);
  return [k,0,0,k,x-1015+k*266,y-528-k*22,0,0];
}
function initArt() {
  return Promise.all(Object.keys(material).map(async name=>{
    const img=new Image();
    img.src=material[name];
    await img.decode();
    return [name,img];
  })).then(Object.fromEntries);
}
// 高清重绘层按原始长宽比放在月牙右侧，与旧版素材共用运动坐标。
const mural=[91,26,1250,607];
const lunarBounds=[46,42,253,578];
// 画卷在原坐标之外还有一圈可投影区域，给倾斜、膨胀和投影留边。
const frameSize=[1440,928];
const colors = {blue:[0,1,0,0],violet:[1,1,0,0],dim:[0,0,0,0],jade:[0,1,.68,0],rose:[.4,1,0,.64]};
function makeLayer(host,type='canvas',css='') {
  const e=document.createElement(type);
  e.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;'+css;
  if(type==='canvas'){e.width=1360;e.height=660}
  host.append(e);
  return e;
}
function createPaint(canvas,images,frame=false) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false});
  if(!gl) return paint2D(canvas,images,frame);
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const s=gl.createShader(kind);
    gl.shaderSource(s,source);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const sources={night:images.night,growth:images.growth,blueSail:frame?images.arc:images.sail,
    goldenRing:images.orbit,velocity:images.stream};
  if(!frame){
    Object.assign(sources,{relief:images.relief,violet:images.violet,violetSail:images.pale,wind:images.wind});
    const {tile,columns,units}=RIG.wind;
    gl.uniform4f(loc('mesh'),tile[0],tile[1],columns,units);
  }
  const textures=Object.entries(sources).map(([n,src],i)=>{
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
    if(['night','violet','blueSail','violetSail','goldenRing'].includes(n)){
      // 收卷时数十行画材会压到同一个像素，预滤后再沿卷边取样。
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    }
    gl.uniform1i(loc(n),i);
    return tex;
  });
  if(frame){
    gl.uniform4fv(loc("mural"),mural);
    gl.uniform2fv(loc("frameSize"),frameSize);
  }
  gl.uniform4fv(loc("sailBounds"),frame?lunarBounds:[0,0,360,660]);
  const pos=Object.fromEntries(['pigment','lunarPose','surface','pixelScale','life','light','pointer','tilt','tide','age','swell','streamClock','windKeys','camera','curve[0]','roll','pin'].map(n=>[n,loc(n)]));
  function paint(o) {
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.uniform4fv(pos.pigment,o.pigment);
    if(frame){
      gl.uniform1f(pos.pixelScale,gl.drawingBufferWidth/frameSize[0]);
      gl.uniform2f(pos.surface,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.uniform4fv(pos.lunarPose,o.lunarPose);
      gl.uniform1f(pos.swell,o.swell||0);
    }else{
      const key=o.windKey??-1;
      const lo=Math.floor(key);
      gl.uniform3f(pos.windKeys,lo,Math.ceil(key),key-lo);
    }
    gl.uniform1f(pos.streamClock,o.stream??o.time);
    gl.uniform4f(pos.life,o.time,o.frame,o.flow,o.stars);
    gl.uniform4f(pos.light,o.gold,o.swirl,o.village,o.twinkle);
    gl.uniform4f(pos.pointer,o.x,o.y,o.press,o.veil);
    gl.uniform2f(pos.tilt,o.tiltX||0,o.tiltY||0);
    gl.uniform2f(pos.tide,o.wave.x,o.wave.y);
    gl.uniform1f(pos.age,o.time-o.wave.t);
    gl.uniform1i(pos.roll,+!!o.bend);
    if(o.bend||frame){
      const [a,b,c,d,x,y,k,h]=o.bend?o.bend.matrix:o.camera;
      gl.uniformMatrix3fv(pos.camera,false,[a,c,k/1e4,b,d,h/1e4,x,y,1]);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    if(o.bend){
      const {coefficients,pin}=o.bend;
      gl.uniform2fv(pos['curve[0]'],coefficients);
      gl.uniform2fv(pos.pin,pin);
    }
    gl.drawArrays(gl.TRIANGLES,0,o.bend?80*24*6:frame?6:3);
  }
  paint.release=()=>{textures.forEach(t=>gl.deleteTexture(t));gl.deleteProgram(program)};
  paint.backend='WebGL2';
  return paint;
}
function paint2D(canvas,images,frame) {
  const ctx=canvas.getContext('2d');
  const shade=ctx.createRadialGradient(751,302,213,751,302,550);
  shade.addColorStop(0,'#07102a');
  shade.addColorStop(.57,'#07112c');
  shade.addColorStop(1,'rgba(7,17,44,0)');
  const mask=document.createElement('canvas');
  mask.width=images.growth.width;
  mask.height=images.growth.height;
  const m=mask.getContext('2d');
  m.drawImage(images.growth,0,0);
  const ink=m.getImageData(0,0,mask.width,mask.height);
  function paint(o) {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.filter='brightness('+(.29+.71*o.pigment[1])+') hue-rotate('+(-42*o.pigment[2]+45*o.pigment[3])+'deg)';
    if(frame){
      if(o.pigment[0])ctx.filter+=' hue-rotate('+o.pigment[0]*27+'deg)';
      ctx.drawImage(images.night,...mural);
    }else ctx.drawImage(images.night,0,0,canvas.width,canvas.height);
    if(!frame&&o.pigment[0]) {
      ctx.globalAlpha=o.pigment[0];
      ctx.drawImage(images.violet,0,0,canvas.width,canvas.height);
      ctx.globalAlpha=1;
    }
    ctx.filter='none';
    if(frame&&o.veil>0){
      ctx.save();
      ctx.globalCompositeOperation='source-atop';
      ctx.globalAlpha=.93*o.veil;
      ctx.fillStyle=shade;
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.restore();
    }
    if(o.frame<283) {
      for(let i=0;i<ink.data.length;i+=4){
        const t=170+ink.data[i+1]*.5;
        ink.data[i+3]=255*smooth(t-5,t+5,o.frame);
      }
      m.putImageData(ink,0,0);
      ctx.globalCompositeOperation='destination-in';
      ctx.drawImage(mask,0,0,canvas.width,canvas.height);
      ctx.globalCompositeOperation='source-over';
    }
  }
  paint.backend='Canvas2D';
  paint.release=()=>{};
  return paint;
}
function paintState() {
  return {pigment:colors.blue.slice(),time:0,frame:300,flow:1,stars:1,gold:1,swirl:1,village:1,twinkle:1,
    x:0,y:0,press:0,veil:0,wave:{x:0,y:0,t:-10}};
}
