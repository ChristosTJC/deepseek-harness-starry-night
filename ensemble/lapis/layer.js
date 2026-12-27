// 釉下星河。下层仍是原画，这里只画月牙的切面、嵌线和釉上反光。
(() => {
  const moon = document.querySelector('#sn-moon')
  if (!moon || moon.querySelector('#lapis-enamel')) return

  // 从 crescent.png 的透明边测得，已换算到月牙弯折后的 360 × 660 坐标。
  // 每一行对应同一横截面的高度、外缘、内缘。向尖端收束时各层按比例减薄。
  const sections = [
    [51.8, 201.8, 201.8], [55, 185.2, 198.4], [60, 167, 193.1],
    [66, 152.4, 185.5], [75, 139, 177.3], [87, 126.2, 169],
    [108, 111.6, 157.4], [135, 98.4, 145.9], [162, 89.1, 136.3],
    [198, 79.5, 126.1], [234, 71.9, 119.1], [270, 66, 114.8],
    [297, 62.9, 113.2], [332, 61.2, 112.6], [360, 62.1, 113.5],
    [396, 66.1, 116.4], [432, 73, 122.3], [468, 82.1, 131.1],
    [495, 90.7, 139.8], [522, 100.9, 150], [549, 113.8, 162.4],
    [567, 124.6, 171.6], [580, 135.4, 179.5], [589, 145.2, 185.6],
    [595, 154, 190.2], [601, 167.8, 195.3], [606, 185.6, 199.9],
    [609.4, 203.2, 203.2],
  ]
  function contour(t, reverse, dx = 0, dy = 0) {
    const points = sections.map(([y, left, right]) => {
      const end = Math.min(1, (y - 51.8) / 26, (609.4 - y) / 26)
      const thickness = end * (2 - end)
      return [left + t * (right - left) + dx * thickness, y + dy * thickness]
    })
    if (reverse) points.reverse()
    const slopes = points.map((p, i) => {
      const [x1, y1] = points[i - 1] || p
      const [x2, y2] = points[i + 1] || p
      return (x2 - x1) / (y2 - y1)
    })
    let path = ''
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1]
      const [u, v] = points[i]
      const step = (v - y) / 3
      const segment = [x + step * slopes[i - 1], y + step, u - step * slopes[i], v - step, u, v]
      path += 'C' + segment.map(n => n.toFixed(2)).join(' ')
    }
    return path
  }
  const facet = (a, b) => 'M201.8 51.8' + contour(a, false) + contour(b, true) + 'Z'
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.id = 'lapis-enamel'
  svg.setAttribute('viewBox', '0 0 360 660')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `
    <defs>
      <linearGradient id="lapis-silver" gradientUnits="userSpaceOnUse" x1="5" y1="1" x2="13" y2="24">
        <stop stop-color="#b7d3fc"/><stop offset=".24" stop-color="#fffef5"/>
        <stop offset=".54" stop-color="#e8f5ff"/><stop offset=".74" stop-color="#c4e2ff"/>
        <stop offset="1" stop-color="#ffefbe"/>
      </linearGradient>
      <linearGradient id="lapis-gold" gradientUnits="userSpaceOnUse" x1="-1.5" y1="-3" x2="1.7" y2="3">
        <stop stop-color="#bd7a39"/><stop offset=".29" stop-color="#ffedac"/>
        <stop offset=".55" stop-color="#fffbd7"/><stop offset=".68" stop-color="#d7933b"/>
        <stop offset="1" stop-color="#fcd577"/>
      </linearGradient>
      <linearGradient id="lapis-thread" gradientUnits="userSpaceOnUse" x1="0" y1="-13" x2="0" y2="13">
        <stop stop-color="#f6be56" stop-opacity="0"/><stop offset=".29" stop-color="#ffd28a"/>
        <stop offset=".47" stop-color="#fffbd7"/><stop offset=".59" stop-color="#d7933b"/>
        <stop offset=".72" stop-color="#ffe698"/><stop offset="1" stop-color="#f6be56" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="lapis-shore" x2="0" y2="1">
        <stop stop-color="#fff4c1"/><stop offset=".1" stop-color="var(--lapis-surf)" stop-opacity=".14"/>
        <stop offset=".21" stop-color="#b4ebff"/><stop offset=".28" stop-color="var(--lapis-surf)"/>
        <stop offset=".48" stop-color="var(--lapis-frost)" stop-opacity=".16"/>
        <stop offset=".72" stop-color="var(--lapis-surf)"/><stop offset=".89" stop-color="#c6edff"/>
        <stop offset="1" stop-color="#ffdc8b"/>
      </linearGradient>
      <linearGradient id="lapis-foil" x2="0" y2="1">
        <stop stop-color="#fff5bb"/><stop offset=".08" stop-color="#dd9542"/>
        <stop offset=".2" stop-color="#936347" stop-opacity=".38"/>
        <stop offset=".32" stop-color="#ffcd71"/><stop offset=".4" stop-color="#ffec9e"/>
        <stop offset=".49" stop-color="#7b421c"/><stop offset=".62" stop-color="#e1a04f"/>
        <stop offset=".67" stop-color="#fff4c3"/><stop offset=".73" stop-color="#dd9e46"/>
        <stop offset=".82" stop-color="#ac692e" stop-opacity=".31"/>
        <stop offset=".93" stop-color="#e6a843"/><stop offset="1" stop-color="#fffacd"/>
      </linearGradient>
      <linearGradient id="lapis-cut" x2="0" y2="1">
        <stop stop-color="#fffbbf"/><stop offset=".09" stop-color="#86d3ff"/>
        <stop offset=".19" stop-color="var(--lapis-surf)" stop-opacity=".4"/>
        <stop offset=".36" stop-color="var(--lapis-frost)"/>
        <stop offset=".48" stop-color="var(--lapis-surf)" stop-opacity=".18"/>
        <stop offset=".72" stop-color="#193372"/><stop offset=".82" stop-color="#89affc"/>
        <stop offset=".93" stop-color="#fff2c3"/><stop offset="1" stop-color="#e19d52"/>
      </linearGradient>
      <linearGradient id="lapis-bronze" x2="0" y2="1">
        <stop stop-color="#392715"/><stop offset=".024" stop-color="#373344"/>
        <stop offset=".075" stop-color="#112044"/><stop offset=".16" stop-color="#03122e"/>
        <stop offset=".29" stop-color="#182750"/><stop offset=".43" stop-color="#315085"/>
        <stop offset=".55" stop-color="#0a1737"/><stop offset=".73" stop-color="#040c21"/>
        <stop offset=".9" stop-color="#132f5f"/><stop offset=".965" stop-color="#304b70"/>
        <stop offset="1" stop-color="#513c31"/>
      </linearGradient>
      <linearGradient id="lapis-light" x2="0" y2="1">
        <stop stop-color="var(--lapis-surf)" stop-opacity="0"/>
        <stop offset=".29" stop-color="var(--lapis-frost)" stop-opacity=".26"/>
        <stop offset=".48" stop-color="#f3fdff" stop-opacity=".96"/>
        <stop offset=".55" stop-color="#f7fdff" stop-opacity=".37"/>
        <stop offset="1" stop-color="var(--lapis-surf)" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="lapis-cutlines">
        <path d="${facet(.015,.044)}${facet(.102,.12)}${facet(.926,.95)}"/>
      </clipPath>
      <clipPath id="lapis-slopes">
        <path d="${facet(.04,.23)}${facet(.79,.97)}"/>
      </clipPath>
      <clipPath id="lapis-reverse">
        <path d="M0 0H250V660H0Z${facet(0,1)}" clip-rule="evenodd"/>
      </clipPath>
    </defs>
    <g id="lapis-stone">
      <path id="lapis-wall" fill="url(#lapis-bronze)" stroke="url(#lapis-cut)" stroke-width=".34"
        clip-path="url(#lapis-reverse)" opacity=".78"/>
      <path d="${facet(.002,.063)}" fill="#020b33" opacity=".48"/>
      <path d="${facet(.005,.024)}" fill="url(#lapis-shore)" opacity=".9"/>
      <path d="${facet(.047,.135)}" fill="url(#lapis-cut)" opacity=".42"/>
      <path d="${facet(.129,.147)}" fill="var(--lapis-depth)" opacity=".36"/>
      <path d="${facet(.134,.22)}" fill="url(#lapis-shore)" opacity=".19"/>
      <path d="${facet(.80,.911)}" fill="var(--lapis-depth)" opacity=".35"/>
      <path d="${facet(.91,.984)}" fill="url(#lapis-shore)" opacity=".32"/>
      <path d="${facet(.899,.926)}" fill="#090822" opacity=".71"/>
      <path d="${facet(.903,.921)}" fill="url(#lapis-foil)" opacity=".92"/>
      <path d="${facet(.972,.99)}" fill="url(#lapis-cut)" opacity=".59"/>

      <!-- 两尖沿原画金线的走向切出反光面，笔锋在靠近旋涡处消失。 -->
      <path fill="url(#lapis-foil)" opacity=".68" d="M201.8 51.8C153 72 164.5 92 132 111Q116 119 105 135
        Q110 122 131 109C165 91 149 71 201.8 51.8ZM142 534
        C166 546 136 574 203 609C136 580 161 547 142 534Z"/>
      <path fill="#fff8c2" d="M199 53Q169 64 158.5 81Q166 65 199 53ZM152 94Q147 105 120 118
        Q140 107 152 94ZM154.5 563Q157 586 195 605Q159 584 154.5 563Z"/>
      <path fill="var(--lapis-frost)" opacity=".46" d="M177 58Q134 72 110 115Q131 72 177 58Z
        M81 217Q65 274 66 294Q63 277 81 217ZM112 360Q109 403 128 447Q109 395 112 360Z
        M134 578Q154 599 185 605Q152 596 134 578Z"/>
      <g clip-path="url(#lapis-slopes)">
        <g class="lapis-beam">
          <path fill="url(#lapis-light)" opacity=".32" d="M40 -44L218 -106V7L40 69Z"/>
          <path fill="url(#lapis-light)" opacity=".23" d="M40 13L218 -49V-28L40 34Z"/>
        </g>
      </g>
      <g clip-path="url(#lapis-cutlines)">
        <g class="lapis-beam">
          <path fill="url(#lapis-light)" d="M40 -58L218 -117V33L40 92Z"/>
          <path fill="url(#lapis-light)" d="M40 20L218 -39V-27L40 32Z"/>
        </g>
      </g>
    </g>
  `
  moon.querySelector('#sn-meridian').before(svg)

  // 由宿主的近景位移反求倾角，沿用 pigment.glsl 的 enamel 投影厚度。
  const sky = moon.closest('#sn-sky')
  const wall = svg.querySelector('#lapis-wall')
  const edges = [contour(0, false), contour(1, false)]
  let previous = ''
  function projectEdge() {
    const k = moon.clientWidth / 360
    if (!k) return
    const transform = sky.style.getPropertyValue('--star-pose')
    const key = transform + ':' + k + ':' + moon.clientHeight
    if (key === previous) return
    previous = key
    const pose = new DOMMatrix(transform || undefined)
    const x = .78 * (4.2 - 2.7 * pose.m41 / (11.4 * k))
    const y = .78 * (5.6 - 3.1 * pose.m42 / (9.6 * k)) * k * 660 / moon.clientHeight
    wall.setAttribute('d', edges.map((edge, t) => 'M201.8 51.8' + edge + contour(t, true, x, y) + 'Z').join(''))
  }
  new ResizeObserver(projectEdge).observe(moon)
  new MutationObserver(projectEdge).observe(sky, { attributes: true, attributeFilter: ['style'] })

  // 侧光落在切面而非按钮上。原生月牙带动整块釉面，不重复计算视差或淡出。
  const quiet = matchMedia('(prefers-reduced-motion: reduce)')
  let frame
  function aim(y) {
    if (quiet.matches) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      const box = moon.getBoundingClientRect()
      if (!box.height) return
      const at = Math.min(622, Math.max(40, (y - box.top) / box.height * 660))
      svg.style.setProperty('--lapis-height', at.toFixed(1) + 'px')
    })
  }
  window.addEventListener('pointermove', event => aim(event.clientY), { passive: true })
  moon.addEventListener('focusin', event => {
    const box = event.target.getBoundingClientRect()
    aim(box.top + box.height / 2)
  })
})()
