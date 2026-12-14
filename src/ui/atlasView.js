import {atlasPoint,drawMap} from './map.js'

export function createAtlasView({$,open,btn,row,header}){
  function show(state,select){
    open('map',header('SHENZHEN BAY','深圳湾地图')+
      '<canvas width="1040" height="1400" id="atlas"></canvas><p>点设施或市民查看详情，点道路设置导航。粉色圆点是唱片。</p>'+
      row(btn('menu','返回菜单'),btn('resume','继续',true)))
    const el=$('atlas')
    drawMap(el,state,true)
    el.onclick=e=>select(atlasPoint(el,e.clientX,e.clientY))
  }
  function confirmRoute(name,go){
    open('route',header('NAVIGATION','结束当前挑战？')+
      '<p>前往'+name+'会退出本次任务，已获得的奖金和纪录将保留。</p>'+
      row(btn('map','返回地图'),btn('guide','开始导航',true)))
    $('panel').querySelector('[data-act=guide]').onclick=go
  }
  return {show,confirmRoute}
}
