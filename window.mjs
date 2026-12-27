// 仅在官方 Windows 桌面宿主里创建一颗无边框的浮星。主窗口始终是当前宿主的父进程窗口。
import { createRequire } from 'node:module'

function windows() {
  const koffi = createRequire(process.argv[1])('koffi')
  const user = koffi.load('user32.dll')
  const gdi = koffi.load('gdi32.dll')
  const foreground = user.func('intptr_t __stdcall GetForegroundWindow()')
  const activate = user.func('int __stdcall SetForegroundWindow(intptr_t)')
  const owner = user.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t, void *)')
  const clientRect = user.func('int __stdcall GetClientRect(intptr_t, void *)')
  const clientOrigin = user.func('int __stdcall ClientToScreen(intptr_t, void *)')
  const dpiContext = user.func('intptr_t __stdcall SetThreadDpiAwarenessContext(intptr_t)')
  const iconic = user.func('int __stdcall IsIconic(intptr_t)')
  const zoomed = user.func('int __stdcall IsZoomed(intptr_t)')
  const show = user.func('int __stdcall ShowWindowAsync(intptr_t, int)')
  const create = user.func('intptr_t __stdcall CreateWindowExW(uint32_t, str16, str16, uint32_t, int, int, int, int, intptr_t, intptr_t, intptr_t, void *)')
  const destroy = user.func('int __stdcall DestroyWindow(intptr_t)')
  const exists = user.func('int __stdcall IsWindow(intptr_t)')
  const position = user.func('int __stdcall SetWindowPos(intptr_t, intptr_t, int, int, int, int, uint32_t)')
  const layer = user.func('int __stdcall UpdateLayeredWindow(intptr_t, intptr_t, void *, void *, intptr_t, void *, uint32_t, void *, uint32_t)')
  const capture = user.func('intptr_t __stdcall SetCapture(intptr_t)')
  const release = user.func('int __stdcall ReleaseCapture()')
  const peek = user.func('int __stdcall PeekMessageW(void *, intptr_t, uint32_t, uint32_t, uint32_t)')
  const dispatch = user.func('intptr_t __stdcall DispatchMessageW(void *)')
  const dcFor = gdi.func('intptr_t __stdcall CreateCompatibleDC(intptr_t)')
  const deleteDC = gdi.func('int __stdcall DeleteDC(intptr_t)')
  const dib = gdi.func('intptr_t __stdcall CreateDIBSection(intptr_t, void *, uint32_t, _Out_ void **, intptr_t, uint32_t)')
  const select = gdi.func('intptr_t __stdcall SelectObject(intptr_t, intptr_t)')
  const free = gdi.func('int __stdcall DeleteObject(intptr_t)')

  function owns(hwnd) {
    const pid = new Uint32Array(1)
    return hwnd && owner(hwnd, pid) && pid[0] === process.ppid
  }

  function physical(fn) {
    const previous = dpiContext(-4) // PER_MONITOR_AWARE_V2，仅限同步调用
    try { return fn() }
    finally { if (previous) dpiContext(previous) }
  }

  // 位图是插件自己的星徽，按屏幕像素绘制。0 透明度的像素不拦截鼠标。
  function draw(star, left, top, size, pixels) {
    const header = new Int32Array([40, size, -size, 1 | (32 << 16), 0, 0, 0, 0, 0, 0])
    const bits = [null]
    const dc = dcFor(0)
    if (!dc) throw Error('无法创建星徽画布')
    const bitmap = dib(dc, header, 0, bits, 0, 0)
    let old
    try {
      if (!bitmap || !bits[0]) throw Error('无法创建星徽位图')
      koffi.encode(bits[0], 'uint8_t', pixels, pixels.length)
      old = select(dc, bitmap)
      const destination = new Int32Array([left, top])
      const dimensions = new Int32Array([size, size])
      const source = new Int32Array(2)
      const blend = new Uint8Array([0, 0, 255, 1]) // AC_SRC_OVER / AC_SRC_ALPHA
      if (!old || !layer(star, 0, destination, dimensions, dc, source, 0, blend, 2)) {
        throw Error('无法显示透明星徽')
      }
    } finally {
      if (old) select(dc, old)
      if (bitmap) free(bitmap)
      deleteDC(dc)
    }
  }

  function createStar(left, top, size, pixels) {
    // LAYERED | TOOLWINDOW | TOPMOST；不能把浮星设为主窗口的子窗口，否则最小化时它也会消失。
    const flags = 0x80000 | 0x80 | 8
    const star = create(flags, 'STATIC', '星夜 · 返回 DeepSeek Harness', 0x80000100,
      left, top, size, size, 0, 0, 0, null) // POPUP | SS_NOTIFY
    if (!star) throw Error('无法创建星夜浮窗')
    try {
      draw(star, left, top, size, pixels)
      if (!position(star, -1, left, top, size, size, 0x0040)) throw Error('无法显示星夜浮窗')
      return star
    } catch (error) {
      destroy(star)
      throw error
    }
  }

  function fold([x, y, width, height, size], pixels, finish) {
    const main = foreground()
    if (!owns(main)) throw Error('收起时 Harness 已失去焦点')
    const maximized = zoomed(main)
    const client = new Int32Array(4)
    const origin = new Int32Array(2)
    if (!clientRect(main, client) || !clientOrigin(main, origin)) throw Error('无法定位 Harness')
    const scale = client[2] / width
    if (Math.abs(client[3] - height * scale) > 8 || Math.abs(size - 60 * scale) > 2) {
      throw Error('收起时窗口尺寸已改变')
    }
    let left = Math.round(origin[0] + x * scale - size / 2)
    let top = Math.round(origin[1] + y * scale - size / 2)
    const star = createStar(left, top, size, pixels)
    if (!show(main, 6)) {
      destroy(star)
      throw Error('无法最小化 Harness')
    }
    activate(star)

    // 只处理这颗星的消息，按屏幕坐标拖动，不再受原窗口的边界限制。
    const message = Buffer.alloc(48)
    const x64 = koffi.sizeof('intptr_t') === 8
    const typeOffset = x64 ? 8 : 4
    const pointOffset = x64 ? 36 : 20
    const deadline = Date.now() + 1800
    let minimized = false
    let drag
    function update() {
      if (!exists(star) || !owns(main)) return finish()
      if (iconic(main)) minimized = true
      else if (minimized || Date.now() > deadline) return finish()
      while (peek(message, star, 0, 0, 1)) {
        const code = message.readUInt32LE(typeOffset)
        const px = message.readInt32LE(pointOffset)
        const py = message.readInt32LE(pointOffset + 4)
        if (code === 0x201) { // WM_LBUTTONDOWN
          capture(star)
          drag = { x: px, y: py, left, top, moved: false }
        } else if (code === 0x200 && drag) { // WM_MOUSEMOVE
          const dx = px - drag.x, dy = py - drag.y
          if (!drag.moved && Math.hypot(dx, dy) < 4 * scale) continue
          drag.moved = true
          left = drag.left + dx
          top = drag.top + dy
          position(star, 0, left, top, 0, 0, 0x0015) // NOSIZE | NOZORDER | NOACTIVATE
        } else if (code === 0x202 && drag) { // WM_LBUTTONUP
          release()
          if (!drag.moved) return finish()
          drag = null
        } else if (code === 0x10 || (code === 0x100 && message.readUInt32LE(2 * typeOffset) === 27)) {
          return finish() // 关闭或 Esc
        } else {
          dispatch(message)
        }
      }
    }
    const pump = setInterval(() => physical(update), 12)
    return () => {
      clearInterval(pump)
      if (drag) release()
      if (owns(main) && iconic(main)) {
        show(main, maximized ? 3 : 9)
        activate(main)
      }
      if (exists(star)) destroy(star)
      return [(left + size / 2 - origin[0]) / scale, (top + size / 2 - origin[1]) / scale]
    }
  }
  return (point, pixels, finish) => physical(() => fold(point, pixels, finish))
}

