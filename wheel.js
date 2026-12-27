// 只读取已挂载的官方工作区树。会话打开、新建、加载更多都回到原来的控件。
window.createStarWheel = function createStarWheel({ history, closeDrawer, manageProjects, reduceMotion }) {
  const html = document.documentElement
  const wheel = document.createElement('section')
  wheel.id = 'sn-wheel'
  wheel.setAttribute('aria-label', '项目与历史会话')
  wheel.tabIndex = -1
  wheel.inert = true
  wheel.innerHTML = `
    <div class="sn-projects" role="group" aria-label="工作区"></div>
    <div class="sn-sessions" role="group" aria-label="历史会话">
      <div class="sn-action"></div>
      <div class="sn-log"></div>
      <div class="sn-track" aria-hidden="true"><i></i></div>
    </div>
    <button class="sn-manage" type="button" aria-label="管理工作区、搜索与更多">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>
      <span>管理</span>
    </button>`
  const projectsHost = wheel.querySelector('.sn-projects')
  const newHost = wheel.querySelector('.sn-action')
  const sessionsHost = wheel.querySelector('.sn-log')
  const track = wheel.querySelector('.sn-track')
  const thumb = track.firstElementChild
  const manage = wheel.querySelector('.sn-manage')
  manage.addEventListener('click', manageProjects)
  document.body.append(wheel)
  const sessionSelector = '[role="treeitem"][data-row-key^="session:"]'
  const projectSelector = '[role="treeitem"][data-row-key^="workspace:"]'
  const title = row => row.querySelector('[class$="_title"]')?.textContent.trim()
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max))
  const isOpen = () => html.hasAttribute('data-sn-wheel')
  const observer = new MutationObserver(readTree)
  let sidebar
  let projects = []
  let sessions = []
  let selected
  let projectCursor = 0
  let sessionCursor = 0
  let position = 0
  let target = 0
  let animation
  let lastFrame = 0
  let pointer
  let loadingMore = false
  let seekingEnd = false
  let ignoreClick = false

  function makeButton(key, level) {
    const item = document.createElement('button')
    item.type = 'button'
    item.dataset[level] = key
    const project = level === 'snProject'
    const plus = level === 'snNew'
    item.innerHTML = `
      ${project ? '<svg class="sn-folder" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5h18M4.5 19.5h15a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-7.7L9.6 4.4a1.7 1.7 0 0 0-1.2-.5H4.5a2 2 0 0 0-2 2v11.6a2 2 0 0 0 2 2Z"/></svg>' :
        plus ? '<svg class="sn-marker" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10H16M10 4V16"/></svg>' : '<i aria-hidden="true"></i>'}
      <span><bdi></bdi></span>
      ${project ? '<svg class="sn-expand" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7 6 6 6-6"/></svg>' : ''}`
    item.tabIndex = -1
    const caption = item.querySelector('span')
    item.addEventListener('pointerenter', () => {
      if (caption.scrollWidth > caption.clientWidth && !reduceMotion.matches) {
        caption.style.setProperty('--sn-travel', caption.clientWidth - caption.scrollWidth + 'px')
      }
    })
    item.onclick = () => {
      if (ignoreClick) return
      if (project) selectProject(key)
      else choose(key)
    }
    return item
  }
  function reconcile(host, rows, level) {
    const previous = new Map([...host.children].map(item => [item.dataset[level], item]))
    for (const row of rows) {
      const item = previous.get(row.key) || makeButton(row.key, level)
      previous.delete(row.key)
      if (item.ariaLabel !== row.title) {
        item.querySelector('bdi').textContent = row.title
        item.ariaLabel = row.title
      }
      item.disabled = !row.source || !!row.source.disabled
      if (!item.isConnected) host.append(item)
      row.item = item
    }
    for (const item of previous.values()) item.remove()
  }
  function projectLine(cursor) {
    const edge = (Math.min(6, projects.length) - 1) / 2
    return clamp(cursor, edge, projects.length - edge - 1)
  }
  function readTree() {
    if (!isOpen()) return
    const firstPaint = !projects.length
    projects = [...sidebar.querySelectorAll(projectSelector)]
      .filter(row => !row.closest('[aria-hidden="true"]'))
      .map(row => ({ key: row.dataset.rowKey, title: title(row), source: row, group: row.closest('[class*="_groupSection"]') }))
      .filter(row => row.group && row.title)
    reconcile(projectsHost, projects, 'snProject')
    if (firstPaint) {
      projectCursor = Math.max(0, projects.findIndex(row => row.source.querySelector('[class*="_folderActive"]')))
      position = target = projectLine(projectCursor)
    }
    const project = projects.find(row => row.key === selected)
    if (selected && !project) {
      selected = undefined
      wheel.removeAttribute('data-expanded')
    }
    if (project) {
      const previousCount = sessions.length
      const newChat = project.source.querySelector('[data-icon="dsw-icon-new-chat-outline-regular"]')?.closest('button')
      const rows = [...project.group.querySelectorAll(sessionSelector)]
        .filter(row => row.closest('[class*="_groupSection"]') === project.group && row.querySelector('[class$="_rowActions"]'))
      sessions = [
        { key: 'new', title: '新建会话', source: newChat },
        ...rows.map(row => ({ key: row.dataset.rowKey, title: title(row), source: row })),
      ]
      if (sessions.length !== previousCount) loadingMore = false
      if (previousCount < 2) {
        const current = sessions.findIndex(row => row.source?.matches('[class*="_selected"]'))
        sessionCursor = current >= 0 ? current : Math.min(anchor, sessions.length - 1)
        position = target = sessionCursor
      }
      reconcile(newHost, sessions.slice(0, 1), 'snNew')
      reconcile(sessionsHost, sessions.slice(1), 'snSession')
      // 原生列表按五条递增。按 End 时跟进后续批次，其他操作可立即打断。
      if (seekingEnd && sessions.length > previousCount) {
        requestAnimationFrame(() => { if (seekingEnd && isOpen()) move(Infinity) })
      }
    }
    layout()
  }

  // 只把项目中心排在圆弧上。每个项目保持同样的长宽、圆角和水平基线。
  // 抽屉里的会话使用独立的直线滚道，所有纵向间距都取整到物理像素。
  const visibleSessions = 4
  const anchor = 2
  let pitch = 60
  let rowHeight = 40
  const snap = value => Math.round(value * devicePixelRatio) / devicePixelRatio

  function mark(row, active, visible) {
    row.item.toggleAttribute('data-sn-current', active)
    row.item.setAttribute('aria-hidden', String(!visible))
  }
  function layout() {
    if (!isOpen()) return
    const box = wheel.getBoundingClientRect()
    const unit = box.height / 552
    const compact = innerWidth < 880
    const px = value => snap(value * unit)
    const setSize = (key, value) => wheel.style.setProperty('--sn-' + key, snap(value) + 'px')
    const expanded = projects.findIndex(row => row.key === selected)
    const slots = Math.min(sessions.length, visibleSessions + 1)
    pitch = px(60)
    rowHeight = px(40)
    const heading = px(46)
    const padding = px(7)
    const panelHeight = heading + slots * rowHeight + 2 * padding
    const shoulder = (panelHeight + heading) / 2 + px(14)
    const base = compact ? box.width * .085 : px(20)
    const rise = compact ? box.width * .13 : px(32)
    const end = px(8)
    const radius = ((pitch * 2.5) ** 2 + rise ** 2) / (2 * rise)
    setSize('heading', heading)
    setSize('step', rowHeight)
    setSize('gutter', padding)
    if (expanded >= 0) {
      setSize('drawer-height', panelHeight)
      setSize('drawer-y', -panelHeight / 2)
    }
    setSize('drawer-left', compact ? box.width * .085 : px(34))
    setSize('drawer-right', end)
    setSize('project-width', box.width - base - rise - end)
    projects.forEach((row, index) => {
      const delta = index - (expanded < 0 ? position : expanded)
      const visible = expanded < 0 ? Math.abs(delta) < 3 : Math.abs(delta) <= 1
      // 离场的项目跟着相邻项向外走，直到淡出都保持一个行距。
      let y = clamp(delta, -3, 3) * pitch
      if (expanded >= 0) {
        y = delta === 0 ? (heading - panelHeight) / 2
          : Math.sign(delta) * (shoulder + (Math.abs(delta) - 1) * pitch)
      }
      const shift = expanded < 0 ? radius - Math.sqrt(Math.max(0, radius ** 2 - y ** 2)) : rise
      row.item.ariaExpanded = String(index === expanded)
      mark(row, index === (expanded < 0 ? projectCursor : expanded), visible)
      row.item.style.setProperty('--sn-offset', snap(y - heading / 2) + 'px')
      row.item.style.setProperty('--sn-inset', snap(base + Math.min(shift, rise)) + 'px')
    })
    if (expanded < 0) return

    // “新建会话”固定在项目标题下。滚动或延迟加载只移动历史文字和右侧滑块。
    const count = sessions.length - 1
    const capacity = slots - 1
    const range = count - capacity
    const first = clamp(position - anchor, 0, range)
    mark(sessions[0], sessionCursor === 0, true)
    sessions.slice(1).forEach((row, index) => {
      const relative = index - first
      mark(row, index + 1 === sessionCursor, relative > -1 && relative < capacity)
      const offset = snap(clamp(relative, -1, capacity) * rowHeight)
      row.item.style.transform = 'translateY(' + offset + 'px)'
    })
    track.hidden = range === 0
    if (range > 0) {
      // 滑轨比列表短一格内边距，避免滑块在最后一项被圆角裁掉。
      const trackHeight = capacity * rowHeight - padding
      const height = snap(Math.max(px(22), trackHeight * capacity / count))
      thumb.style.height = height + 'px'
      thumb.style.transform = 'translateY(' + snap((trackHeight - height) * first / range) + 'px)'
    }
  }
  function stepFrame(time) {
    const elapsed = Math.min(50, time - lastFrame)
    lastFrame = time
    const difference = target - position
    const finished = Math.abs(difference) < .008 || reduceMotion.matches
    position = finished ? target : position + difference * (1 - Math.exp(-elapsed / 82))
    layout()
    if (!finished) animation = requestAnimationFrame(stepFrame)
    else {
      animation = undefined
      wheel.removeAttribute('data-scrolling')
    }
  }
  function move(value, settle = true) {
    const rows = selected ? sessions : projects
    if (!rows.length) return
    const point = clamp(value, 0, rows.length - 1)
    const cursor = Math.round(point)
    seekingEnd = !!selected && value === Infinity
    if (selected) {
      sessionCursor = cursor
      if (cursor >= rows.length - 2) loadMore()
    } else projectCursor = cursor
    const next = settle ? cursor : point
    target = selected ? next : projectLine(next)
    wheel.setAttribute('data-scrolling', '')
    if (!animation) {
      lastFrame = performance.now()
      animation = requestAnimationFrame(stepFrame)
    }
  }
  function loadMore() {
    const group = projects.find(row => row.key === selected)?.group
    const controls = group?.querySelectorAll('button[data-row-key^="overflow:"][aria-expanded="false"]') || []
    const overflow = [...controls].find(control => control.closest('[class*="_groupSection"]') === group)
    if (!overflow) seekingEnd = false
    if (overflow && !loadingMore) {
      loadingMore = true
      overflow.click()
    }
  }
  // 取项目原来的位置作为抽屉端点。标题和抽屉用同一条曲线，展开时不拉伸内部文字。
  function alignDrawer(item) {
    wheel.style.setProperty('--sn-start-x', item.style.getPropertyValue('--sn-inset'))
    wheel.style.setProperty('--sn-start-y', item.style.getPropertyValue('--sn-offset'))
  }
  function selectProject(key) {
    const index = projects.findIndex(row => row.key === key)
    if (index < 0) return
    wheel.focus({ preventScroll: true })
    cancelAnimationFrame(animation)
    animation = undefined
    wheel.removeAttribute('data-scrolling')
    const switching = selected && selected !== key
    projectCursor = index
    selected = selected === key ? undefined : key
    seekingEnd = false
    loadingMore = false
    sessions = []
    if (selected) {
      alignDrawer(projects[index].item)
      if (projects[index].source.ariaExpanded === 'false') projects[index].source.click()
      sessionsHost.replaceChildren()
      readTree()
      loadMore()
      // 相邻项目直接接管抽屉时，先让新标题经过列表区，再显出会话。
      if (switching && !reduceMotion.matches) {
        for (const section of [newHost, sessionsHost, track]) {
          section.animate([{ opacity: 0 }, { opacity: 0, offset: .58 }, { opacity: 1 }], 350)
        }
      }
    } else {
      position = target = projectLine(index)
      layout()
      alignDrawer(projects[index].item)
    }
    wheel.toggleAttribute('data-expanded', !!selected)
  }
  function choose(key) {
    const row = sessions.find(row => row.key === key)
    if (!row?.source?.isConnected) return
    row.source.click()
    closeDrawer()
  }

  // 滚轮带阻尼，拖动保留短暂惯性；轻触条目直接执行原生动作。
  let wheelDelta = 0
  let wheelTime = 0
  wheel.addEventListener('wheel', event => {
    if (event.ctrlKey) return
    event.preventDefault()
    const time = performance.now()
    if (time - wheelTime > 140) wheelDelta = 0
    wheelTime = time
    wheelDelta += event.deltaY * (event.deltaMode ? 16 : 1)
    if (Math.abs(wheelDelta) < 18) return
    const ticks = Math.sign(wheelDelta) * clamp(Math.round(Math.abs(wheelDelta) / 100), 1, 3)
    wheelDelta = 0
    move((selected ? sessionCursor : projectCursor) + ticks)
  }, { passive: false })
  // 抓住滚动条时，滑块跟手，不叠加列表的惯性。点空轨将滑块移到落点。
  function dragThumb(y) {
    const fraction = clamp((y - pointer.start) / pointer.travel, 0, 1)
    pointer.atEnd = fraction === 1
    const first = fraction * pointer.range
    const cursor = pointer.atEnd ? sessions.length - 1 : first + anchor
    position = cursor
    move(cursor, false)
    layout()
  }
  wheel.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('.sn-manage')) return
    ignoreClick = false
    if (event.target.closest('.sn-track') && !track.hidden) {
      const field = track.getBoundingClientRect()
      const knob = thumb.getBoundingClientRect()
      const offset = event.clientY - knob.top
      const grip = offset >= 0 && offset <= knob.height ? offset : knob.height / 2
      pointer = {
        id: event.pointerId, thumb: true, start: field.top + grip,
        travel: field.height - knob.height, range: sessions.length - 1 - visibleSessions,
      }
      wheel.setPointerCapture(event.pointerId)
      dragThumb(event.clientY)
      return
    }
    pointer = { id: event.pointerId, y: event.clientY, ts: event.timeStamp, origin: position, velocity: 0, dy: 0 }
  })
  wheel.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer?.id) return
    if (pointer.thumb) return dragThumb(event.clientY)
    const distance = pointer.y - event.clientY
    if (!ignoreClick && Math.abs(distance) < 5) return
    if (!ignoreClick) wheel.setPointerCapture(event.pointerId)
    ignoreClick = true
    pointer.velocity = (distance - pointer.dy) / Math.max(16, event.timeStamp - pointer.ts)
    pointer.dy = distance
    pointer.ts = event.timeStamp
    move(pointer.origin + distance / stepHeight(), false)
  })
  function stepHeight() {
    return selected ? rowHeight : pitch
  }
  function endDrag(event) {
    if (event.pointerId !== pointer?.id) return
    if (pointer.thumb) {
      // 拖动过程中官方列表可能追加一页，松手时跟进真正的末条。
      move(pointer.atEnd ? Infinity : target)
    } else if (ignoreClick) {
      const drift = event.timeStamp - pointer.ts > 95 ? 0 : clamp(pointer.velocity * 65 / stepHeight(), -2, 2)
      move(target + drift)
    }
    pointer = undefined
  }
  wheel.addEventListener('pointerup', endDrag)
  wheel.addEventListener('pointercancel', endDrag)
  function onKey(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return false
    const cursor = selected ? sessionCursor : projectCursor
    switch (event.key) {
      case 'ArrowDown': move(cursor + 1); break
      case 'ArrowUp': move(cursor - 1); break
      case 'Home': move(0); break
      case 'End': move(Infinity); break
      case 'Escape':
      case 'ArrowLeft':
        if (selected) selectProject(selected)
        else { closeDrawer(); history.focus() }
        break
      case 'ArrowRight':
      case 'Enter':
      case ' ':
        if (event.target === manage && event.key !== 'ArrowRight') return false
        if (selected) choose(sessions[cursor]?.key)
        else if (projects[cursor]) selectProject(projects[cursor].key)
        break
      default: return false
    }
    event.preventDefault()
    event.stopPropagation()
    return true
  }

  new ResizeObserver(layout).observe(wheel)
  function open(frame) {
    sidebar = frame.querySelector('[data-slot="sidebar"]')
    if (!sidebar) return
    html.setAttribute('data-sn-wheel', '')
    wheel.inert = false
    wheel.focus({ preventScroll: true })
    observer.observe(sidebar, { subtree: true, childList: true, characterData: true })
    readTree()
  }
  function close() {
    if (!isOpen()) return
    observer.disconnect()
    wheel.inert = true
    html.removeAttribute('data-sn-wheel')
    wheel.removeAttribute('data-expanded')
    wheel.removeAttribute('data-scrolling')
    cancelAnimationFrame(animation)
    animation = undefined
    selected = undefined
    seekingEnd = false
    pointer = undefined
    ignoreClick = false
    projects = []
    sessions = []
  }
  return { open, close, isOpen, onKey }
}
