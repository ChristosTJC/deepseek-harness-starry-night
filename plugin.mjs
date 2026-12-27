import { readFileSync } from 'node:fs'
import { renderSky } from './render.mjs'
import { registerStarWindow } from './window.mjs'

export const name = 'harness-depth-star-theme'
export const inject = ['webServer']

export function apply(ctx) {
  registerStarWindow(ctx)
  for (const [path, source] of [
    ['/harness-depth/theme.js', './theme.js'],
    ['/harness-depth/wheel.js', './wheel.js'],
    ['/harness-depth/sky.js', null],
    ['/harness-depth/theme.css', './theme.css'],
    ['/harness-depth/wheel.css', './wheel.css'],
  ]) {
    const data = source ? readFileSync(new URL(source, import.meta.url)) : renderSky()
    const type = path.endsWith('.css') ? 'text/css' : 'text/javascript'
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
    table.push(
      { kind: 'html', placement: 'head', html: '<link rel="stylesheet" href="/harness-depth/theme.css">' },
      { kind: 'html', placement: 'head', html: '<link rel="stylesheet" href="/harness-depth/wheel.css">' },
      { kind: 'script-src', placement: 'body', src: '/harness-depth/wheel.js' },
      { kind: 'script-src', placement: 'body', src: '/harness-depth/theme.js' },
    )
  })
}
