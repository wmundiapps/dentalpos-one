import { createRequire } from 'node:module'
const r = createRequire(import.meta.url)
let ch
try { ({ chromium: ch } = r('playwright')) } catch { ({ chromium: ch } = r('/opt/node-tools/node_modules/playwright')) }
const b = await ch.launch({ executablePath: '/opt/pw-browsers/chromium' })
const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
const er = []
p.on('pageerror', (e) => er.push(e.message))
const base = '/home/user/dentalpos-one/docs/wmundi/site-novo/'
await p.goto('file://' + base + 'index.html')
await p.addStyleTag({ path: base + 'assets/wmundi.css' })
await p.addStyleTag({ path: base + 'assets/portfolio.css' })
await p.addScriptTag({ path: base + 'assets/portfolio.js' })
await p.evaluate(() => { location.hash = '#demo-completodonto' })
await p.waitForTimeout(200)
console.log('aberto', await p.$eval('.demo-ov', (e) => !e.hidden), await p.$eval('.demo-tit', (e) => e.textContent))
await p.click('.demo-ov .sim li button[data-ok="0"]')
await p.screenshot({ path: '/tmp/demo-tela.png' })
await p.click('.demo-bar.base .demo-volta')
await p.waitForTimeout(200)
console.log('depois de voltar, fechado:', await p.$eval('.demo-ov', (e) => e.hidden), 'hash:', await p.evaluate(() => location.hash))
console.log('erros', er)
await b.close()
