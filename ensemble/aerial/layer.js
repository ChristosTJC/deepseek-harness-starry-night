// 月照群山 · 只在颜料和原生星尘之间分两次布光，原画始终由原来的画布直接显示。
;(() => {
  const root = document.documentElement
  const sky = document.querySelector('#sn-sky')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const paused = '[data-star-replay],[data-star-folded],[data-sn-gathering]'
  const clamp = value => Math.min(1, Math.max(0, value))
  function smooth(low, high, value) {
    const k = clamp((value - low) / (high - low))
    return k * k * (3 - 2 * k)
  }

  // 由原画 1800×874 的星核、山脊坐标反求屏幕位置。顺序对应 sampleMural 和 plane.glsl。
  function projector(swell, tiltX, tiltY) {
    const gap = .124 * Math.min(1.12, swell / 70)
    const rx = tiltX * .243
    const ry = tiltY * .305
    const a = Math.cos(rx * .172)
    const c = -Math.sin(rx * .172) * Math.sin(ry * .172)
    const d = Math.cos(ry * .172)
    return (u, v) => {
      const mx = 91 + u / 1.44
      const my = 26 + v / 1.44
      let x = mx, y = my
      for (let i = 0; i < 5; i++) {
        const inset = 16 + 17 * smooth(172, 362, x)
        x = mx - (inset + gap * (255 - x)) * (1 - smooth(573, 881, x))
      }
      const lift = swell * (.79 + .21 * smooth(166, 331, mx)) * (1 - .25 * smooth(1040, 1318, mx))
      for (let i = 0; i < 8; i++) {
        const top = .31 * (1 - smooth(53 - lift, 141 - .69 * lift, y)) + .69 * (1 - smooth(108 - .69 * lift, 389, y))
        const bottom = .14 * smooth(210, 405, y) + .86 * smooth(366, 536 + lift, y)
        y = my - lift * (top - bottom)
      }
      const rim = smooth(118, 266, Math.abs(y - 330) - .72 * swell)
      const trunk = (1 - smooth(38, 135, Math.abs(x - 291))) * smooth(82, 239, y)
      const depth = Math.max(rim, trunk)
      const edge = 1 - smooth(1120, 1310, x)
      x += tiltX * (10 - 19 * depth) * edge - 680
      y += tiltY * (7 - 15 * depth) * edge - 330
      const z = 1 + (x * rx + y * ry) / 10000
      return [680 + (a * x + tiltX * 8) / z, 330 + (c * x + d * y + tiltY * 7) / z]
    }
  }

  function pool(ctx, [x, y], width, height, angle, color, alpha) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(width, height)
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    light.addColorStop(0, color)
    light.addColorStop(.29, color + 'b3')
    light.addColorStop(.66, color + '2d')
    light.addColorStop(1, color + '00')
    ctx.fillStyle = light
    ctx.globalAlpha = alpha
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  // 原画里的主星、伴星与星群；按可见面积确定散射范围。
  const stars = [
    [394, 246, 74], [467, 167, 39], [536, 149, 23], [649, 187, 44],
    [477, 344, 28], [492, 480, 80], [777, 396, 23], [720, 423, 18],
    [829, 335, 16], [631, 516, 27], [235, 370, 26], [296, 425, 52],
    [1329, 241, 11], [1444, 184, 9], [1373, 383, 12], [1324, 488, 10]
  ]

  // 不越过树干和阅读区：沿远山的轮廓向上衰减，让近山留在暗处。
  const peaks = [
    [795,473],[865,445],[908,436],[922,426],[941,434],[985,428],[1015,432],
    [1064,420],[1095,404],[1138,424],[1171,428],[1217,451],[1256,432],
    [1280,439],[1330,429],[1378,441],[1414,431],[1441,416],[1470,425],
    [1518,400],[1555,427],[1593,416],[1641,436]
  ]
  function uplight(ctx, at, tint, full) {
    const ridge = peaks.map(([u,v]) => at(u,v))
    // 山脊在移动的油彩里有几像素起伏；分层衰减背光，不画一条生硬的轮廓。
    for (const delta of [-6, -3, 0, 3, 6]) {
      ctx.save()
      ctx.beginPath()
      ridge.forEach(([x, y]) => ctx.lineTo(x, y + delta))
      ctx.lineTo(ridge.at(-1)[0], 148)
      ctx.lineTo(ridge[0][0], 148)
      ctx.clip()
      pool(ctx, at(1178, 438), 290, 86, -.04, tint, .064 * full)
      pool(ctx, at(1445, 420), 162, 58, -.12, tint, .041 * full)
      ctx.restore()
    }
  }

  function mount(frame) {
    const original = frame.querySelector('canvas')
    function sheet(name) {
      const canvas = document.createElement('canvas')
      canvas.className = 'aerial-lights aerial-' + name
      canvas.ariaHidden = 'true'
      canvas.width = 1440
      canvas.height = 928
      frame.insertBefore(canvas, original.nextSibling)
      const ctx = canvas.getContext('2d')
      ctx.translate(40, 134)
      return ctx
    }
    const light = sheet('light')
    const satin = sheet('satin')
    const moon = sky.querySelector('#sn-moon')
    let request, last = 0, currentRise, full, pose, selection, hotX, hotY
    let lightX, lightY, roll = 0
    function draw(now) {
      request = 0
      if (!frame.isConnected || document.hidden || root.matches(paused)) return
      request = requestAnimationFrame(draw)
      const nextPose = sky.style.getPropertyValue('--star-pose')
      const lit = moon.querySelector('[data-lit]')
      const settled = pose === nextPose && selection === lit && Math.abs(hotY - lightY) < .01
      if (settled && now - last < (reduced.matches ? 160 : 65)) return
      const unit = parseFloat(root.style.getPropertyValue('--map-unit'))
      const rise = parseFloat(root.style.getPropertyValue('--rise')) / unit
      const motion = new DOMMatrixReadOnly(nextPose || 'none')
      const tx = -motion.e / (11.4 * unit)
      const ty = -motion.f / (9.6 * unit)
      const hero = !!document.querySelector('[data-content-phase="hero"]') && !document.querySelector('[data-global-panel],[data-shortcut-modal="settings"]')
      const gallery = root.hasAttribute('data-sn-gallery')
      const blend = reduced.matches ? 1 : 1 - Math.exp(-(now - last) * .008)
      const exposure = gallery || (hero && innerWidth >= 980) ? 1 : 0
      const targetRise = rise * (hero ? gallery ? .97 : .91 : 1)
      const elapsed = now - last
      if (settled && reduced.matches && exposure === full && targetRise === currentRise && last) {
        last = now
        return
      }
      if (lit !== selection || !last) {
        const lift = parseFloat(root.style.getPropertyValue('--sn-elongate')) / unit
        hotX = lit.offsetLeft / unit
        hotY = lit.offsetTop / unit - lift
        selection = lit
      }
      const glide = reduced.matches ? 1 : 1 - Math.exp(-elapsed * .018)
      lightX = lightX == null ? hotX : lightX + (hotX - lightX) * glide
      lightY = lightY == null ? hotY : lightY + (hotY - lightY) * glide
      pose = nextPose
      full = full == null ? exposure : full + (exposure - full) * blend
      currentRise = currentRise == null ? targetRise : currentRise + (targetRise - currentRise) * blend
      last = now
      const at = projector(currentRise, tx, ty)
      const violet = root.dataset.snTint === 'violet'
      const blue = violet ? '#af97ff' : '#448bfe'
      const ice = violet ? '#e4dcff' : '#96ebff'
      const clock = reduced.matches ? 0 : now * .001
      // 云带的高光比视差慢半拍，快速反向时不让整条下缘跟着闪。
      const targetRoll = Math.sin(clock * .34 + tx * 1.9 + ty * 1.5)
      roll += (targetRoll - roll) * (reduced.matches ? 1 : 1 - Math.exp(-Math.min(elapsed, 34) * .008))
      satin.clearRect(-40, -134, 1440, 928)
      light.clearRect(-40, -134, 1440, 928)

      // 云海的两侧用不同的光温。明暗交替沿原笔触走，不移动画面。
      pool(satin, at(556, 105), 242, 58, -.06, ice, .6)
      pool(satin, at(811, 160), 185, 49, -.12, '#030823', .7)
      pool(satin, at(1044, 117), 259, 50, -.07, ice, .47)
      pool(satin, at(1449, 146), 178, 52, .07, blue, .62)
      pool(satin, at(1610, 220), 83, 105, .45, '#09192e', .45)
      pool(satin, at(1584, 510), 131, 48, -1.1, ice, .62)
      pool(satin, at(1493, 691), 183, 62, -.42, '#081126', .72)
      pool(satin, at(1225, 783), 292, 70, -.09, ice, .59)
      pool(satin, at(886, 730), 275, 64, .1, blue, .52)
      pool(satin, at(553, 785), 230, 54, .03, '#0b0f2c', .48)
      pool(satin, at(254, 530), 118, 47, -1.04, ice, .69)
      pool(satin, at(259, 295), 134, 54, -.9, blue, .53)
      pool(light, at(465 + roll * 96, 97), 158, 21, -.14, ice, .14)
      pool(light, at(1195 - roll * 112, 771), 182, 21, .07, blue, .19)

      if (full > .002) {
        pool(satin, at(553, 352), 193, 141, .1, '#091233', full * .55)
        pool(satin, at(492, 258), 130, 45, -.32, ice, full * .82)
        pool(satin, at(656, 316), 95, 49, 1.08, ice, full * .73)
        pool(satin, at(536, 381), 82, 44, 1.14, blue, full * .78)
        pool(satin, at(692, 411), 100, 30, -.4, ice, full * .72)
        pool(satin, at(1104, 503), 335, 111, 0, '#08051e', full * .46)
        pool(satin, at(716, 241), 99, 94, 0, '#ffb654', full * .49)
        pool(light, at(707, 237), 74, 98, -.3, '#ffad45', full * .24)
        pool(light, at(740, 289), 57, 33, .24, '#ffe98f', full * .2)
        pool(light, at(635, 278), 85, 53, .93, ice, full * .14)
        uplight(light, at, blue, full)
      }
      stars.forEach(([u,v,r], i) => {
        const source = at(u,v)
        const level = (u < 320 ? 1 : full) * (.93 + .07 * Math.sin(clock * .75 + i * 2.13))
        if (level < .002) return
        pool(satin, source, r * 1.25, r * 1.35, 0, '#ffab45', level * .61)
        pool(light, source, r, r * .92, -.21, '#ffa447', .24 * level)
        pool(light, source, r * .46, r * .52, .27, '#ffea9c', .25 * level)
        pool(light, source, r * 1.66, r * .10, -.09, '#fff0b4', .12 * level)
      })
      // 柏树遮挡背后的星光，在前景只留下原有的金边。
      light.globalCompositeOperation = 'destination-out'
      pool(light, at(370, 403), 29, 200, -.2, '#ffffff', 1)
      light.globalCompositeOperation = 'source-over'
      // 金环落在釉面上的倒影随悬停或键盘焦点移动，图标本身始终位于上层。
      const spotX = lightX + motion.e / unit
      const spotY = lightY + motion.f / unit
      pool(light, [spotX + 18, spotY], 48, 79, 0, '#ffc063', .22)
      pool(light, [spotX - 20, spotY], 34, 87, 0, ice, .16)
    }
    function resume() {
      last = 0
      if (!request) request = requestAnimationFrame(draw)
    }
    const watcher = new MutationObserver(resume)
    watcher.observe(root, { attributes: true, attributeFilter: ['data-star-folded', 'data-star-replay', 'data-sn-gathering', 'data-sn-gallery', 'data-sn-tint'] })
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('resize', resume)
    reduced.addEventListener('change', resume)
    resume()
    return () => {
      cancelAnimationFrame(request)
      watcher.disconnect()
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('resize', resume)
      reduced.removeEventListener('change', resume)
      light.canvas.remove()
      satin.canvas.remove()
    }
  }

  let dispose
  function sync() {
    dispose?.()
    const frame = sky.querySelector('[data-painter="WebGL2"]')
    dispose = root.hasAttribute('data-sn-loaded') && frame ? mount(frame) : null
  }
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-sn-loaded'] })
  sync()
})()
