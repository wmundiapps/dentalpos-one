import { createRequire } from 'node:module'
const r = createRequire(import.meta.url)
let ch
try { ({ chromium: ch } = r('playwright')) } catch { ({ chromium: ch } = r('/opt/node-tools/node_modules/playwright')) }
const b = await ch.launch({ executablePath: '/opt/pw-browsers/chromium' })
const p = await b.newPage({ viewport: { width: 1280, height: 900 } })
const er = []
p.on('pageerror', (e) => er.push(e.message))
const base = '/home/user/dentalpos-one/docs/wmundi/site-novo/'
await p.goto('file://' + base + 'index.html')
await p.addStyleTag({ path: base + 'assets/wmundi.css' })
await p.addStyleTag({ path: base + 'assets/portfolio.css' })
await p.addScriptTag({ path: base + 'assets/portfolio.js' })
console.log('simulações', (await p.$$('.sim')).length, 'erros', er)
await p.click('.sim .tabs button[data-i="1"]')
await (await p.$('.pgrid')).scrollIntoViewIfNeeded()
await p.screenshot({ path: '/tmp/fila.png' })
await b.close()
