// 星过留金。以原金环右上角那颗星为笔锋，沿七个真实按钮的中心线运笔。
(() => {
  const html = document.documentElement
  const moon = document.getElementById('sn-moon')
  const orbit = document.getElementById('sn-orbit')
  const wheel = document.getElementById('sn-wheel')
  if (!moon || !orbit || !wheel || document.getElementById('sn-filament')) return

  const buttons = [...moon.querySelectorAll('button')]
  const last = buttons.length - 1
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const layer = document.createElement('canvas')
  layer.id = 'sn-filament'
  layer.ariaHidden = 'true'
  layer.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'
  const ctx = layer.getContext('2d')
  orbit.after(layer)
  const clamp = t => Math.min(1, Math.max(0, t))
  const mix = (a, b, t) => a + (b - a) * t
  const selected = () => buttons.findIndex(button => button.hasAttribute('data-lit'))
  const enabled = () => html.matches('[data-sn-loaded][data-star-night]:not([data-star-folded],[data-star-replay],[data-sn-gathering])') && !reduced.matches

  let anchors, u, left, right, unitX, unitY
  let between = false, shineY = 0, aimY = 0, light = 0, brightness = 0, side = .5, aimSide = .5
  let goal = selected(), pos = goal, tip = goal, tail = goal, speed = 0
  let near = false, pressed = false, hover = 0, depth = 0
  let lastFrame = 0, frame = 0, landed = -1000, bridge = -1000
  let moving = false

  // 从原画自己的透明通道取釉面两道边。仅初次读取月牙素材，与正文和工作区无关。
  const enamel = document.getElementById('sn-crescent')
  const edges = []
  function trace() {
    const paper = document.createElement('canvas')
    const width = paper.width = 253, height = paper.height = 578
    const paint = paper.getContext('2d')
    paint.drawImage(enamel, 0, 0, width, height)
    const pixels = paint.getImageData(0, 0, width, height).data
    for (let y = 0; y < height; y++) {
      let start = width, stop = 0
      for (let x = 0; x < width; x++) {
        if (pixels[(width * y + x) * 4 + 3] < 140) continue
        start = Math.min(start, x)
        stop = x
      }
      if (start >= stop) continue
      const at = y + 42
      const project = x => enamel.hidden ? 46 + x - window.mountStarFrame.lunarBend(at) : 57 + x * 151 / width
      edges[at] = [project(start), project(stop)]
    }
  }
  if (enamel.complete && enamel.naturalWidth) trace()
  else enamel.addEventListener('load', trace, { once: true })

  // 静止时没有动画帧。月牙的透视由父节点负责，局部坐标随原画一起移动。
  function wake() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function measure() {
    if (!enabled()) {
      moon.removeAttribute('data-filament')
      layer.hidden = true
      return
    }
    const bounds = moon.getBoundingClientRect()
    if (!bounds.width) return
    anchors = buttons.map(button => {
      const box = button.getBoundingClientRect()
      return { x: box.left + box.width / 2 - bounds.left, y: box.top + box.height / 2 - bounds.top }
    })
    u = parseFloat(getComputedStyle(orbit).width) / 102
    unitX = bounds.width / 360
    unitY = bounds.height / 660
    left = bounds.left + 22 * unitX
    right = bounds.left + 242 * unitX
    const width = bounds.width * .72
    const ratio = Math.min(devicePixelRatio, 2.5)
    layer.style.width = width + 'px'
    layer.style.height = bounds.height + 'px'
    layer.width = Math.ceil(width * ratio)
    layer.height = Math.ceil(bounds.height * ratio)
    ctx.setTransform(layer.width / width, 0, 0, layer.height / bounds.height, 0, 0)
    if (layer.hidden) {
      near = pressed = moving = between = false
      brightness = light = 0
      pos = tip = tail = goal = selected()
      speed = depth = hover = 0
    }
    layer.hidden = false
    wake()
  }
  // 过各镶口的三次插值，换向不折线，也不以屏幕高度猜测图标的位置。
  function along(index) {
    const i = Math.min(last - 1, Math.floor(index))
    const t = index - i
    const a = anchors[Math.max(0, i - 1)], b = anchors[i]
    const c = anchors[i + 1], d = anchors[Math.min(last, i + 2)]
    const x = mix(b.x, c.x, t*t*(3 - 2*t)) + t*(1-t)*((1-t)*(c.x - a.x) - t*(d.x - b.x)) / 2
    return { x, y: mix(b.y, c.y, t) }
  }
  function aim(index, hot) {
    if (index < 0 || (index === goal && hot === near)) return
    if (goal !== index) moving = true
    else if (hot) landed = performance.now()
    goal = index
    near = hot
    wake()
  }
  function release() {
    between = pressed = false
    brightness = 0
    aim(selected(), false)
    if (depth > 0 || light > 0) wake()
  }
  // 在按钮间的釉面上保持吸附；跨过两枚图标的中点才交给下一枚。
  // 仅读取指针和选择状态，不改写命中、焦点或任何原生事件。
  window.addEventListener('pointermove', event => {
    if (!anchors || layer.hidden || event.pointerType === 'touch') return
    between = false
    const x = event.clientX
    if (x >= left && x <= right && !event.target.closest?.('#sn-wheel,[role="dialog"],[role="menu"],[data-slot="sidebar"]')) {
      const box = moon.getBoundingClientRect()
      const y = event.clientY - box.top
      const row = Math.round(y / unitY)
      const rim = edges[row]
      const at = (x - box.left) / unitX
      if (rim && at > rim[0] - 18 && at < rim[1] + 18) {
        if (light < .02) shineY = row
        aimY = row
        aimSide = clamp((at - rim[0]) / (rim[1] - rim[0]))
        brightness = clamp(1 - Math.max(0, rim[0] - at, at - rim[1]) / 18)
        wake()
      } else if (brightness) {
        brightness = 0
        wake()
      }
      const button = event.target.closest?.('#sn-moon button:enabled')
      if (button) return aim(buttons.indexOf(button), true)
      for (let i = 0; i < last; i++) {
        const a = anchors[i], b = anchors[i + 1]
        if (y < a.y || y > b.y) continue
        const t = (y - a.y) / (b.y - a.y)
        const index = i + Number(t > (goal === i ? .55 : .45))
        if (!buttons[index].disabled && Math.abs(x - box.left - mix(a.x, b.x, t)) < 23 * u) {
          between = true
          return aim(index, true)
        }
      }
      if (near) aim(selected(), false)
      return
    }
    if (near || brightness) release()
  }, { passive: true })
  moon.addEventListener('pointerdown', event => {
    if (event.button || layer.hidden || !event.target.closest('button:enabled')) return
    pressed = true
    wake()
  }, { passive: true })
  function lift() {
    if (!pressed) return
    pressed = false
    landed = performance.now()
    wake()
  }
  window.addEventListener('pointerup', lift, { passive: true })
  window.addEventListener('pointercancel', release)
  window.addEventListener('blur', release)
  document.documentElement.addEventListener('pointerleave', release)
  new MutationObserver(() => {
    const focus = moon.querySelector('button:focus-visible')
    const hot = moon.querySelector('button:hover:enabled')
    if (focus) between = false
    if (!between) aim(selected(), !!(hot || focus))
  }).observe(moon, { subtree: true, attributes: true, attributeFilter: ['data-lit'] })

  // 指尖的亮斑贴着左右两道漆边滑行。靠近哪一边，反光便偏向哪一边。
  function rake(index, strength) {
    if (strength < .01) return
    const top = Math.round(shineY - 48), bottom = top + 96
    const silk = ctx.createLinearGradient(0, top * unitY, 0, bottom * unitY)
    silk.addColorStop(0, '#69abff00')
    silk.addColorStop(.23, '#7cbdffd0')
    silk.addColorStop(.5, '#fff5c7')
    silk.addColorStop(.72, '#8ecfffba')
    silk.addColorStop(1, '#699bff00')
    ctx.beginPath()
    for (let j = top; j <= bottom; j++) {
      if (!edges[j - 1] || !edges[j] || !edges[j + 1]) continue
      const x = (edges[j][index] + edges[j - 1][index] + edges[j + 1][index]) / 3
      ctx.lineTo((x + (index ? -1 : 1)) * unitX, j * unitY)
    }
    ctx.strokeStyle = silk
    ctx.lineWidth = 7 * u
    ctx.globalAlpha = strength * .24
    ctx.stroke()
    ctx.lineWidth = 1.7 * u
    ctx.globalAlpha = strength
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  function shine(x, y, size, energy) {
    if (energy < .01) return
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    ctx.globalAlpha = energy
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 22)
    glow.addColorStop(0, '#fff6ce')
    glow.addColorStop(.15, '#ffc24aa4')
    glow.addColorStop(.45, '#ffa03a34')
    glow.addColorStop(1, '#ff993000')
    ctx.fillStyle = glow
    ctx.fillRect(-22, -22, 44, 44)
    ctx.fillStyle = '#fff7d2'
    ctx.beginPath()
    ctx.moveTo(0, -11)
    ctx.quadraticCurveTo(.65, -.86, 8.5, 0)
    ctx.quadraticCurveTo(.65, .86, 0, 11)
    ctx.quadraticCurveTo(-.65, .86, -8.5, 0)
    ctx.quadraticCurveTo(-.65, -.86, 0, -11)
    ctx.fill()
    ctx.restore()
  }

  // 并拢的笔毛拖出两道金丝和一缕冷色反光；收笔处断开，露出下面的蓝釉。
  function stroke(path, strength) {
    if (strength < .01) return
    const first = path(0), end = path(1)
    const paint = ctx.createLinearGradient(first.x, first.y, end.x, end.y)
    paint.addColorStop(0, '#ffd89400')
    paint.addColorStop(.45, '#ffb652a3')
    paint.addColorStop(1, '#fff6ca')
    ctx.save()
    ctx.globalAlpha = strength
    ctx.lineCap = 'round'
    const steps = 34
    const points = Array.from({ length: steps + 1 }, (_, i) => path(i / steps))
    function thread(offset, width, color, start, stop) {
      ctx.strokeStyle = color
      ctx.lineWidth = width * u
      ctx.beginPath()
      for (let i = start; i <= stop; i++) {
        const t = i / steps
        const drift = Math.sin(Math.PI * t) * (offset + .4 * Math.sin(t * 11 + offset))
        ctx.lineTo(points[i].x + u * drift, points[i].y)
      }
      ctx.stroke()
    }
    thread(0, 6, '#ffab3222', 12, steps)
    thread(0, 2.15, paint, 0, steps)
    thread(3, .68, paint, 10, 24)
    thread(-3.7, .82, '#96ceff9e', 16, 31)
    thread(2.8, 1.1, paint, 26, 31)
    ctx.restore()
  }

  // 打开历史时，金线从月牙内缘一笔接到当前项目。到达后退净，不占列表宽度。
  function openHistory(t) {
    const current = wheel.querySelector('[data-sn-project][data-sn-current][aria-hidden="false"]')
    if (!current || t < 0 || t >= 1 || innerWidth < 880) return
    const box = current.getBoundingClientRect()
    const base = moon.getBoundingClientRect()
    const top = anchors[0]
    const x = box.left - base.left + 4 * u
    const y = box.top + box.height / 2 - base.top
    const travel = clamp(t * 1.42)
    const fade = Math.sin(Math.PI * t)
    const start = Math.max(0, (t - .35) / .65)
    const path = progress => {
      const s = mix(start, travel, progress)
      return {
        x: mix(top.x + 25 * u, x, s) - 19 * u * Math.sin(s * Math.PI),
        y: mix(top.y + 4 * u, y, 1 - (1 - s)**1.65),
      }
    }
    const point = path(1)
    stroke(path, fade)
    shine(point.x, point.y, u * .88, fade)
  }
  function draw(now) {
    frame = 0
    if (!anchors || layer.hidden) return
    const dt = lastFrame ? Math.min(.06, Math.max(0, now - lastFrame) / 1000) : .016
    lastFrame = now
    const approach = (a, b, rate) => mix(a, b, 1 - Math.exp(-dt * rate))
    hover = approach(hover, Number(near), 16)
    depth = approach(depth, Number(pressed), 29)
    light = approach(light, brightness, 14)
    side = approach(side, aimSide, 19)
    shineY = approach(shineY, aimY, 22)
    // 临界阻尼的解析步进。掠过多个图标或突然反向时保留切向速度。
    const omega = 32 / (1 + .14 * Math.abs(pos - goal))
    const delta = pos - goal
    const momentum = speed + omega * delta
    const decay = Math.exp(-dt * omega)
    pos = Math.min(last, Math.max(0, goal + (delta + momentum * dt) * decay))
    speed = (speed - omega * momentum * dt) * decay
    tip = approach(tip, goal, 23)
    tail = approach(tail, pos, 11)
    if (moving && Math.abs(pos - goal) < .04) {
      landed = now
      moving = false
    }
    if (Math.abs(pos - goal) < .002 && Math.abs(speed) < .08) {
      pos = goal
      speed = 0
    }
    const center = along(pos)
    const t = clamp((now - landed) / 470)
    const glint = Math.sin(Math.PI * t)**2
    const scale = 1 - .091 * depth + .035 * glint
    orbit.style.setProperty('--fl-x', center.x + 'px')
    orbit.style.setProperty('--fl-y', center.y + 'px')
    orbit.style.setProperty('--fl-scale', scale)
    if (!moon.hasAttribute('data-filament')) moon.setAttribute('data-filament', '')

    ctx.clearRect(0, 0, layer.width, layer.height)
    const point = index => {
      const dot = along(index)
      return { x: dot.x + 16 * u * scale, y: dot.y - 18 * u * scale }
    }
    const head = point(tip)
    const flight = clamp(Math.abs(tip - tail) * 3)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    if (flight > .01 || light > .01) {
      ctx.beginPath()
      ctx.rect(0, 0, layer.width, layer.height)
      ctx.moveTo(center.x + 20.5 * u * scale, center.y)
      ctx.arc(center.x, center.y, 20.5 * u * scale, 0, 2 * Math.PI)
      ctx.clip('evenodd')
      rake(0, light * (.92 - .74 * side))
      rake(1, light * (.18 + .74 * side))
      stroke(s => point(mix(tail, tip, s)), flight)
    }
    shine(head.x, head.y, u * (.7 + .22 * hover + .36 * glint), Math.min(.91, .27 + .31 * hover + .37 * glint + flight))
    if (glint > .01) {
      const angle = t * Math.PI * 1.35 - .92
      ctx.strokeStyle = '#fff6c9'
      ctx.lineWidth = 1.6 * u
      ctx.globalAlpha = glint
      ctx.beginPath()
      ctx.arc(center.x, center.y, 21 * u * scale, angle - .78, angle)
      ctx.stroke()
    }
    ctx.restore()
    const handoff = (now - bridge) / 600
    if (handoff < 1) openHistory(handoff)
    if (handoff < 1 || t < 1 || moving || speed || flight > .01 ||
        Math.abs(brightness - light) > .01 || Math.abs(shineY - aimY) > .5 || Math.abs(side - aimSide) > .01 ||
        Math.abs(hover - Number(near)) > .01 || Math.abs(depth - Number(pressed)) > .01) {
      wake()
    } else lastFrame = 0
  }

  new MutationObserver(() => {
    bridge = html.hasAttribute('data-sn-wheel') ? performance.now() : -1000
    wake()
  }).observe(html, { attributes: true, attributeFilter: ['data-sn-wheel'] })
  new MutationObserver(measure).observe(html, {
    attributes: true, attributeFilter: ['data-sn-loaded', 'data-star-folded', 'data-star-replay', 'data-sn-gathering'],
  })
  new ResizeObserver(measure).observe(moon)
  reduced.addEventListener('change', measure)
  measure()
})()
