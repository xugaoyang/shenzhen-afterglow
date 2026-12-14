// The only image source is this frame. Keep the entire viewport, including
// portrait compositions. All lettering goes on a separate paper margin.
export function makePostcard(screen,area,light){
  const card=document.createElement('canvas')
  const {width:w,height:h}=screen
  const unit=w/1000,edge=Math.round(19*unit)
  card.width=w+2*edge;card.height=h+edge+Math.round(107*unit)
  const ctx=card.getContext('2d')
  ctx.fillStyle='#fffaf0'
  ctx.fillRect(0,0,card.width,card.height)
  ctx.drawImage(screen,edge,edge)
  ctx.translate(edge,h+edge)
  ctx.scale(unit,unit)
  ctx.fillStyle='#14364b'
  ctx.font='bold 36px "PingFang SC","Noto Sans CJK SC",sans-serif'
  ctx.fillText(area,7,53,480)
  ctx.fillStyle='#396473'
  ctx.font='600 17px Arial,sans-serif'
  ctx.fillText('S H E N Z H E N    /    A F T E R G L O W',9,83)
  ctx.textAlign='right'
  ctx.font='bold 25px "PingFang SC","Noto Sans CJK SC",sans-serif'
  ctx.fillText('鹏城余晖  ·  '+light,900,52)
  ctx.font='500 16px Arial,sans-serif'
  ctx.fillText('POSTCARD    FROM    THE    BAY',900,80)
  ctx.translate(956,55)
  ctx.rotate(-.12)
  ctx.strokeStyle=ctx.fillStyle='#d75d40'
  ctx.lineWidth=3
  ctx.beginPath();ctx.arc(0,0,34,0,Math.PI*2);ctx.stroke()
  ctx.beginPath();ctx.arc(0,-5,13,Math.PI,2*Math.PI);ctx.fill()
  for(let i=-1;i<=1;i++){
    ctx.beginPath();ctx.moveTo(-22,7+i*7)
    ctx.bezierCurveTo(-4,-2+i*7,4,15+i*7,22,6+i*7)
    ctx.stroke()
  }
  return card.toDataURL('image/jpeg',.96)
}
