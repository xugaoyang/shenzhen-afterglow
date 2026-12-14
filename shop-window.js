// Pengcheng's rear wall, sandwich boards and merchandise are drawn at
// different scales. No runtime image fetches or fonts are required.
import * as T from 'three'

const family='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
function painter(c){
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const oval=(x,y,w,h,col,angle=0)=>{
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill()
  }
  const text=(s,x,y,size,max,col='#fff8db',weight=800)=>{
    c.font=weight+' '+size+'px '+family;c.fillStyle=col
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max)
  }
  function grad(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function poly(points,color){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    c.closePath();c.fillStyle=color;c.fill()
  }
  return {rect,oval,text,grad,poly}
}

// Coolers on one side, a warm service counter on the other. The lower
// contrast of this layer separates it from the shelves against the glass.
export function martBackdrop(c,side){
  const {rect,oval,grad,text}=painter(c)
  const paper='#fff4da',ink='#263738',oak='#a05e36'
  rect(0,0,768,384,grad(0,384,'#fff7dc','#d2b894','#765950'))
  for(let x=18;x<768;x+=137){
    rect(x,11,77,6,'#ffffea');rect(x+17,28,45,2,paper)
  }
  rect(0,45,768,15,'#77645a')
  rect(0,56,768,215,grad(56,215,'#685950','#ffe1b6','#ad7953'))
  for(let i=0;i<78;i++)rect(i*10,59,2,202,'#462c263a')
  const start=side?368:0
  const palette=['#fcedcd','#ffd364','#d26636','#82be9e','#b3ced7','#359488','#b94c38']
  // Low backlit refrigerator cabinets with individual bottle shoulders.
  for(let i=0;i<4;i++){
    const x=start+i*100
    rect(x,59,100,268,ink)
    rect(x+6,79,88,217,grad(79,217,'#cfeed8','#314954'))
    for(let row=0;row<5;row++){
      const y=122+row*42
      rect(x+7,y-40,86,3,'#faffff')
      for(let n=0;n<9;n++){
        const x0=x+9+n*9.3,h=19+Math.floor((n*.4+row+i*4)%4)*3
        const fill=palette[(i*4+row+Math.floor(n/4))%7]
        rect(x0,y-h,7,h,fill);rect(x0+1,y-h-4,5,5,fill);rect(x0,y-h*.7,7,6,paper)
        rect(x0+4,y-h,2,h,'#212e361f')
      }
      rect(x+6,y-2,88,5,ink)
      rect(x+6,y-2,88,2,paper)
    }
    for(let k=0;k<6;k++)rect(x+9,301+k*3,82,1,'#668087')
    rect(x+88,168,4,46,'#b3b7ad')
    rect(x+6,77,2,219,'#fffad7')
  }
  const x=side?0:400
  rect(x+8,76,351,72,'#fff1ca')
  for(let j=0;j<3;j++){
    const a=x+15+j*115
    rect(a,81,109,62,['#00524d','#ac4227','#253334'][j])
    text(['鲜磨咖啡','关东煮','每日鲜食'][j],a+54,98,15,88)
    for(let row=0;row<3;row++){
      rect(a+9,114+row*9,36+((row+j)%3)*11,2,paper)
      rect(a+82,114+row*9,12,2,paper)
    }
  }
  rect(x+6,222,358,92,oak);rect(x+6,218,358,11,ink)
  rect(x+6,218,358,3,paper)
  for(let j=0;j<4;j++){
    const a=x+11+j*88
    rect(a,232,85,76,'#be8252');rect(a+27,238,35,4,'#79523e')
    if(j===1||j===0){
      rect(a+8,159,68,59,ink);rect(a+11,162,62,17,'#80736c')
      rect(a+27,178,30,33,'#121b1d');rect(a+33,195,18,16,paper)
      oval(a+40,167,5,5,'#ffe992')
    }else{
      rect(a+10,172,69,43,'#50362a')
      for(let k=0;k<3;k++){
        oval(a+22+k*21,193,9,8,'#e09945')
        oval(a+21+k*21,207,9,6,'#ffe3a0')
      }
      rect(a+11,172,68,4,paper)
    }
  }
  if(side){
    // A local harbour mural above the reading corner. Its deep teal sits
    // behind the bright cup poster and glints of the reflected shopfront.
    rect(0,55,362,269,grad(55,269,'#593020','#c57c3e','#693724'))
    for(let i=0;i<50;i++)rect(i*7.3,55,2,269,'#2607055e')
    rect(8,68,340,174,'#472a1d')
    rect(13,73,330,158,grad(73,158,'#135f6b','#fbe4a1','#63acaa'))
    oval(248,117,28,28,'#fff4be')
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(13,225)
      for(let t=0;t<=330;t++){
        const h=143+j*21+13*Math.sin(t*.039+j*3)+12*Math.sin(t*.018+j)
        c.lineTo(13+t,h)
      }
      c.lineTo(343,226);c.fillStyle=['#81a49c','#427d7e','#104b56'][j];c.fill()
    }
    for(let k=0;k<21;k++){
      const x=20+k*7,h=13+(k*19)%45
      rect(x,194-h,6,h,'#124d54')
    }
    c.beginPath();c.moveTo(158,196)
    c.bezierCurveTo(159,143,163,135,176,97)
    c.bezierCurveTo(190,142,193,161,193,196)
    c.fillStyle='#153f4b';c.fill()
    rect(13,193,330,35,grad(193,35,'#d3bc7e','#226e70'))
    for(let i=0;i<27;i++)rect(221+i*7%43,195+i*2%28,7+i%11,1,'#fff2b5')
    text('深 圳 湾',77,105,23,105)
    rect(6,272,348,41,oak);rect(3,267,354,6,paper)
    for(let i=0;i<11;i++){
      const h=13+i*7%25
      rect(167+i*9,267-h,8,h,palette[i%7])
    }
    for(let i=0;i<16;i++)oval(43+i*11%41,247-i*9%26,6,16,'#376345',i)
    rect(46,247,35,20,paper)
  }
  rect(0,315,768,69,grad(315,69,'#342931','#aa8e70'))
  const shade=c.createLinearGradient(0,0,768,0)
  for(const [t,col] of [[0,'#281417ac'],[.12,'#34161a00'],[.87,'#34161a00'],[1,'#281417ac']])shade.addColorStop(t,col)
  rect(0,0,768,384,shade)
  rect(0,203,768,181,grad(203,181,'#140e0900','#26182d25','#2219209b'))
}

