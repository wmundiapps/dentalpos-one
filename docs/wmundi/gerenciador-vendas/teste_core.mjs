import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict'
const h=readFileSync(new URL('./src/index.html',import.meta.url),'utf8');const core=h.match(/<script id="core">([\s\S]*?)<\/script>/)[1]
const c={};vm.runInNewContext(core+';this.f={statsVendedor,funilStats,mover,geral,hojeStr,mesDe,DIA,probDe}',c);const f=c.f
const agora=new Date(2026,11,15,12).getTime(),D=f.DIA
const v={id:'v1',nome:'A',meta:10000,comissao:5}
const mk=(id,etapa,valor,extra={})=>({id,vendedorId:'v1',etapa,valor,criadoEm:agora-30*D,atualizadoEm:agora-1*D,fechadoEm:null,hist:[{etapa:'novo',em:agora-30*D}],...extra})
const deals=[mk('1','novo',1000),mk('2','proposta',4000),mk('3','negociacao',2000,{atualizadoEm:agora-10*D,proxAcao:'2026-12-10'}),
 mk('4','ganho',6000,{fechadoEm:agora-2*D,criadoEm:agora-12*D}),mk('5','ganho',2000,{fechadoEm:agora-40*D,criadoEm:agora-60*D}),mk('6','perdido',3000,{fechadoEm:agora-5*D,hist:[{etapa:'novo',em:1},{etapa:'contato',em:2}]}),
 {...mk('7','ganho',9999),vendedorId:'v2',fechadoEm:agora-1*D}]
const s=f.statsVendedor(deals,v,agora,7)
assert.equal(s.abertos,3);assert.equal(s.valorFunil,7000)
assert.equal(s.previsao,1000*.10+4000*.50+2000*.75)               // 3600
assert.equal(s.valorMes,6000);assert.equal(s.metaPct,.6);assert.equal(s.comissao,300)
assert.equal(s.ganhos,2);assert.equal(s.perdidos,1);assert.ok(Math.abs(s.conversao-2/3)<1e-9)
assert.equal(s.ticket,4000);assert.equal(s.ciclo,(10+20)/2)
assert.equal(s.parados,1);assert.equal(s.atrasados,1)
const fu=f.funilStats(deals.slice(0,6).map(d=>({...d})))
assert.equal(fu[0].alcancou,6);assert.ok(fu[1].alcancou>=1)
const d=mk('x','novo',1);f.mover(d,'proposta',agora);assert.equal(d.etapa,'proposta');assert.equal(d.hist.length,2)
f.mover(d,'ganho',agora);assert.equal(d.fechadoEm,agora);f.mover(d,'negociacao',agora);assert.equal(d.fechadoEm,null)
const g=f.geral(deals,agora,7);assert.equal(g.abertos,3+0);assert.equal(g.valorMes,6000+9999)
console.log('core ok')
