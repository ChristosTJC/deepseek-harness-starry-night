// 与侧栏共用同一枚鲸尾月。浮在桌面时加一层平面底色，保证浅色壁纸上的对比度。
function installStarJewel(button){
  if(button.querySelector(':scope > [data-star-jewel]'))return;
  const holder=document.createElement('span');
  holder.setAttribute('data-star-jewel','');
  holder.setAttribute('aria-hidden','true');
  const root=holder.attachShadow({mode:'open'});
  root.innerHTML=`
    <style>
      :host{position:absolute;inset:0;display:block;pointer-events:none}
      svg{display:block;width:100%;height:100%}
      @media (prefers-reduced-motion:no-preference){
        svg{transition:transform .22s ease-out}
        :host-context(button:hover) svg{transform:translateY(-1px)}
        :host-context(button:active) svg{transform:scale(.93)}
        path:last-child{transform-origin:18.2px 6.9px;transition:transform .32s ease-out}
        :host-context(button:hover) path:last-child{transform:scale(1.15) rotate(12deg)}
      }
    </style>`+whaleMark;
  const svg=root.querySelector('svg');
  svg.setAttribute('viewBox','-9 -9 50 50');
  svg.style.setProperty('--sn-whale','#e0ebff');
  svg.style.setProperty('--sn-north','#f7ce7d');
  svg.insertAdjacentHTML('afterbegin','<circle cx="16" cy="16" r="22.6" fill="#10203e" fill-opacity=".97" stroke="#9fb9de" stroke-width=".7"/>');
  button.append(holder);
}

// 从同一枚矢量星徽生成 Windows 浮窗的预乘 BGRA 位图，只栅格化图标自身。
async function starJewelPixels(button,size){
  const holder=button.querySelector('[data-star-jewel]');
  const svg=holder.shadowRoot.querySelector('svg').cloneNode(true);
  svg.setAttribute('width',size);
  svg.setAttribute('height',size);
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await image.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0);
  const rgba=ctx.getImageData(0,0,size,size).data;
  for(let i=0;i<rgba.length;i+=4){
    const alpha=rgba[i+3]/255;
    const red=rgba[i];
    rgba[i]=rgba[i+2]*alpha;
    rgba[i+1]*=alpha;
    rgba[i+2]=red*alpha;
  }
  return rgba;
}
