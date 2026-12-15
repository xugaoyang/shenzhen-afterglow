// Keep storage validation out of rendering and the wallet rules.
// Fields from future versions pass through without erasing unrelated progress.
import {restoreGarage} from './garage.js'
import {restoreEncore} from './encore.js'
import {paints,tokens,jobs} from './game.js'
import {kits,loadCareer,ranks,paintLock} from './career.js'
import {restoreCity,weatherOrder} from './neighborhood.js'

const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const inRange=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
const indices=(xs,n)=>[...new Set(Array.isArray(xs)?xs.filter(x=>inRange(x,n)):[])]
const fields=(m,test)=>Object.fromEntries(Object.entries(record(m)?m:{}).filter(([,v])=>test(v)))
const trace=xs=>Array.isArray(xs)&&xs.every(row=>Array.isArray(row)&&row.length===4&&row.every(Number.isFinite))
export function restoreProfile(input){
  const clean=record(input)?{...input}:{}
  for(const key of ['credits','spent','streetCount']){
    if(!Number.isFinite(clean[key])||clean[key]<0)clean[key]=0
  }
  clean.records=fields(clean.records,v=>Number.isFinite(v)&&v>=0)
  const s=restoreCity(loadCareer(clean))
  if(!inRange(s.paint,paints.length))s.paint=0
  if(!inRange(s.kit,kits.length))s.kit=0
  if(!inRange(s.sound,3))s.sound=1
  s.stamps=[...new Set((Array.isArray(s.stamps)?s.stamps:[]).filter(k=>['chimes','gulls','scope'].includes(k)))]
  s.wingLights=weatherOrder.filter(k=>Array.isArray(s.wingLights)&&s.wingLights.includes(k))
  s.paceBest=Number.isInteger(s.paceBest)&&s.paceBest>=60&&s.paceBest<=100?s.paceBest:0
  s.paceRush=s.paceBest&&Number.isInteger(s.paceRush)&&s.paceRush>=60&&s.paceRush<=100?s.paceRush:0
  if(s.paint>=6&&paintLock(s,s.paint))s.paint=0
  s.collected=indices(s.collected,tokens.length)
  s.legacyPaints=indices(s.legacyPaints,paints.length)
  s.grades=Object.fromEntries(Object.entries(fields(s.grades,v=>inRange(v,ranks.length)))
    .filter(([k])=>inRange(Number(k),jobs.length)&&String(Number(k))===k))
  s.traces=fields(s.traces,trace)
  restoreGarage(s)
  restoreEncore(s)
  return s
}