export function registerStarWindow(ctx) {
  if (process.platform !== 'win32' || !process.connected ||
      !/[\\/]@deepseek-ai[\\/]dsh-desktop-host[\\/]lib[\\/]index\.js$/i.test(process.argv[1])) return
  let fold
  let active

  function restore() {
    if (!active) return
    const { response, pulse, close } = active
    active = undefined
    clearInterval(pulse)
    const origin = close()
    response.end(JSON.stringify(origin))
  }

  async function handle(req, res) {
    const action = req.headers['x-star-window']
    if (req.method !== 'POST' || !['fold', 'expand'].includes(action)) {
      res.writeHead(400).end()
      return
    }
    if (action === 'expand') {
      restore()
      res.writeHead(204).end()
      return
    }
    const point = String(req.headers['x-star-position']).split(',').map(Number)
    const [x, y, w, h, size] = point
    if (point.length !== 5 || !point.every(Number.isFinite) ||
        x < 41 || y < 41 || x > w - 41 || y > h - 41 ||
        !Number.isInteger(size) || size < 32 || size > 512) {
      res.writeHead(400).end()
      return
    }
    const pixels = Buffer.alloc(size * size * 4)
    let offset = 0
    for await (const chunk of req) {
      if (offset + chunk.length > pixels.length) return res.writeHead(413).end()
      offset += chunk.copy(pixels, offset)
    }
    if (offset !== pixels.length) return res.writeHead(400).end()
    if (active) return res.writeHead(409).end()
    try {
      fold ??= windows()
      const close = fold(point, pixels, restore)
      // 由这次请求持有浮窗；页面断开或插件卸载都要归还主窗口。
      res.once('close', () => {
        if (active?.response === res) restore()
      })
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.write(' ')
      const pulse = setInterval(() => res.write(' '), 30000)
      active = { close, response: res, pulse }
    } catch (error) {
      console.warn('星夜收起失败', error)
      res.writeHead(503).end()
    }
  }

  ctx.effect(() => {
    const remove = ctx.webServer.register({ kind: 'exact', path: '/harness-depth/window', handler: handle })
    process.on('exit', restore)
    return () => {
      process.off('exit', restore)
      restore()
      remove()
    }
  })
}
