import { readFileSync } from 'node:fs'

export const name = 'star-night-ensemble'
export const inject = ['webServer']
const layers = ['lapis', 'filament', 'aerial', 'vellum', 'folio', 'eclipse']

function startOnce(install) {
  const root = document.documentElement
  const observer = new MutationObserver(start)
  function start() {
    if (!root.hasAttribute('data-sn-loaded')) return
    observer.disconnect()
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/harness-depth/preview.css'
    link.addEventListener('load', install, { once: true })
    document.head.append(link)
  }
  observer.observe(root, { attributes: true, attributeFilter: ['data-sn-loaded'] })
  start()
}

export function apply(ctx) {
  const sheets = []
  const scripts = []
  for (const key of layers) {
    const css = new URL('./ensemble/' + key + '/layer.css', import.meta.url)
    const js = new URL('./ensemble/' + key + '/layer.js', import.meta.url)
    sheets.push(readFileSync(css, 'utf8'))
    scripts.push(readFileSync(js, 'utf8'))
  }
  const stylePath = '/harness-depth/preview.css'
  const scriptPath = '/harness-depth/preview.js'
  const script = '(' + startOnce + ')(() => {\n' + scripts.join('\n;\n') + '\n})'
  for (const [path, type, data] of [
    [stylePath, 'text/css', sheets.join('\n')],
    [scriptPath, 'text/javascript', script],
  ]) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path,
      resource: () => new Response(data, {
        headers: {
          'Content-Type': type + '; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }),
    }))
  }
  ctx.on('webserver/index-inject', table => {
    table.push({ kind: 'script-src', placement: 'body', src: scriptPath })
  })
}
