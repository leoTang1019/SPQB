import { build } from 'esbuild'
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// 构建脚本与生成物统一使用 UTF-8。art/ 是只读源素材目录，本脚本不生成、不覆写。
const root = fileURLToPath(new URL('..', import.meta.url))
process.chdir(root)

const TITLE = '水泊奇兵 · 梁山画卷'
const ARIA_LABEL = '水泊奇兵 横版带兵游戏'
const audioNames = [
  'harbor.mp3',
  'march.mp3',
  'strike.wav',
  'parry.wav',
  'tap.wav',
  'hire.wav',
  'summon.wav',
  'guard.wav',
  'star.wav',
  'skill.wav',
  'burst.wav',
  'win.wav',
  'lose.wav',
]
const imageNames = ['plate0.jpg', 'plate1.jpg', 'title.png']
const artNames = [...audioNames, ...imageNames]

if (
  audioNames.length !== 13 ||
  imageNames.length !== 3 ||
  new Set(artNames).size !== artNames.length
) {
  throw new Error('资源清单无效：应为 13 项音频和 3 项图像且无重复')
}

function mimeFor(name) {
  if (name.endsWith('.jpg')) return 'image/jpeg'
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.mp3')) return 'audio/mpeg'
  if (name.endsWith('.wav')) return 'audio/wav'
  throw new Error(`不支持的素材类型: ${name}`)
}

mkdirSync('wechat/art', { recursive: true })
const artBytes = new Map()
const lib = {}
for (const name of artNames) {
  const source = `art/${name}`
  const info = lstatSync(source)
  if (!info.isFile()) throw new Error(`素材不是普通文件: ${source}`)
  const bytes = readFileSync(source)
  if (bytes.length === 0) throw new Error(`素材为空: ${source}`)
  artBytes.set(name, bytes)
  lib[name] = `data:${mimeFor(name)};base64,${bytes.toString('base64')}`
}

const target = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2018',
  legalComments: 'none',
  charset: 'utf8',
  minify: true,
  write: false,
}
const [wechatBuild, webBuild] = await Promise.all([
  build({ ...target, define: { WEB: 'false', LIB: '{}' } }),
  build({ ...target, define: { WEB: 'true', LIB: 'window.__art' } }),
])
const wechatBundle = wechatBuild.outputFiles?.[0]?.text
const webBundle = webBuild.outputFiles?.[0]?.text
if (!wechatBundle || !webBundle) throw new Error('esbuild 未返回完整构建结果')

for (const [label, bundle] of [
  ['微信', wechatBundle],
  ['Web', webBundle],
]) {
  if (bundle.includes('\uFFFD')) throw new Error(`${label} 脚本包含替换字符 U+FFFD`)
  if (/<\/script|<!--/i.test(bundle)) throw new Error(`${label} 脚本不能安全内嵌到 HTML`)
}

const artJSON = JSON.stringify(lib).replace(/</g, '\\u003c')
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>${TITLE}</title><style>body{margin:0;background:#10282e;overflow:hidden}canvas{display:block;width:100vw;height:100vh;touch-action:none;user-select:none;-webkit-touch-callout:none}</style></head><body><canvas aria-label="${ARIA_LABEL}"></canvas><script>window.__art=${artJSON};${webBundle}</script></body></html>`
if (
  html.includes('\uFFFD') ||
  !html.includes(`<title>${TITLE}</title>`) ||
  !html.includes(`aria-label="${ARIA_LABEL}"`)
) {
  throw new Error('生成的 index.html 文本校验失败')
}

// art/ 始终只读；wechat/art/ 仅在字节变化时更新，避免无意义覆盖。
for (const [name, bytes] of artBytes) {
  const destination = `wechat/art/${name}`
  let existing = null
  try {
    existing = readFileSync(destination)
  } catch {}
  if (!existing || !existing.equals(bytes)) writeFileSync(destination, bytes)
}
writeFileSync('wechat/game.js', wechatBundle, 'utf8')
writeFileSync('index.html', html, 'utf8')

const htmlKiB = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)
const wechatKiB = (Buffer.byteLength(wechatBundle, 'utf8') / 1024).toFixed(1)
console.log(
  `Web ${htmlKiB} KiB（${artNames.length} 项素材），微信 game.js ${wechatKiB} KiB（${audioNames.length} 项音频 + ${imageNames.length} 项图像）`,
)
