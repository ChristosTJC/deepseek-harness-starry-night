import { readFileSync } from 'node:fs'

const asset = name => new URL('./runtime/' + name, import.meta.url)
const text = name => readFileSync(asset(name), 'utf8')
function image(name) {
  const type = name.endsWith('.svg') ? 'svg+xml' : 'png'
  return 'data:image/' + type + ';base64,' + readFileSync(asset(name)).toString('base64')
}

// 启用主题时组装一次画卷。浏览器只向 Harness 取脚本，不从外部下载素材。
export function renderSky() {
  const material = {
    growth: image('growth.png'),
    stream: image('stream.png'),
    night: image('nocturne.png'),
    arc: image('crescent.png'),
    orbit: image('halo.svg'),
  }
  return [
    ";(()=>{'use strict';",
    'const RIG=' + text('motion.json').trim() + ';',
    'const whaleMark=' + JSON.stringify(readFileSync(new URL('./icon.svg', import.meta.url), 'utf8')) + ';',
    'const material=' + JSON.stringify(material) + ';',
    'const vertex=' + JSON.stringify(text('plane.glsl')) + ';',
    'const fragment=' + JSON.stringify(text('pigment.glsl')) + ';',
    ...['paint.js', 'comets.js', 'jewel.js', 'air.js', 'mount.js'].map(text),
    '})();',
  ].join('\n')
}