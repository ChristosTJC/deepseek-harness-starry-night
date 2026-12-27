// 折起后只有这颗玻璃星接收光。手势、焦点和窗口位置仍由外层按钮管理。
function installStarJewel(button){
  if(button.querySelector(':scope > [data-star-jewel]'))return;
  const holder=document.createElement('span');
  holder.setAttribute('data-star-jewel','');
  holder.setAttribute('aria-hidden','true');
  // 每颗星单独封装，避免网页的 SVG 样式或重复的渐变 ID 改变材质。
  const root=holder.attachShadow({mode:'open'});
  root.innerHTML=`
    <style>
      :host{position:absolute;inset:0;display:block;pointer-events:none;isolation:isolate}
      svg{display:block;width:100%;height:100%;overflow:hidden;fill:none;stroke:none;pointer-events:none}
      .glint{opacity:.74}
      :host-context(button:hover) .glint{opacity:1}
      :host-context(button:active) .glint{opacity:.43}
      @media (prefers-reduced-motion:no-preference){
        svg{transition:transform .2s cubic-bezier(.2,.7,.2,1)}
        :host-context(button:hover) svg{transform:translateY(-2px)}
        :host-context(button:active) svg{transform:translateY(1px) scale(.94);transition-duration:.08s}
        .glint,.prism,.star{transition:transform .15s ease-out,opacity .18s}
        .glint{transform:translate(var(--light-x,0px),var(--light-y,0px))}
        .prism{transform:translate(calc(-.65 * var(--light-x,0px)),calc(-.65 * var(--light-y,0px)))}
        .star{transform:translate(calc(.28 * var(--light-x,0px)),calc(.28 * var(--light-y,0px)))}
      }
    </style>
    <svg viewBox="0 0 84 84" xmlns="http://www.w3.org/2000/svg" focusable="false">
      <defs>
        <linearGradient id="alloy" x1=".22" y1=".04" x2=".75" y2=".96">
          <stop stop-color="#fffbe0"/><stop offset=".1" stop-color="#ffe592"/>
          <stop offset=".25" stop-color="#ae702e"/><stop offset=".39" stop-color="#f2ba59"/>
          <stop offset=".51" stop-color="#fff3bd"/><stop offset=".6" stop-color="#dfa452"/>
          <stop offset=".77" stop-color="#9b5a22"/><stop offset=".91" stop-color="#f4bd5d"/>
          <stop offset="1" stop-color="#fff5be"/>
        </linearGradient>
        <linearGradient id="bevel" x1=".1" y1=".85" x2=".93" y2=".19">
          <stop stop-color="#73401c"/><stop offset=".2" stop-color="#ffda71"/>
          <stop offset=".44" stop-color="#fffceb"/><stop offset=".59" stop-color="#b67630"/>
          <stop offset=".8" stop-color="#67401c"/><stop offset="1" stop-color="#ffeca2"/>
        </linearGradient>
        <radialGradient id="sapphire" fx=".42" fy=".36" r=".506">
          <stop stop-color="#1a3363" stop-opacity=".91"/>
          <stop offset=".57" stop-color="#081738" stop-opacity=".96"/>
          <stop offset=".79" stop-color="#102e67" stop-opacity=".96"/>
          <stop offset=".92" stop-color="#346da2" stop-opacity=".92"/>
          <stop offset=".96" stop-color="#9accdf"/><stop offset="1" stop-color="#0b2b50"/>
        </radialGradient>
        <radialGradient id="sky" cx=".32" cy=".03" r=".74">
          <stop stop-color="#c7efff"/><stop offset=".3" stop-color="#689de6" stop-opacity=".65"/>
          <stop offset=".62" stop-color="#537ac9" stop-opacity=".2"/>
          <stop offset="1" stop-color="#3b70ae" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="window" x1=".1" y1="0" x2=".68" y2="1">
          <stop stop-color="#fff"/><stop offset=".42" stop-color="#bfebff" stop-opacity=".35"/>
          <stop offset="1" stop-color="#b7defa" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="ice" x1="0" y1="1" x2="1" y2=".45">
          <stop stop-color="#5497da" stop-opacity="0"/><stop offset=".48" stop-color="#8cddff"/>
          <stop offset=".74" stop-color="#f6ffff"/><stop offset="1" stop-color="#6bb4fc" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="sun" x1=".05" y1="0" x2=".87" y2=".9">
          <stop stop-color="#fff"/><stop offset=".42" stop-color="#fff6ad"/>
          <stop offset=".73" stop-color="#ffd761"/><stop offset="1" stop-color="#d57d1e"/>
        </linearGradient>
        <linearGradient id="ochre" x1=".08" y1=".83" x2=".87" y2=".17">
          <stop stop-color="#ffd655"/><stop offset=".36" stop-color="#d57a19"/>
          <stop offset=".75" stop-color="#f7ad24"/><stop offset="1" stop-color="#fff39f"/>
        </linearGradient>
        <linearGradient id="glaze" x1=".12" y1=".12" x2=".78" y2="1">
          <stop stop-color="#fff0a4"/><stop offset=".32" stop-color="#ffca48"/>
          <stop offset=".72" stop-color="#b75a10"/><stop offset="1" stop-color="#f8bd40"/>
        </linearGradient>
        <clipPath id="lens"><circle cx="42" cy="42" r="34.4"/></clipPath>
        <path id="spark" d="M0-6Q.5-.6 5.5 0Q.5.55 0 6Q-.55.55-5.5 0Q-.55-.6 0-6Z"/>
        <path id="spokes" d="M42 13Q44 29.8 49.6 34.4Q54.3 39.1 68 42Q54.3 44.9 49.6 49.6Q44 54.2 42 71Q40 54.2 34.4 49.6Q29.7 44.9 16 42Q29.7 39.1 34.4 34.4Q40 29.8 42 13Z"/>
      </defs>

      <!-- 断开的外轨和双层倒角，留出透明的外沿 -->
      <g stroke-linecap="round">
        <path d="M2.3 47A40 40 0 0 1 55 4.17M81.8 38A40 40 0 0 1 31 80.46" stroke="#142244" stroke-opacity=".55" stroke-width="1.4"/>
        <path d="M2.3 47A40 40 0 0 1 55 4.17M81.8 38A40 40 0 0 1 31 80.46" stroke="url(#alloy)" stroke-width=".82"/>
        <circle cx="42" cy="42" r="36.15" stroke="#0a142f" stroke-width="4.6"/>
        <circle cx="42" cy="42" r="36.4" stroke="url(#alloy)" stroke-width="3"/>
        <circle cx="42" cy="42" r="35.9" stroke="url(#bevel)" stroke-width="1.4"/>
        <path d="M5.2 40.7A36.85 36.85 0 0 1 39 5.27M78.55 46.2A36.8 36.8 0 0 1 54 76.8" stroke="#fffaca" stroke-width=".65"/>
      </g>
      <circle cx="42" cy="42" r="34.6" fill="url(#sapphire)"/>
      <g clip-path="url(#lens)">
        <ellipse cx="42" cy="30" rx="34" ry="23" fill="url(#sky)"/>
        <path d="M9 36A33.6 33.6 0 0 1 68 21C59 16 41 16 34 23C22 35 15 32 9 45Z" fill="url(#window)" opacity=".6"/>
        <path d="M10 48Q13 60 23 66Q11 55 12 40Z" fill="#9cdaff" opacity=".75"/>
        <path d="M11 51A32 32 0 0 0 29 71" stroke="#dafffe" stroke-width=".7"/>
        <path d="M20 64Q54 85 73 41Q69 79 35 75Z" fill="url(#ice)" opacity=".53"/>
        <g class="prism" fill="url(#ice)">
          <path d="M36 73Q67 68 74 40A32.5 32.5 0 0 1 36 73Z"/>
          <path d="M44 68Q56 64 66 54Q59 67 44 68Z"/>
        </g>
        <g fill="#fff5bf">
          <use href="#spark" transform="translate(57.2 26.3) scale(.5)"/>
          <use href="#spark" transform="translate(24.5 55.9) scale(.4)"/>
          <circle cx="26.7" cy="30.4" r=".85"/><circle cx="19" cy="35" r=".63"/>
          <circle cx="60.3" cy="53.7" r=".9"/><circle cx="51" cy="61" r=".55"/>
          <circle cx="65.6" cy="32.3" r=".53"/><circle cx="30" cy="62.4" r=".64"/>
        </g>
        <g class="glint" fill="#f3fdff">
          <path d="M14 29Q21 13 38.7 12Q24 15 14 29Z"/>
          <ellipse cx="23.5" cy="21.4" rx="6" ry="1.56" transform="rotate(-40 23.5 21.4)"/>
          <circle cx="17" cy="28" r="1.05"/>
          <path d="M44 12Q61 13 68 26Q58 14 44 12Z" opacity=".6"/>
        </g>

        <!-- 四芒同心，八个独立的明暗切面；沿竖向脊线收光 -->
        <g class="star" stroke-linejoin="round">
          <use href="#spokes" y="1.3" fill="#642f11" stroke="#310f0c" stroke-width="1.8"/>
          <use href="#spokes" fill="url(#sun)" stroke="url(#alloy)" stroke-width="1.8"/>
          <path d="M42 13Q44 29.8 49.6 34.4L42 42Z" fill="url(#glaze)"/>
          <path d="M49.6 34.4Q54.3 39.1 68 42H42Z" fill="#fff3a6"/>
          <path d="M68 42Q54.3 44.9 49.6 49.6L42 42Z" fill="url(#glaze)"/>
          <path d="M49.6 49.6Q44 54.2 42 71V42Z" fill="url(#sun)"/>
          <path d="M42 71Q40 54.2 34.4 49.6L42 42Z" fill="url(#ochre)"/>
          <path d="M34.4 49.6Q29.7 44.9 16 42H42Z" fill="#f8b934"/>
          <path d="M16 42Q29.7 39.1 34.4 34.4L42 42Z" fill="#fffad4"/>
          <path d="M34.4 34.4Q40 29.8 42 13V42Z" fill="url(#sun)"/>
          <use href="#spokes" stroke="#fff7b4" stroke-width=".66"/>
          <path d="M42 14L42.9 41.35L67 42L42.65 42.7L42 70L41.4 42.7L17 42L41.3 41.3Z" fill="#ffffed"/>
        </g>
      </g>
      <use href="#spark" transform="translate(67 14) scale(1.21)" fill="#fff9d5" stroke="#d99837" stroke-width=".35"/>
      <circle cx="17" cy="72.8" r="1.54" fill="url(#alloy)" stroke="#633e17" stroke-width=".44"/>
    </svg>`;
  button.append(holder);
  function reflect(event){
    if(event.buttons)return;
    const box=button.getBoundingClientRect();
    const x=(event.clientX-box.left)/box.width-.5;
    const y=(event.clientY-box.top)/box.height-.5;
    holder.style.setProperty('--light-x',x*9+'px');
    holder.style.setProperty('--light-y',y*7+'px');
  }
  function settle(){
    holder.style.removeProperty('--light-x');
    holder.style.removeProperty('--light-y');
  }
  button.addEventListener('pointerenter',reflect);
  button.addEventListener('pointermove',reflect);
  button.addEventListener('pointerleave',settle);
  button.addEventListener('pointercancel',settle);
}
