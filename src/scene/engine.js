import {WebGLRenderer} from 'three'
import {softwareRenderer} from './software/software.js'
import {playcanvasRenderer} from './playcanvas/renderer.js'

export function engineChoice(search,read){
  const parse=id=>['auto','three','playcanvas'].includes(id)?id:null
  const override=parse(new URLSearchParams(search).get('engine'))
  if(override)return override
  try{return parse(read('afterglow-engine-v1'))??'auto'}
  catch{return 'auto'}
}

export function createRenderer(canvas,gl,choice){
  if(!gl)return softwareRenderer(canvas)
  if(choice==='three')return new WebGLRenderer({canvas,context:gl,antialias:true})
  try{return playcanvasRenderer(canvas,gl)}
  catch(error){throw engineError(error)}
}

// Retry only before play begins. A fresh WebGL context avoids leaking the
// failed renderer's state. The URL override makes a retry loop impossible.
export function engineError(error){
  return Object.assign(new Error('PlayCanvas 初始化失败',{cause:error}),{retryThree:true})
}
