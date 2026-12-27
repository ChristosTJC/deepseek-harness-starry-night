// 仅供 Windows 桌面宿主使用。窗口属于启动当前插件进程的 DSH；网页不能传递句柄或进程号。
import { createRequire } from 'node:module'

function windows() {
  const koffi = createRequire(process.argv[1])('koffi')
  const user = koffi.load('user32.dll')
  const gdi = koffi.load('gdi32.dll')
  const foreground = user.func('intptr_t __stdcall GetForegroundWindow()')
  const owner = user.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t, void *)')
  const windowRect = user.func('int __stdcall GetWindowRect(intptr_t, void *)')
  const clientRect = user.func('int __stdcall GetClientRect(intptr_t, void *)')
  const clientOrigin = user.func('int __stdcall ClientToScreen(intptr_t, void *)')
  const dpiContext = user.func('intptr_t __stdcall SetThreadDpiAwarenessContext(intptr_t)')
  const style = user.func('int __stdcall GetWindowLongW(intptr_t, int)')
  const position = user.func('int __stdcall SetWindowPos(intptr_t, intptr_t, int, int, int, int, uint32_t)')
  const region = user.func('int __stdcall GetWindowRgn(intptr_t, intptr_t)')
  const setRegion = user.func('int __stdcall SetWindowRgn(intptr_t, intptr_t, int)')
  const ellipse = gdi.func('intptr_t __stdcall CreateEllipticRgn(int, int, int, int)')
  const release = gdi.func('int __stdcall DeleteObject(intptr_t)')

  function belongsToHarness(hwnd) {
    const pid = new Uint32Array(1)
    return hwnd && owner(hwnd, pid) && pid[0] === process.ppid
  }

  // 只改变置顶状态，保留原窗口的大小、位置、最大化状态和焦点。
  function pin(hwnd, above) {
    const flags = 0x0001 | 0x0002 | 0x0010 | 0x0200 // NOSIZE | NOMOVE | NOACTIVATE | NOOWNERZORDER
    return position(hwnd, above ? -1 : -2, 0, 0, 0, 0, flags)
  }

  function capture() {
    const hwnd = foreground()
    if (!belongsToHarness(hwnd)) throw Error('请在 Harness 窗口内收起星夜')
    const saved = ellipse(0, 0, 1, 1)
    if (!saved) throw Error('无法保存窗口轮廓')
    const hasRegion = region(hwnd, saved) !== 0
    if (!hasRegion) release(saved)
    const wasPinned = (style(hwnd, -20) & 0x0008) !== 0
    if (!wasPinned) pin(hwnd, true)
    return { hwnd, original: hasRegion ? saved : 0, wasPinned }
  }

  function restore({ hwnd, original, wasPinned }) {
    const valid = belongsToHarness(hwnd)
    if (!valid || !setRegion(hwnd, original, 1)) {
      if (original) release(original)
      if (valid) setRegion(hwnd, 0, 1)
    }
    if (valid && !wasPinned) pin(hwnd, false)
  }

  function clip({ hwnd }, [x, y, width, height]) {
    if (!belongsToHarness(hwnd)) throw Error('工作台窗口已改变')
    // 画卷按网页像素定位；窗口区域以含边框的物理左上角为原点。
    const previous = dpiContext(-4) // PER_MONITOR_AWARE_V2，仅限当前同步调用
    try {
      const outer = new Int32Array(4)
      const client = new Int32Array(4)
      const origin = new Int32Array(2)
      if (!windowRect(hwnd, outer) || !clientRect(hwnd, client) || !clientOrigin(hwnd, origin)) {
        throw Error('无法读取工作台尺寸')
      }
      const scale = client[2] / width
      if (scale < .25 || scale > 8 || Math.abs(client[3] - height * scale) > 8) {
        throw Error('工作台尺寸与画卷不符')
      }
      const cx = Math.round(origin[0] - outer[0] + x * scale)
      const cy = Math.round(origin[1] - outer[1] + y * scale)
      const r = Math.round(42 * scale)
      const shape = ellipse(cx - r, cy - r, cx + r, cy + r)
      // 成功后区域由系统接管。圆外既不绘制，也不会拦截桌面点击。
      if (!shape || !setRegion(hwnd, shape, 1)) {
        if (shape) release(shape)
        throw Error('无法收起工作台窗口')
      }
    } finally {
      if (previous) dpiContext(previous)
    }
  }
  return { capture, clip, restore }
}

export function registerStarWindow(ctx) {
  if (process.platform !== 'win32' || !process.connected ||
      !/[\\/]@deepseek-ai[\\/]dsh-desktop-host[\\/]lib[\\/]index\.js$/i.test(process.argv[1])) return
  let api
  let active

  function restore() {
    if (!active) return
    const { state, response, pulse } = active
    active = undefined
    clearInterval(pulse)
    api.restore(state)
    response.end()
  }

  function handle(req, res) {
    const action = req.headers['x-star-window']
    if (req.method !== 'POST' || !['fold', 'move', 'expand'].includes(action)) {
      res.writeHead(400).end()
      return
    }
    if (action === 'expand') {
      restore()
      res.writeHead(204).end()
      return
    }
    const point = String(req.headers['x-star-position']).split(',').map(Number)
    const [x, y, w, h] = point
    if (point.length !== 4 || !point.every(Number.isFinite) ||
        x < 41 || y < 41 || x > w - 41 || y > h - 41) {
      res.writeHead(400).end()
      return
    }
    if ((action === 'move') !== Boolean(active)) {
      res.writeHead(409).end()
      return
    }
    try {
      if (active) {
        api.clip(active.state, point)
        res.writeHead(204).end()
        return
      }
      api ??= windows()
      active = { state: api.capture(), response: res }
      api.clip(active.state, point)
      // 让收起状态和当前页面的连接同寿命。刷新、断开或卸载都要归还完整窗口。
      res.once('close', () => {
        if (active?.response === res) restore()
      })
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
      res.write(': folded\n\n')
      active.pulse = setInterval(() => res.write(': active\n\n'), 30000)
    } catch (error) {
      console.warn('星夜收起失败', error)
      res.writeHead(503)
      restore()
      if (!res.writableEnded) res.end()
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
