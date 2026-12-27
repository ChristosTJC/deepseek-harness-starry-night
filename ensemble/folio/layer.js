// 金色书签与项目、历史共用扇轮的纵坐标。只跟踪位置，不读取标题或改变输入事件。
(() => {
  const wheel = document.querySelector('#sn-wheel')
  const projects = wheel.querySelector('.sn-projects')
  const list = wheel.querySelector('.sn-log')
  const radius = 465
  const edge = 14
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.id = 'folio-arc'
  svg.setAttribute('viewBox', '0 -276 84 552')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `
    <defs>
      <linearGradient id="folio-wire" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="#abcfff" stop-opacity="0"/>
        <stop offset=".16" stop-color="#bedbff" stop-opacity=".52"/>
        <stop offset=".49" stop-color="#adc9f3" stop-opacity=".42"/>
        <stop offset=".84" stop-color="#bedbff" stop-opacity=".52"/>
        <stop offset="1" stop-color="#abcfff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path class="folio-wire" fill="none" stroke="url(#folio-wire)" stroke-width="1" pathLength="1"/>
    <g class="folio-index" style="transform-origin:${edge + radius}px 0">
      <g transform="translate(${edge} 0)">
        <path fill="#ffde91" d="M.94 -28 Q.1 -9 1.02 0 Q.1 9 .94 28 Q-1.95 0 .94 -28"/>
        <path fill="#ffe4a0" stroke="#142043" stroke-width="1.25" paint-order="stroke"
              d="M0 -7 Q.6 -.94 4.2 0 Q.6 .94 0 7 Q-.6 .94 -4.2 0 Q-.6 -.94 0 -7"/>
      </g>
    </g>`
  wheel.prepend(svg)

  const wire = svg.querySelector('.folio-wire')
  const index = svg.querySelector('.folio-index')
  const size = (el, name) => parseFloat(el.style.getPropertyValue('--sn-' + name))
  let height = wheel.getBoundingClientRect().height
  let lastSpan = 0

  function align() {
    if (wheel.inert || !height) return
    const current = projects.querySelector('[data-sn-current]')
    svg.style.visibility = current ? '' : 'hidden'
    if (!current) return
    const unit = height / 552
    const heading = size(wheel, 'heading')
    let y = size(current, 'offset') + heading / 2
    // 项目间隔 60；在两端多留 40 给渐隐的弧梢。
    let span = 40 + 30 * (Math.min(6, projects.childElementCount) - 1)
    if (wheel.hasAttribute('data-expanded')) {
      const step = size(wheel, 'step')
      const gutter = size(wheel, 'gutter')
      const top = size(wheel, 'drawer-y')
      const drawerHeight = size(wheel, 'drawer-height')
      span = drawerHeight / (2 * unit) + (projects.childElementCount > 1 ? 78 : 24)
      y = top + heading + step / 2
      const row = list.querySelector('[data-sn-current]')
      if (row) {
        const offset = new DOMMatrixReadOnly(row.style.transform).m42
        const first = y + step + gutter
        // 快速翻页时目标行还在裁口外，先停在最近的可见行。
        const last = top + drawerHeight - gutter - step / 2
        y = Math.max(first, Math.min(last, first + offset))
      }
    }
    if (span !== lastSpan) {
      const x = edge + radius - Math.sqrt(radius ** 2 - span ** 2)
      wire.setAttribute('d', `M${x} ${-span}A${radius} ${radius} 0 0 0 ${x} ${span}`)
      lastSpan = span
    }
    // 弧心在右边。按相同的 y 定位，沿圆周运动，不在两项间抄直线。
    const angle = -Math.asin(y / (radius * unit))
    index.style.setProperty('--folio-angle', angle + 'rad')
  }

  new ResizeObserver(([entry]) => {
    height = entry.contentRect.height
    align()
  }).observe(wheel)
  const observer = new MutationObserver(align)
  const watch = { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'data-sn-current'] }
  observer.observe(projects, watch)
  observer.observe(list, watch)
  observer.observe(wheel, { attributes: true, attributeFilter: ['data-expanded', 'inert'] })
  align()
})()
