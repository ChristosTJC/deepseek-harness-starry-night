// 画面是 DSH 的外框。会话、文件、权限、模型、设置和网络请求由原生组件处理。
(() => {
  const html = document.documentElement
  const desktop = window.starDesktop === true || html.hasAttribute('data-star-desktop')
  if (desktop) html.setAttribute('data-star-desktop', '')

  function element(tag, id) {
    const item = document.createElement(tag)
    if (id) item.id = id
    return item
  }
  const host = element('div', 'sn-sky')
  const sail = element('div', 'sn-sail')
  const moon = element('div', 'sn-moon')
  const rail = element('div', 'sn-rail')
  const crescent = element('img', 'sn-crescent')
  const orbit = element('img', 'sn-orbit')
  for (const art of [crescent, orbit]) {
    art.alt = ''
    art.draggable = false
  }
  sail.role = 'group'
  sail.ariaLabel = '会话与工具'
  rail.role = 'group'
  rail.ariaLabel = '画卷与窗口'
  moon.append(crescent, orbit)
  sail.append(moon)
  host.append(sail)

  const symbols = {
    history: '<path d="M4.1 6.3A9.3 9.3 0 1 1 3 14.5M3.4 2.9v4.5h4.4"/><path class="sn-gilt" d="M12 6.5v5.7l3.7 2.4"/><circle class="sn-gilt" cx="12" cy="12" r="1"/>',
    new: '<path d="M20.4 12.1v1.1c0 4.7-3.5 7.7-8.5 7.7-1.9 0-3.1-.3-4.6-1L3 21l1.2-4.1c-1-1.4-1.5-2.8-1.5-5.1 0-4.6 4-8.4 9.2-8.4h.7"/><path d="M7.8 12.2h6.3m-3.15-3.15v6.3"/><path class="sn-gilt" fill="currentColor" stroke-width=".8" d="M18.4 1.5q.5 4.1 4.5 4.5-4 .6-4.5 4.5-.7-4-4.5-4.5 4-.6 4.5-4.5z"/>',
    plugin: '<path d="M12 11C7 8 7.7 2 12 2c5.8 0 6 12-1 14C6 18 2 16 2 12c0-4.6 7.5-6.5 10-1Zm0 2c5 3 4.3 9 0 9-5.8 0-6-12 1-14 5-2 9 0 9 4 0 4.6-7.5 6.5-10 1Z"/><circle class="sn-gilt" fill="currentColor" cx="12" cy="12" r="1.7"/>',
    clock: '<rect x="2.7" y="4.2" width="18.6" height="16.5" rx="4"/><path d="M7 2v4m10-4v4M3 9.1h18"/><path class="sn-gilt" d="m8.6 14.5 2.2 2 4.6-4.3"/>',
    settings: '<path d="M10 2h4l.8 3 2 .9 2.9-.8 2 3.4-2.1 2.1v2.8l2.1 2.1-2 3.4-2.9-.8-2 .9-.8 3h-4l-.8-3-2-.9-2.9.8-2-3.4 2.1-2.1v-2.8L2.3 8.5l2-3.4 2.9.8 2-.9Z"/><circle class="sn-gilt" cx="12" cy="12" r="3.3"/>',
    eye: '<path d="M1.5 12S6 4.5 12 4.5 22.5 12 22.5 12 18 19.5 12 19.5 1.5 12 1.5 12Z"/><path class="sn-gilt" fill="currentColor" d="M12 8c.4 2.5 1.5 3.6 4 4-2.5.4-3.6 1.5-4 4-.4-2.5-1.5-3.6-4-4 2.5-.4 3.6-1.5 4-4z"/>',
    replay: '<path d="M3 3v6h6M3.2 9a9 9 0 1 1 1 8"/><path fill="currentColor" stroke="none" d="m10 8 6 4-6 4z"/>',
    palette: '<path d="M12 21A9.2 9.2 0 1 1 21 11c0 6-7 1-7 5 0 1.5 3 5-2 5z"/><g class="sn-gilt" fill="currentColor" stroke="none"><circle cx="7" cy="12" r="1.3"/><circle cx="9.5" cy="7.5" r="1.3"/><circle cx="15" cy="7.5" r="1.3"/></g>',
    panel: '<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M15 3v18"/>',
    minimize: '<path d="M4 13h16"/>',
    close: '<path d="M5 5l14 14M5 19 19 5"/>',
  }
  function button(parent, icon, title, action) {
    const item = element('button')
    item.type = 'button'
    item.dataset.iconName = icon
    item.ariaLabel = title
    if (icon !== 'star') item.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + symbols[icon] + '</svg>'
    item.addEventListener('click', action)
    parent?.append(item)
    return item
  }

  const frameSelector = '[data-slot="root"] > div'
  const sideSelector = '[data-slot="sidebar"]'
  const add = '[data-slot="sidebar.session.action"] button'
  const plugins = sideSelector + ' nav button:has([data-icon="dsw-icon-plugin-pinwheel-outline-regular"])'
  const schedule = sideSelector + ' nav button:has([data-icon="dsw-icon-clock-outline-regular"])'
  const settingsDialog = '[data-shortcut-modal="settings"]'
  const settingsTrigger = '[data-slot="settings.launcher"] button'
  const settingsItem = '[role="menuitem"]:has([data-icon="dsw-icon-settings-outline-regular"])'
  const modal = '[role="dialog"]:not([data-shortcut-modal="sidebar"]),[role="alertdialog"],[aria-modal="true"]'
  const hoverLayers = '[role="menu"],[role="listbox"],[data-menu-material],[data-document-portal]'
  const paintColors = ['blue', 'violet', 'dim']
  const paintNames = ['靛蓝', '紫罗兰', '暮色']
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let frame
  let painting
  let palette = 0
  let mode = true
  let gallery = false
  let restoreRail = false
  let orbitIndex = 1
  let currentIndex = 1
  let wheel

  function closeDrawer() {
    if (!html.hasAttribute('data-sn-drawer') && !wheel?.isOpen()) return
    wheel.close()
    html.removeAttribute('data-sn-drawer')
    history.ariaExpanded = 'false'
    if (restoreRail && !frame.hasAttribute('data-sidebar-collapsed')) {
      frame.querySelector('[data-sidebar-toggle]')?.click()
    }
    restoreRail = false
    updateSelection()
  }
  function showProjects() {
    if (html.hasAttribute('data-sn-drawer') || wheel.isOpen()) return closeDrawer()
    setGallery(false)
    wheel.open(frame)
    history.ariaExpanded = 'true'
    // 宽窗折叠后官方树会卸载；窄窗的抽屉始终保留树，无需触发模态层。
    restoreRail = frame.hasAttribute('data-sidebar-collapsed') && !frame.hasAttribute('data-sidebar-drawer')
    if (restoreRail) frame.querySelector('[data-sidebar-toggle]')?.click()
    updateSelection()
  }
  function manageProjects() {
    wheel.close()
    if (frame.hasAttribute('data-sidebar-collapsed')) return toggleDrawer()
    html.setAttribute('data-sn-drawer', '')
    updateSelection()
  }
  function toggleDrawer() {
    setGallery(false)
    if (html.hasAttribute('data-sn-drawer')) return closeDrawer()
    restoreRail = frame.hasAttribute('data-sidebar-collapsed')
    if (restoreRail) {
      const opener = frame.querySelector('[data-sidebar-opener]') || frame.querySelector('[data-sidebar-toggle]')
      opener?.click()
    }
    html.setAttribute('data-sn-drawer', '')
    history.ariaExpanded = 'true'
    updateSelection()
  }
  function launch(selector) {
    return () => {
      closeDrawer()
      setGallery(false)
      frame.querySelector(selector)?.click()
    }
  }
  // 使用账号菜单已有的设置入口，不读取账户或设置内容。
  function settings() {
    if (wheel.isOpen()) closeDrawer()
    setGallery(false)
    const launcher = frame.querySelector(settingsTrigger)
    if (!launcher) return
    // 窄窗中，DSH 会自动关闭锚点仍在 inert 抽屉内的弹层。
    // 先展开原生抽屉，等按钮可用后再沿用原来的账号菜单入口。
    let opening = false
    const openSettings = () => {
      if (launcher.closest('[inert]')) return
      const direct = launcher.ariaHasPopup === 'dialog'
      if (!direct && !opening && launcher.ariaExpanded !== 'true') {
        opening = true
        launcher.click()
      }
      const entry = direct ? launcher : document.querySelector(settingsItem)
      if (!entry) return
      observer.disconnect()
      window.clearTimeout(timeout)
      entry.click()
      closeDrawer()
    }
    const observer = new MutationObserver(openSettings)
    const timeout = window.setTimeout(() => observer.disconnect(), 1500)
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['inert'],
    })
    if (launcher.closest('[inert]')) toggleDrawer()
    openSettings()
  }
  function setGallery(show) {
    gallery = show
    html.toggleAttribute('data-sn-gallery', gallery)
    eye.ariaPressed = String(gallery)
    eye.ariaLabel = gallery ? '恢复会话 · Esc' : '仅欣赏画卷'
    updateSelection()
  }
  function shade() {
    html.dataset.snTint = paintColors[palette]
    painting?.setTheme(paintColors[palette])
    color.ariaLabel = '切换画卷配色 · 当前' + paintNames[palette]
  }
  // 把星空的终点钉在原版控件的实际位置。收起侧栏时，左下角仍保留同一个入口。
  function seatToggle() {
    if (!frame) return
    const foot = frame.querySelector('[data-slot="sidebar.footer.action"]')?.parentElement
    const compact = !foot || frame.hasAttribute('data-sidebar-collapsed') || frame.hasAttribute('data-sidebar-drawer')
    if (compact) {
      if (toggle.parentElement !== document.body) document.body.append(toggle)
    } else if (foot.nextElementSibling !== toggle) {
      foot.after(toggle)
    }
    toggle.toggleAttribute('data-compact', compact)
    if (!mode && html.dataset.snCrossing === 'dock') aimAtWhale()
  }
  function aimAtWhale() {
    const mark = toggle.querySelector('svg') || toggle
    const rect = mark.getBoundingClientRect()
    const x = rect.left + rect.width / 2 - innerWidth / 2
    const y = rect.top + rect.height / 2 - innerHeight / 2
    html.style.setProperty('--sn-dx', x + 'px')
    html.style.setProperty('--sn-dy', y + 'px')
  }
  async function toggleNight(event) {
    if (html.hasAttribute('data-sn-crossing') || html.hasAttribute('data-sn-gathering')) return
    if (mode && event.shiftKey) return floatAway()
    if (reduceMotion.matches || !document.startViewTransition || !window.mountStarFrame) return changeTheme()
    const docking = mode
    if (!docking) aimAtWhale()
    html.dataset.snCrossing = docking ? 'dock' : 'open'
    const crossing = document.startViewTransition(changeTheme)
    try {
      await crossing.finished
      if (docking && !reduceMotion.matches) {
        toggle.querySelector('svg')?.animate([
          { transform: 'translateY(-2px) rotate(-10deg) scale(1.2)' },
          { transform: 'translateY(1px) rotate(4deg) scale(.96)', offset: .58 },
          { transform: 'none' },
        ], { duration: 325, easing: 'ease-out' })
      }
    } finally {
      html.removeAttribute('data-sn-crossing')
      for (const key of ['--sn-dx', '--sn-dy']) html.style.removeProperty(key)
    }
  }
  function changeTheme() {
    closeDrawer()
    setGallery(false)
    releaseHover()
    mode = !mode
    toggle.ariaPressed = String(mode)
    if (mode) return window.mountStarFrame ? attach() : loadSky()
    html.removeAttribute('data-star-night')
    html.removeAttribute('data-sn-loaded')
    painting?.destroy()
    painting = undefined
    host.removeAttribute('style')
    seatToggle()
    window.starHitTest = () => true
  }
  const history = button(moon, 'history', '项目与历史会话', showProjects)
  history.ariaExpanded = 'false'
  history.setAttribute('aria-controls', 'sn-wheel')
  const addChat = button(moon, 'new', '新会话', launch(add))
  const plug = button(moon, 'plugin', '插件', launch(plugins))
  const task = button(moon, 'clock', '自动化任务', launch(schedule))
  const gear = button(moon, 'settings', '设置', settings)
  const eye = button(moon, 'eye', '仅欣赏画卷', () => {
    closeDrawer()
    setGallery(!gallery)
  })
  const color = button(moon, 'palette', '切换画卷配色', () => {
    palette = (palette + 1) % paintColors.length
    shade()
  })
  if (desktop) {
    button(rail, 'close', '退出窗口', () => window.closeStarDesktop())
    button(rail, 'minimize', '最小化', () => window.minimizeStarDesktop())
  }
  // 右栏属于会话。空工作区没有展开/收起控件；此时把用户带到原生工作区选择器。
  function panelAction() {
    const open = frame.querySelector('[data-sidebar-right-panel][data-sidebar-right-open]')
    if (open) return open.querySelector('[data-sidebar-right-toggle]')
    return frame.querySelector('[data-sidebar-right-expand]:enabled') ||
      frame.querySelector('[class$="_heroWorkspaceRow"] > button[aria-haspopup="menu"]')
  }
  function syncPanel() {
    const target = panelAction()
    const expanded = !!target?.hasAttribute('data-sidebar-right-toggle')
    panel.hidden = !target || !!frame.querySelector('[data-global-panel]')
    panel.ariaExpanded = String(expanded)
    if (expanded) panel.ariaLabel = '收起右侧边栏'
    else if (target?.hasAttribute('data-sidebar-right-expand')) panel.ariaLabel = '打开右侧边栏'
    else panel.ariaLabel = '先选择工作区，再打开右侧边栏'
  }
  const panel = button(rail, 'panel', '打开右侧边栏', () => {
    closeDrawer()
    setGallery(false)
    panelAction()?.click()
  })
  async function floatAway() {
    if (!painting || html.hasAttribute('data-sn-gathering')) return
    closeDrawer()
    // 慢设备的首帧可能晚于 100ms，按透明度实际结束时刻衔接收卷。
    html.setAttribute('data-sn-gathering', '')
    const surfaces = [document.getElementById('root'), rail]
    const fades = surfaces.flatMap(surface => surface.getAnimations())
      .filter(animation => animation.transitionProperty === 'opacity')
    await Promise.allSettled(fades.map(animation => animation.finished))
    painting?.fold()
    html.removeAttribute('data-sn-gathering')
  }
  button(rail, 'replay', '重绘画卷', () => {
    closeDrawer()
    painting?.replay()
  })
  const dock = button(rail, 'star', '收起星夜，回到原版', toggleNight)
  dock.setAttribute('aria-description', '按住 Shift 单击可收成浮星')
  const toggle = button(null, 'star', '展开星夜', toggleNight)
  toggle.id = 'sn-toggle'
  toggle.ariaPressed = 'true'
  toggle.title = toggle.ariaLabel
  const text = element('span')
  text.textContent = '星夜'
  toggle.append(text)

  // 原画上的七个锚点按月牙新弧度重投影。金环只沿按钮中线行进。
  // 七个位置沿蓝釉月牙的中线按弧长排布。
  const positions = [[156,138], [118,197], [95,263], [87,331], [95,398], [120,462], [157,519]]
  const icons = Array.from(sail.querySelectorAll('button'))
  // 月牙随窗口等比缩放，图标中心和两侧笔画贴齐物理像素。
  function alignTools() {
    html.style.setProperty('--sn-pixel', 1 / devicePixelRatio + 'px')
  }
  alignTools()
  window.addEventListener('resize', alignTools)
  function place(el, i) {
    const [x, y] = positions[i]
    const bend = window.mountStarFrame?.lunarBend(y) ?? 0
    el.style.left = `round(nearest, ${(x - bend) / 3.6}%, var(--sn-pixel))`
    el.style.top = `round(nearest, ${y / 6.6}%, var(--sn-pixel))`
  }
  // 金线只嵌在相邻镶口之间，缩放后仍从下一枚按钮的中心穿过。
  function inlay() {
    if (moon.querySelector('#sn-meridian')) return
    const ns = 'http://www.w3.org/2000/svg'
    const thread = document.createElementNS(ns, 'svg')
    thread.id = 'sn-meridian'
    thread.setAttribute('aria-hidden', 'true')
    thread.setAttribute('viewBox', '0 0 360 660')
    thread.setAttribute('preserveAspectRatio', 'none')
    const line = positions.map(([x,y]) => [x - window.mountStarFrame.lunarBend(y), y])
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1]
      const [u, v] = line[i]
      const length = Math.hypot(u - x, v - y) - 42
      const link = document.createElementNS(ns, 'path')
      const rotation = Math.atan2(x - u, v - y) * 180 / Math.PI
      link.setAttribute('transform', 'translate(' + ((x+u)/2-1) + ' ' + ((y+v)/2) + ') rotate(' + rotation + ')')
      link.setAttribute('d', 'M0 ' + (-length/2) + 'V-4M0 4V' + (length/2) + ' M-1.6 0 0-3 1.6 0 0 3Z')
      thread.append(link)
    }
    orbit.before(thread)
  }
  let hovered
  function aimAt(item) {
    const target = item || hovered || icons.find(btn => btn.matches(':focus-visible')) || icons[currentIndex]
    const index = icons.indexOf(target)
    if (index === orbitIndex) return
    icons[orbitIndex].removeAttribute('data-lit')
    target.setAttribute('data-lit', '')
    // 快速换向时，从金环当下的位置接续，不经由上一个未抵达的目标。
    const start = orbit.offsetTop
    const end = target.offsetTop
    const path = [{ left: orbit.offsetLeft + 'px', top: start + 'px' }]
    const between = icons.filter(el => el.offsetTop > Math.min(start, end) && el.offsetTop < Math.max(start, end))
    if (start > end) between.reverse()
    for (const el of [...between, target]) path.push({ left: el.style.left, top: el.style.top })
    orbit.getAnimations().forEach(motion => motion.cancel())
    place(orbit, index)
    if (!reduceMotion.matches && sail.offsetWidth) {
      orbit.animate(path, { duration: 160 + path.length * 32, easing: 'cubic-bezier(.22,.75,.26,1)' })
    }
    orbitIndex = index
  }
  function updateSelection() {
    if (gallery) currentIndex = 5
    else if (document.querySelector(settingsDialog)) currentIndex = 4
    else if (html.hasAttribute('data-sn-drawer') || wheel?.isOpen()) currentIndex = 0
    else if (frame?.querySelector('[data-plugin-panel]')) currentIndex = 2
    else if (frame?.querySelector('[data-testid="task-manager-page"]')) currentIndex = 3
    else currentIndex = 1
    aimAt()
  }
  place(orbit, orbitIndex)
  icons[orbitIndex].setAttribute('data-lit', '')
  function releaseHover() {
    if (!hovered) return
    hovered = undefined
    aimAt()
  }
  // 图标间的窄缝只延续指示，不扩大点击范围；横向离开月牙才回到当前页面。
  function followArc(event) {
    if (!hovered || hovered.contains(event.target)) return
    const box = hovered.getBoundingClientRect()
    const dx = event.clientX - box.left - box.width / 2
    const dy = event.clientY - box.top - box.height / 2
    if (Math.abs(dx) > box.width * .85 || Math.abs(dy) > box.height * 1.55) releaseHover()
  }
  icons.forEach((el, i) => {
    place(el, i)
    el.addEventListener('pointerenter', () => {
      if (el.disabled) return
      hovered = el
      aimAt(el)
    })
    el.addEventListener('pointerleave', event => {
      if (!event.relatedTarget || event.pointerType === 'touch') releaseHover()
    })
    el.addEventListener('focus', () => {
      if (el.matches(':focus-visible')) {
        hovered = undefined
        aimAt(el)
      }
    })
    el.addEventListener('blur', () => aimAt())
  })
  window.addEventListener('pointermove', followArc, { passive: true })
  document.documentElement.addEventListener('pointerleave', releaseHover)
  window.addEventListener('blur', releaseHover)

  // 交互控件不触发画面涟漪。工作台展开时整个窗口都接收点击。
  window.starControlHit = (x, y) => {
    if (!mode) return true
    if (html.hasAttribute('data-star-folded')) return false
    const hit = document.elementFromPoint(x, y)
    if (!hit) return false
    return !!hit.closest([
      '#sn-sail button', '#sn-rail button', '#sn-wheel', '#sn-toggle', sideSelector, modal,
      '[role="menu"]', '[role="listbox"]', '[data-menu-material]', '[data-sidebar-mask]',
      '[data-composer-card]', '[data-content-phase="active"]', '[data-global-panel]',
      '[data-slot="rightbar"]', 'button', 'input', 'a', 'textarea', 'select', '[contenteditable="true"]',
    ].join(','))
  }
  if (desktop && typeof window.starHitTest !== 'function') window.starHitTest = () => true
  document.addEventListener('pointerdown', e => {
    if (!mode || (!html.hasAttribute('data-sn-drawer') && !wheel?.isOpen())) return
    if (!e.target.closest([sideSelector, modal, hoverLayers, '[data-sidebar-mask]', '#sn-sail', '#sn-rail', '#sn-wheel'].join(','))) {
      closeDrawer()
    }
  }, true)
  document.addEventListener('click', e => {
    if (!mode || !html.hasAttribute('data-sn-drawer')) return
    const row = e.target.closest('[role="treeitem"][data-row-key^="session:"], [role="treeitem"][class*="_searchResultRow"]:not([aria-description])')
    if ((row && !e.target.closest('button')) || e.target.closest(add + ',' + sideSelector + ' nav button[class*="_panelRow"]:not([aria-haspopup])')) {
      requestAnimationFrame(closeDrawer)
    }
  }, true)
  document.addEventListener('keydown', e => {
    if (!mode || html.hasAttribute('data-star-folded') || document.querySelector(modal)) return
    if (wheel?.isOpen() && wheel.onKey(e)) return
    if (e.key === 'Escape' && !document.querySelector('[role="menu"],[role="listbox"]')) {
      if (gallery) {
        setGallery(false)
        frame.querySelector('[data-composer-input]')?.focus()
      } else if (html.hasAttribute('data-sn-drawer') && !e.target.matches('input,textarea')) {
        closeDrawer()
        history.focus()
      }
    }
  })
  function fail(message, error) {
    console.error(message, error)
    if (mode) changeTheme()
    toggle.title = message
  }
  async function attach() {
    if (!mode || painting || !window.mountStarFrame || !frame?.querySelector('[data-sn-center]')) return
    // 画卷和月牙都准备好后才收窄原生布局。加载期间和失败时保留完整的工作台。
    let next
    try {
      inlay()
      icons.forEach(place)
      place(orbit, orbitIndex)
      crescent.src = window.mountStarFrame.sail
      orbit.src = window.mountStarFrame.orbit
      next = window.mountStarFrame(host)
      painting = next
      shade()
      await Promise.all([next.ready, crescent.decode(), orbit.decode()])
      if (painting !== next) return
      html.setAttribute('data-star-night', '')
      html.setAttribute('data-sn-loaded', '')
    } catch (error) {
      if (painting === next) fail('星夜画卷未载入，请检查图形加速并刷新', error)
    }
  }
  function sync() {
    frame = document.querySelector(frameSelector)
    if (!frame) return
    seatToggle()
    const col = frame.querySelector('[class$="_centerCol"]')
    if (col) col.dataset.snCenter = ''
    syncPanel()
    const drawer = frame.hasAttribute('data-sidebar-drawer')
    if (drawer && !frame.hasAttribute('data-sidebar-collapsed') && mode) {
      html.setAttribute('data-sn-drawer', '')
      history.ariaExpanded = 'true'
      restoreRail = true
    }
    if (frame.hasAttribute('data-sidebar-collapsed') && html.hasAttribute('data-sn-drawer')) closeDrawer()
    for (const [item, selector] of [[addChat, add], [plug, plugins], [task, schedule], [gear, settingsTrigger]]) {
      const target = frame.querySelector(selector)
      item.disabled = !target || target.disabled
    }
    updateSelection()
    attach()
  }

  function start() {
    if (!document.getElementById('root') || !window.createStarWheel) return
    // 桌面端通过启动消息异步插入样式；样式缺失时不能把无样式的工具栏插进原版页面。
    for (const file of ['theme.css', 'wheel.css']) {
      const link = document.querySelector('link[rel="stylesheet"][href="/harness-depth/' + file + '"]')
      if (!link) return
      if (!link.sheet) {
        link.addEventListener('load', start, { once: true })
        return
      }
      // Chromium 在请求失败时也可能保留一个不可读的 sheet。
      try {
        if (!link.sheet.cssRules.length) return
      } catch (error) {
        console.error('星夜样式未能加载：' + file, error)
        return
      }
    }
    document.body.prepend(host, rail)
    wheel = window.createStarWheel({ history, closeDrawer, manageProjects, reduceMotion })

    // 暗色语义（包括代码高亮）来自宿主主题表，原版保存的浅/深偏好保持独立。
    const semantic = document.createElement('style')
    document.head.prepend(semantic)
    function preparePalette() {
      const sheets = document.querySelectorAll('style[data-plugin="@deepseek-ai/dsh-client-ui-theme"]')
      semantic.textContent = Array.from(sheets).flatMap(sheet =>
        Array.from(sheet.sheet?.cssRules ?? [])
          .filter(rule => rule.selectorText === 'body[data-ds-dark-theme]')
          .map(rule => 'html[data-star-night] body{' + rule.style.cssText + '}')
      ).join('\n')
    }
    const loaded = new MutationObserver(changes => {
      if (changes.some(change => [...change.addedNodes].some(el => el.dataset?.plugin === '@deepseek-ai/dsh-client-ui-theme'))) preparePalette()
    })
    loaded.observe(document.head, { childList: true })
    preparePalette()
    const panelControls = '[data-sidebar-right-panel], [data-sidebar-right-expand], [class$="_heroWorkspaceRow"]'
    const observeLayout = new MutationObserver(changes => {
      // 不监听消息文本或输入值；只在工作台、侧栏、对话路由和弹层切换时更新按钮。
      if (!frame?.isConnected || !toggle.isConnected || changes.some(change => {
        if (change.type === 'attributes') return true
        const target = change.target
        if ([...change.addedNodes, ...change.removedNodes].some(node =>
          node.matches?.(panelControls) || node.querySelector?.(panelControls))) return true
        if (target === document.body || target.matches?.('[data-document-portal]')) return true
        if (target.closest?.(sideSelector) && !target.closest('[data-sidebar-list-area]')) return true
        return target === frame || target.matches?.('[data-sn-center],[class$="_mainPanel"],[data-slot="main"]')
      })) sync()
    })
    observeLayout.observe(document.body, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-global-panel', 'data-sidebar-collapsed', 'data-sidebar-drawer', 'data-rightbar-collapsed', 'data-sidebar-right-open'],
    })
    sync()
    loadSky()
  }

  function loadSky() {
    const library = element('script')
    library.src = '/harness-depth/sky.js'
    library.onload = () => {
      if (window.mountStarFrame) {
        for (const item of [dock, toggle]) {
          item.insertAdjacentHTML('afterbegin', window.mountStarFrame.mark)
        }
        attach()
      }
      else fail('需要配套的 星夜画卷资源，请恢复文件后重试')
    }
    library.onerror = error => {
      library.remove()
      fail('星夜画卷未载入，点击重试', error)
    }
    document.head.append(library)
  }

  // Web 版在解析 HTML 时执行，官方桌面端的脚本可能在 DOMContentLoaded 之后才到达。
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true })
  else start()
})()
