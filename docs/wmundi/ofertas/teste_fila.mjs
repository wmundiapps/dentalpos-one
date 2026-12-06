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
console.log('demos', (await p.$$('.sim')).length, 'grupos', await p.$$eval('.grupo', (x) => x.map((e) => e.textContent)))
const genericos = await p.$$eval('.pc', (cs) => cs.filter((c) => c.querySelector('.sim li span')?.textContent.includes('Item de exemplo')).map((c) => c.dataset.nome))
console.log('sem demo própria:', genericos)
const primeiro = await p.$('.pc .sim')
await (await p.$('.pc:has(.sim)')).scrollIntoViewIfNeeded()
const antes = await p.$eval('.pc .sim .kp div:nth-child(3) b', (e) => e.textContent)
await p.click('.pc .sim li button[data-ok="0"]')
await p.click('.pc .sim .add')
const depois = await p.$eval('.pc .sim .kp div:nth-child(3) b', (e) => e.textContent)
console.log('concluídos antes/depois', antes, depois, 'itens', await p.$eval('.pc .sim .kp div:nth-child(1) b', (e) => e.textContent))
await p.fill('#buscaProd', 'ponto')
console.log('busca ponto -> visíveis', await p.$$eval('.pc:not(.oculto)', (x) => x.length))
await p.screenshot({ path: '/tmp/fila2.png' })
console.log('erros', er)
await b.close()