function decals(){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024
  const c=canvas.getContext('2d'),{text,rect,oval,grad,poly}=painter(c)
  const cream='#fff4d5',red='#b22b16',mint='#baffe6',jade='#005451'
  const coffee=()=>{
    oval(127,305,72,9,'#0003')
    poly([[61,163],[193,163],[178,302],[77,302]],grad(163,139,'#512912','#945234','#eed198','#ffde99'))
    for(let i=0;i<7;i++){
      c.save();c.translate(79+Math.sin(i*5)*22+43,182+i*8);c.rotate(i*.72)
      rect(-15,-14,30,28,'#ffdcac88');rect(-12,-12,14,4,'#fffceb');c.restore()
    }
    rect(55,157,144,12,cream);rect(60,149,133,10,'#fffef6')
    oval(127,251,26,26,jade);text('鹏',127,251,27,43)
    rect(80,171,6,97,'#fff8')
    for(const [x,y] of [[62,294],[206,206],[51,226]]){
      oval(x,y,16,9,'#542511',-.44);oval(x,y,15,2,'#9e684a',-.45)
    }
  }
  function sando(){
    oval(131,285,89,12,'#0003')
    for(const [y,color] of [[215,'#bb5a1c'],[203,cream],[191,'#649f24'],[179,'#db5430'],[167,'#ffaa28'],[157,'#fff4bb'],[143,'#c27127'],[135,'#e9a549']]){
      poly([[28,43+y],[130,y],[230,y+56],[111,83+y]],color)
    }
    for(let i=0;i<13;i++)oval(65+Math.cos(i*8)*20+9*i,178+Math.sin(i*5)*18,5,2,cream,i)
  }
  for(let i=0;i<4;i++){
    c.save();c.translate(i*256,0)
    const bg=[jade,red,'#febf43','#fdedcb'][i],fg=i<2?cream:jade
    rect(0,0,256,384,cream);rect(5,5,246,374,bg)
    text('鹏 城 便 利   /   P C   M A R T',128,31,15,213,fg)
    text(['生椰拿铁','早安深圳','闲暇一杯','新鲜出炉'][i],128,79,47,208,fg)
    text(['现磨咖啡  •  冰 / 热','鸡蛋三明治 + 豆浆','今日特调   第二杯半价','手作三明治   每日限量'][i],128,120,18,209,fg)
    if(i%2)sando();else coffee()
    rect(21,324,214,39,fg)
    text(['特惠  ¥ 9.9','早餐组合  ¥ 8','午后 14:00–17:00','今日特价  ¥ 6.5'][i],128,344,24,181,bg)
    c.restore()
  }
  rect(0,392,1024,159,jade)
  oval(96,472,63,63,cream);oval(96,472,56,56,jade);text('24h',96,472,47,93,mint)
  text('欢  迎  光  临',536,450,65,652)
  text('P E N G C H E N G     •     O P E N    2 4    H O U R S',536,512,23,683,mint)
  text('› ›',939,466,88,102,cream)
  rect(0,560,512,124,cream)
  text('自 动 门',256,603,61,341,jade);text('请 勿 倚 靠',256,656,32,316,red)
  rect(520,560,504,124,jade)
  text('深 圳 湾 店',772,599,49,407)
  text('SHENZHEN  BAY    /    NO. 103',772,655,28,426,mint)
  const hues=['#ad281d','#006458','#12397c','#ea9115','#932745','#65832b','#9c5125','#087b99']
  for(let i=0;i<8;i++){
    const x=i*128
    c.save();c.translate(x,696);rect(0,0,128,218,hues[i])
    rect(0,7,128,5,cream);rect(0,194,128,6,cream)
    oval(65,127,48,44,cream)
    oval(65,131,34,33,['#ed9632','#aac63c','#54bcc8','#faa421'][i%4])
    oval(79,98,23,8,'#447634',-.61)
    text(['红茶','青梅','轻乳','橙汁','蜜桃','乌龙','咖啡','气泡'][i],64,53,39,105)
    text('鲜  •  选',64,180,15,93)
    rect(3,3,11,210,'#fff2');rect(103,3,20,210,'#17132638');c.restore()
    rect(x,922,128,98,'#fff8dc');rect(x,922,128,18,'#f19e31')
    text(['¥ 3.5','¥ 5.0','¥ 6.8','¥ 4.5'][i%4],x+64,970,36,117,red)
    for(let k=0;k<27;k++)rect(x+18+k*3,998,k%3?1:2,15,'#261a1a')
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

// All printed parts share one atlas; even curved labels are simply three
// adjacent quads in the same batch. Keep the fixture inside the original bay.
export function fitMart({Batch,detail,shell,goods,lamps,tag}){
  const ink=0x183039,green=0x086459,brass=0xc6a369,light=0xfff2c8
  const stickers=new Batch()
  const quad=(x,y,z,w,h,tile,shade=0xffffff)=>{
    stickers.face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],shade,tile.map(a=>a*2))
  }
  const beam=(x,y,z,w,h,d,col)=>{
    goods.face([x-w/2,y-h,z],[x+w/2,y-h,z],[x+w/2,y,z],[x-w/2,y,z],col)
    goods.face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y,z-d],[x-w/2,y,z-d],0xbf9160)
    for(const s of [-1,1]){
      const a=x+w*s/2
      goods.face([a,y-h,z],[a,y-h,z-d],[a,y,z-d],[a,y,z],0x66402e)
    }
  }
  // Rain stand by the entrance, and a staggered shelf for bagged deliveries.
  const stand=-1.75
  goods.round(stand,.617,.75,.214,.58,ink,16)
  for(const y of [.37,.86])goods.round(stand,y,.75,.222,.038,brass,16)
  for(let i=0;i<5;i++){
    const a=i*2.4,x=stand+Math.sin(a)*.126,z=.75+Math.cos(a)*.126,y=1.17+.068*Math.sin(a)
    goods.round(x,(y+.72)/2,z,.057,y-.72,[0xffb327,green,0xff5544,0x99d8d4,ink][i],9,'y',.021)
    goods.round(x,y+.087,z,.012,.19,brass,8)
    goods.box(x+.033,y+.18,z,.084,.022,.026,ink)
    goods.round(x+.066,y+.15,z,.013,.064,ink,8)
  }
  for(const x of [1.44,2.61])goods.box(x,.827,.72,.045,1.05,.52,ink)
  for(let j=0;j<3;j++){
    const y=.4+j*.396
    goods.box(2,y,.72,1.17,.048,.571,brass)
    for(let k=0;k<3;k++){
      if((j+k)%4===0)continue
      const x=1.66+.349*k
      goods.box(x,y+.142,.736,.29,.24,.255,k===1?0xb98962:0xe2b777)
      goods.box(x,y+.16,.868,.146,.094,.009,0xfefae7)
      goods.box(x,y+.186,.875,.097,.011,.007,green)
      for(const d of [-1,1])goods.box(x+.066*d,y+.299,.74,.011,.085,.016,ink)
      goods.box(x,y+.338,.74,.149,.012,.015,ink)
    }
  }
  // Backlit lintel, sliding door decals, recessed toe kick and brushed rails.
  shell.box(0,2.798,.168,2.557,.414,.236,ink)
  quad(0,2.61,.29,2.49,.375,[2,395,1020,153])
  lamps.box(0,2.569,.286,2.48,.024,.041,light)
  shell.box(0,.377,.122,2.52,.082,.071,ink)
  shell.box(0,.363,.177,2.51,.018,.033,brass)
  shell.box(0,.183,.346,2.51,.144,.57,0x544743)
  for(let i=0;i<5;i++)shell.box(0,.26,.291+i*.062,2.47,.014,.027,brass)
  for(const s of [-1,1]){
    const x=s*.765
    quad(x,1.565,.145,.649,.159,s<0?[3,563,506,117]:[523,563,498,117])
    shell.box(s*1.216,1.493,.146,.033,2.283,.041,brass)
    shell.box(s*1.187,1.493,.136,.012,2.283,.041,ink)
    // Shallow reveals under the window with shadow and metallic return.
    shell.box(6.54*s,.47,.392,10.1,.146,.085,ink)
    shell.box(6.54*s,.563,.399,10.1,.032,.096,brass)
    for(const y of [.134,.251])shell.box(6.54*s,y,.517,10.11,.02,.035,0x576566)
    for(const i of [-1,1])shell.box(s*1.379+i*.061,1.578,.536,.021,2.964,.019,brass)
    // Low oak bar with a laptop, drink sleeves, takeaway bag and a paper.
    const seat=3.24*s
    beam(seat,1.032,.219,2.931,.095,.689,0xa05e37)
    beam(seat,.989,.226,2.934,.019,.052,0xd5945c)
    for(const dx of [-1,1]){
      const x=seat+.752*dx
      goods.box(seat+1.282*dx,.641,-.11,.077,.613,.421,ink)
      goods.round(x,.49,-.714,.054,.346,ink,8)
      goods.round(x,.71,-.714,.254,.093,0xb17744,10)
      goods.round(x,.763,-.714,.26,.062,0xdfb275,10)
      if(s===dx||s<0){
        const a=x+dx*.124
        goods.round(a,1.14,-.09,.065,.214,0xf9e9c5,8,'y',.091)
        goods.round(a,1.152,-.09,.083,.095,s<0?green:0xb97a4c,8,'y',.089)
        goods.round(a,1.258,-.09,.099,.034,ink,8)
        if(s<0)goods.box(a+.022,1.327,-.09,.016,.14,.017,0xefe9d7,-.23)
      }
      goods.round(x,2.961,-.301,.012,.625,ink,6)
      goods.round(x,2.642,-.301,.219,.283,green,12,'y',.091)
      goods.round(x,2.523,-.301,.218,.032,brass,12)
      goods.round(x,2.5,-.301,.197,.02,light,12)
    }
  }
  goods.box(2.662,1.047,-.081,.451,.028,.27,ink)
  goods.box(2.662,1.189,.018,.443,.284,.024,0x758187)
  goods.round(2.662,1.189,.033,.039,.008,0xbcc7ce,8,'z')
  goods.box(-2.991,1.042,.026,.359,.021,.196,light)
  goods.box(-3.845,1.206,-.105,.26,.342,.156,0xbb8249)
  for(const x of [-3.911,-3.779])goods.box(x,1.424,-.09,.014,.12,.014,0xc18c55)
  goods.box(-3.845,1.482,-.09,.144,.016,.014,0xc18c55)
  quad(-3.845,1.147,-.022,.183,.156,[522,563,497,117])

  // Narrow racks line the actual recessed doorway. The view of the
  // register is revealed between them as the player approaches the door.
  function floor(x,z,w,d,h,col){
    goods.face([x-w/2,h,z+d/2],[x+w/2,h,z+d/2],[x+w/2,h,z-d/2],[x-w/2,h,z-d/2],col)
  }
  floor(0,-.53,2.54,1.94,.357,0x69544b)
  for(let a=-1;a<=1;a++)for(let j=0;j<3;j++){
    floor(a*.814,.069-j*.607,.802,.591,.358,[0xbaa58b,0x95816d,0x867566][j])
  }
  floor(0,.047,1.84,.774,.36,ink)
  for(let j=0;j<6;j++)floor(0,.35-j*.118,1.81,.027,.363,0x395555)
  for(const s of [-1,1]){
    floor(s*3.19,-.53,3.38,1.94,.357,0x543c35)
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      floor(s*(1.831+i*.674),.072-j*.607,.66,.596,.361,[0x966b47,0x654934,0x523a2d][j])
    }
    for(const dx of [-1,1]){
      const x=s*3.24+.752*dx
      goods.round(x,.37,-.714,.214,.015,0x302a2b,10)
      goods.round(x,.391,-.714,.166,.021,ink,10)
      goods.round(x,.527,-.714,.103,.018,brass,8)
    }
    const x=s*1.135
    goods.box(x,1.218,-1.069,.198,1.712,.738,0x43312d)
    for(let j=0;j<4;j++){
      const y=.53+j*.353
      goods.box(x,y,-.989,.287,.055,.948,0xaf845a)
      goods.box(x,y-.023,-.506,.294,.023,.013,brass)
      goods.box(x,y+.147,-.654,.206,.288,.182,j%2?0x6a3334:0x215754)
      quad(x,y+.003,-.561,.208,.287,[128*((j+(s>0?4:2))%8)+3,699,121,210])
    }
    goods.box(x,2.071,-.534,.235,.036,.047,light)
    goods.box(s*1.215,2.045,-1.005,.052,.06,.945,brass)
  }

  // A leafy pot and phone add scale to the seating area.
  const pot=4.368
  goods.round(pot,1.164,-.091,.128,.266,0xaa4c2c,12,'y',.182)
  goods.round(pot,1.288,-.091,.191,.044,0xc6653b,12)
  goods.round(pot,1.313,-.091,.169,.012,0x573c2b,12)
  for(let i=0;i<19;i++){
    const a=i*2.399,h=1.565+.142*Math.sin(i*6.8),r=.175+.14*Math.sin(i*3.3)
    const p=(u,y,t)=>[pot+t*Math.sin(a)-u*Math.cos(a),y,-.091+t*Math.cos(a)+u*Math.sin(a)]
    const edge=p(0,h+.071,r),spine=p(0,h,r*.57),base=p(0,1.307,.024)
    goods.face(base,p(-.058,h-.03,r*.61),edge,spine,0x407346)
    goods.face(base,spine,edge,p(.058,h-.03,r*.61),i%2?0x649a4c:0x92b650)
  }
  goods.box(3.12,1.051,.028,.179,.025,.104,ink)
  goods.box(3.12,1.065,.028,.155,.007,.087,0x507197)
  const promo=(x,y,w,k)=>{
    const h=w*1.5
    for(const dx of [-1,1])goods.box(x+dx*w*.353,(y+h+2.852)/2,.281,.009,2.852-y-h,.008,ink)
    goods.box(x,y+h/2,.288,w+.033,h+.037,.023,ink)
    quad(x,y,.303,w,h,[k*256+2,2,252,380])
    goods.box(x,y+h+.013,.315,w+.038,.014,.017,light)
  }
  promo(-4.073,1.433,.696,1)
  promo(1.992,1.397,.683,0)
  promo(8.227,1.386,.73,3)
  promo(-10.347,1.641,.656,2)

  // Setback varies across the bays, bringing the drink cooler nearest to
  // the glass. Bakery trays and takeaway packs recede on the upper tiers.
  function packageFront(x,y,z,w,h,k,shape){
    const cap=shape===1?.207:0
    const spread=shape===2?1.13:1
    const parts=shape===2?[0,.15,.84,1]:[0,.21,.79,1]
    const pt=(i,top)=>{
      const off=(i===0||i===3)?.175:0
      return [x+(parts[i]-.5)*w*(top?spread:1),y+top*h*(1-cap),z-w*off]
    }
    for(let j=0;j<3;j++){
      const uv=[128*k+2+parts[j]*124,698,124*(parts[j+1]-parts[j]),213]
      stickers.face(pt(j,0),pt(j+1,0),pt(j+1,1),pt(j,1),[0xdfe8eb,0xffffff,0xc5ae93][j],uv.map(a=>a*2))
    }
    const col=[0x993829,0x0d5840,0x344d74,0xe09435,0xb1416d,0x606e24,0x854529,0x117088][k]
    for(const i of [0,3]){
      const a=pt(i,0),b=pt(i,1)
      goods.face(a,b,[b[0],b[1],z-w],[a[0],y,z-w],col)
    }
    if(cap){
      const top=y+h-.035
      goods.face(pt(0,1),pt(3,1),[x+.033,top,z-.032],[x-.033,top,z-.032],0xb9d5c8)
      goods.face([x-.035,top,z-.026],[x+.035,top,z-.026],[x+.035,y+h,z-.026],[x-.035,y+h,z-.026],k%2?0xedc75c:light)
    }else if(shape===2){
      goods.face(pt(0,1),pt(3,1),[x+w*.49,y+h+.019,z-.027],[x-w*.49,y+h+.019,z-.027],0xf7dca7)
    }
  }
  function display(x,kind,sign){
    const chilled=kind===1, bakery=kind===3
    const rows=[3,4,3,2][kind],step=[.33,.388,.333,.297][kind]
    const top=.577+rows*step,z=[-.09,.164,.08,-.226][kind]
    const body=chilled?0x2a454d:bakery?0x6c4334:green
    goods.box(x,(top+.35)/2,z-.826,3.097,top-.35,.221,body)
    goods.box(x,.458,z-.44,3.164,.234,.875,body)
    for(const side of [-1,1])goods.box(x+side*1.552,(top+.35)/2,z-.396,.064,top-.35,.83,body)
    for(let row=0;row<rows;row++){
      const y=.609+step*row,face=z-row*(chilled?.015:.123)
      beam(x,y,face,3.071,.058,.747,chilled?0xc9dcdd:0xcd9252)
      goods.box(x,y-.049,face+.002,3.036,.009,.007,light)
      const n=chilled?17:bakery?8:kind===2?11:10
      for(let i=0;i<n;i++){
        const a=x+((i+.5)/n-.5)*2.96
        if(i%3===0)quad(a+.048,y-.073,face+.011,.125,.087,[128*(i%8)+3,925,122,92])
        if((row*5+i+kind*7)%19===2)continue
        const k=(kind*3+row*2+Math.floor(i/3))%8
        const f=face-.055-.026*((i+kind)%4)
        if(bakery){
          // Split loaves in paper sleeves.
          const c=[0xd07a32,0xdd9b44,0xa9521e][(row+i)%3]
          goods.round(a,y+.121,f-.087,.117,.184,c,9,'z')
          goods.round(a,y+.104,f+.014,.098,.019,0xffdc92,8,'z')
          goods.box(a,y+.048,f+.033,.251,.09,.017,0xb97f44)
        }else if(kind===0){
          beam(a,y+.078,f,.268,.075,.278,0x302c2b)
          beam(a,y+.195,f-.009,.254,.116,.239,k%2?0xe1b670:0xdaa469)
          goods.box(a,y+.2,f-.12,.263,.019,.231,light)
          quad(a,y+.091,f,.116,.113,[128*k+3,702,121,209])
        }else{
          const h=step*(.701+.054*((i*7+row)%3))
          packageFront(a,y+.002,f,(chilled?.147:.207),h,k,chilled?1:2)
        }
      }
    }
    if(chilled){
      beam(x,top+.065,z+.035,3.174,.083,.897,ink)
      for(const a of [x-1.48,x-.5,x+.5,x+1.48]){
        goods.box(a,(top+.591)*.5,z+.021,.033,top-.586,.07,ink)
        goods.box(a+.018,(top+.591)*.5,z+.046,.009,top-.586,.011,light)
      }
      for(const a of [x-.565,x-.434,x+.447,x+.563])goods.box(a,1.326,z+.041,.03,.49,.044,0xb3c9cc)
      goods.box(x,top-.019,z,3.031,.039,.076,0xdbfff5)
    }
    const hanger=sign*(kind%2===1?10.526:6.519)
    for(const dir of [-1,1])goods.box(hanger+dir*.424,2.946,-.114,.015,.548,.018,ink)
    tag(hanger,2.363,-.101,1.349,.312,[0,1,5,4][kind])
  }
  display(-6.443,0,-1);display(-9.8,1,-1)
  display(6.443,2,1);display(9.8,3,1)
  const material=new T.MeshBasicMaterial({map:decals(),vertexColors:true,side:T.DoubleSide})
  stickers.build(detail,material,'鹏城便利 · 橱窗海报与包装')
}
