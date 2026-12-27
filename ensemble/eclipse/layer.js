// 穿柏入墨。只有落笔的一刻有这层画布，星光的终点是输入框左边的留白。
;(() => {
  const root = document.documentElement
  const sky = document.querySelector('#sn-sky')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const busy = '[data-star-folded],[data-sn-gathering],[data-star-replay],[data-sn-gallery],[data-sn-drawer],[data-sn-wheel],[data-sn-writing]'
  const clamp = x => Math.min(1, Math.max(0, x))
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
  const tau = 2 * Math.PI
  let playing, lastFocus, tabTime = -Infinity

  // 第一段从星核挑起，在柏树后经过。第二段沿同一条切线冲出画边，再落向纸面。
  function cubic(a, b, c, d, t) {
    const u = 1 - t
    return [
      u**3 * a[0] + 3*u*u*t * b[0] + 3*u*t*t * c[0] + t**3 * d[0],
      u**3 * a[1] + 3*u*u*t * b[1] + 3*u*t*t * c[1] + t**3 * d[1],
    ]
  }

  function glow(ctx, x, y, radius, opacity) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
    light.addColorStop(0, '#fffcdc')
    light.addColorStop(.12, '#ffea93ca')
    light.addColorStop(.36, '#ffb34465')
    light.addColorStop(1, '#fe942100')
    ctx.globalAlpha = opacity
    ctx.fillStyle = light
    ctx.fillRect(x - radius, y - radius, radius*2, radius*2)
  }

  // 转过侧面时，四片金箔只剩一束窄光。最后一转与原生插入光标平行。
  function fleck(ctx, x, y, size, turn, dip, space) {
    ctx.save()
    ctx.translate(x, y)
    ctx.save()
    const radius = size * 2.75
    ctx.scale(Math.min(1, space/radius), 1 - .48*dip)
    glow(ctx, 0, 0, radius, .78)
    ctx.restore()
    ctx.rotate((1 - dip) * (.26 + Math.sin(turn)*.37))
    ctx.scale(.15 + .85 * Math.abs(Math.cos(turn)) * (1 - dip), 1)
    const foil = ['#fffade','#ffdc7c','#f2aa38','#fff2a3']
    ctx.globalAlpha = 1
    for (const color of foil) {
      ctx.beginPath()
      ctx.moveTo(0, -size)
      ctx.quadraticCurveTo(size*.11, -size*.14, size, 0)
      ctx.lineTo(0, 0)
      ctx.fillStyle = color
      ctx.fill()
      ctx.rotate(Math.PI/2)
    }
    ctx.fillStyle = '#fffef2'
    ctx.beginPath()
    ctx.ellipse(0, 0, .17*size, .26*size, 0, 0, tau)
    ctx.fill()
    ctx.restore()
  }

  // 按飞行时间而非上一帧的位置取样，低帧率下也能保留完整的尖锋和飞白。
  function wake(ctx, at, time, width, after) {
    const span = 294 - after
    const samples = []
    for (let lag = 0; lag <= span; lag += 6) {
      const [x, y] = at(time - after - lag)
      const [u, v] = at(time - after - lag - 1)
      const distance = Math.hypot(x-u, y-v)
      if (!distance) break
      const t = lag / span
      const pressure = width * (.04 + Math.sin(t*Math.PI)**.72) * (1-t)
      samples.push({ x, y, t, dx:(v-y)/distance * pressure, dy:(x-u)/distance * pressure })
    }
    if (samples.length < 2) return
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const tail = samples.at(-1)
    for (const [band, thickness, ink] of [
      [0, 7, '#182b5660'], [-1.43, 1.2, '#cdeaffbc'], [.98, 1.1, '#ffefab'],
      [-.73, 1.55, '#f8b53e'], [.25, 2.7, '#ffcd62'], [0, 1.58, '#fffdea'],
    ]) {
      const wash = ctx.createLinearGradient(samples[0].x, samples[0].y, tail.x, tail.y)
      wash.addColorStop(0, ink)
      wash.addColorStop(.33, ink)
      wash.addColorStop(1, '#ffc85200')
      ctx.beginPath()
      for (const {x, y, t, dx, dy} of samples) {
        const strand = band * (.90 + .37*Math.sin(11*t + band) + .14*Math.sin(19*t - band))
        ctx.lineTo(x + dx*strand, y + dy*strand)
      }
      ctx.strokeStyle = wash
      ctx.lineWidth = thickness * width/8
      ctx.stroke()
    }
    for (let i = 0; i < 14; i++) {
      const point = samples[Math.floor((time/8 + i*17.3) % 49)]
      if (!point) continue
      const {x,y,t,dx,dy} = point
      const side = 2.45*Math.sin(i*31.84)
      ctx.globalAlpha = .91 * Math.sin(Math.PI*t)
      ctx.fillStyle = i%4 ? '#ffed9c' : '#d9f5ff'
      ctx.beginPath()
      ctx.ellipse(x + dx*side, y + dy*side, 1 + i%4, .72, Math.atan2(-dx,dy), 0, tau)
      ctx.fill()
    }
  }

  function reflection(ctx, x, y, radius, time, k) {
    const u = clamp((time + 78) / 320)
    if (!u || u === 1) return
    const length = 76/k
    ctx.save()
    ctx.translate(x,y)
    ctx.globalAlpha = .92 * Math.sin(Math.PI*u)
    ctx.lineWidth = 1.5/k
    const gleam = ctx.createLinearGradient(0, length, length, 0)
    gleam.addColorStop(0, '#ffcb6200')
    gleam.addColorStop(.26+.49*u, '#fff9cd')
    gleam.addColorStop(1, '#ffcb6200')
    ctx.beginPath()
    ctx.moveTo(0,length)
    ctx.arcTo(0,0,length,0,radius)
    ctx.lineTo(length,0)
    ctx.strokeStyle = gleam
    ctx.stroke()
    ctx.restore()
  }

  function launch(editor) {
    if (reduced.matches || root.matches(busy) || !root.hasAttribute('data-sn-loaded')) return
    if (document.activeElement !== editor || editor === lastFocus || playing) return
    const card = editor.closest('[data-composer-card]')
    const placeholder = card?.querySelector('[data-composer-placeholder]')
    const painter = sky.querySelector('[data-painter="WebGL2"]')
    if (!placeholder || !painter) return
    const box = card.getBoundingClientRect()
    const line = placeholder.getBoundingClientRect()
    const frame = painter.getBoundingClientRect()
    const k = frame.width / 1360
    const hero = !!editor.closest('[data-content-phase="hero"]')
    const landing = [(line.left - frame.x - 2)/k, (line.top + line.height/2 - frame.y)/k]
    if (k < .72 || !line.height || landing[1] < 368 || landing[0] < 335) return
    const rim = (box.left - frame.left)/k
    const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius)/k

    // 取原画两颗星和树冠的锚点。横向留白在卷边舒展到 78 单位时饱和。
    const rise = parseFloat(root.style.getPropertyValue('--rise')) / k * (hero ? .91 : 1)
    const inset = clamp(rise/78)
    const sun = [333 + 12*inset, 197 - .545*rise]
    const star = [234 - 3*inset, 283 - .146*rise]
    const behind = hero ? 355 : 0
    const touch = behind + 552
    const end = touch + 255
    const at = time => {
      if (time < behind && hero) {
        const t = clamp(time/behind)
        return cubic(sun, [sun[0]+47,sun[1]-13], [star[0]+86,star[1]-64], star, t*t*(1.85-.85*t))
      }
      const t = clamp((time-behind)/552)
      const speed = hero ? .74 : 0
      const u = smooth(t) + speed*t*(1-t)**2
      return cubic(star, [star[0]-190,star[1]+141], [landing[0]-170,landing[1]+79], landing, u)
    }
    const canvas = document.createElement('canvas')
    canvas.className = 'sn-eclipse'
    canvas.setAttribute('aria-hidden', 'true')
    const left = 42, top = hero ? 70 : 206
    const width = Math.max(470, landing[0]+120)-left, height = landing[1]+98-top
    const scale = k * devicePixelRatio
    canvas.width = Math.ceil(width*scale)
    canvas.height = Math.ceil(height*scale)
    canvas.style.cssText = 'left:'+(frame.x+left*k)+'px;top:'+(frame.y+top*k)+'px;width:'+width*k+'px;height:'+height*k+'px'
    const ctx = canvas.getContext('2d')
    ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale)
    sky.append(canvas)
    playing = canvas
    lastFocus = editor
    const start = performance.now()
    let release = end
    function fly(now) {
      const t = now - start
      if (root.matches(busy) || document.activeElement !== editor || !placeholder.isConnected) {
        release = Math.min(release, t + 135)
      }
      if (t >= release || reduced.matches || !painter.isConnected || !canvas.isConnected) {
        canvas.remove()
        playing = null
        return
      }
      ctx.clearRect(left,top,width,height)
      ctx.save()
      // 光只到首字前的留白为止；会话中不经过正文，也不经过输入行下面的按钮。
      ctx.beginPath()
      ctx.rect(left, top, hero ? width : rim - left - 3, landing[1] - top - 14/k)
      ctx.rect(left, landing[1] - 14/k, landing[0] - left + 1/k, 28/k)
      ctx.rect(left, landing[1] + 14/k, rim - left, height)
      ctx.clip()
      if (hero && t < behind + 282) {
        const pose = new DOMMatrixReadOnly(getComputedStyle(document.getElementById('sn-sail')).transform)
        const x = pose.m41 / k + 6*inset
        const y = pose.m42 / (3*k)
        ctx.beginPath()
        ctx.rect(left, top, width, height)
        ctx.moveTo(298+x,182+y-.58*rise)
        ctx.lineTo(295+x,241+y-.37*rise)
        ctx.lineTo(286+x,247+y-.34*rise)
        ctx.lineTo(294+x,285+y-.16*rise)
        ctx.lineTo(329+x,289+y-.13*rise)
        ctx.lineTo(322+x,259+y-.29*rise)
        ctx.lineTo(311+x,236+y-.4*rise)
        ctx.closePath()
        ctx.clip('evenodd')
      }
      const [x,y] = at(t)
      const near = Math.sin(Math.PI*clamp((t-behind)/552))**2
      const dip = smooth((t-touch+100)/110)
      const tip = (7 + 12*near)*(1-dip) + 9*dip/k
      const shine = smooth(t/74) * (1 - smooth((t-touch)/220))
      canvas.style.opacity = Math.min(shine, smooth((release-t)/135))
      ctx.globalAlpha = 1
      wake(ctx, at, t, 4 + 6*near, Math.max(0, t-touch))
      if (t < 195) glow(ctx, ...(hero ? sun : star), 54, .85 * Math.sin(Math.PI*t/195))
      if (near > 0) glow(ctx, x + 24*near, y + 29*near, 32*near, .17*near)
      const room = t < behind ? width : landing[0] - x + 1/k
      fleck(ctx, x, y, tip, t/111, dip, room)
      ctx.restore()
      reflection(ctx, rim+.5/k, (box.top-frame.top+.5)/k, radius, t-touch, k)
      requestAnimationFrame(fly)
    }
    requestAnimationFrame(fly)
  }

  document.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return
    const editor = event.target.closest('[data-composer-card]')?.querySelector('[data-composer-input]')
    if (editor) requestAnimationFrame(() => launch(editor))
  }, { capture: true, passive: true })
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') tabTime = performance.now()
  }, true)
  document.addEventListener('focusin', event => {
    if (event.target.matches('[data-composer-input]') && performance.now() - tabTime < 180) {
      requestAnimationFrame(() => launch(event.target))
    }
  })
  document.addEventListener('focusout', event => { if (event.target === lastFocus) lastFocus = null })
  window.addEventListener('resize', () => playing?.remove())
})()
