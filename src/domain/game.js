// Coordinates are in metres. North is -Z. All angles are clockwise from north.
export const X=[-360,-240,-120,0],Z=[-300,-180,-60,60,180,300]
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const nearest=(list,v)=>list.reduce((a,b)=>Math.abs(a-v)<=Math.abs(b-v)?a:b)
export const spawn={x:3,z:160,heading:0}
export const snap=({x,z})=>{
 const u=nearest(X,x),v=nearest(Z,z)
 return Math.abs(u-x)<Math.abs(v-z)?{x:u,z:clamp(z,-300,300)}:{x:clamp(x,-360,0),z:v}
}
// Match the continuous 19 m avenues and the shorter streets joining
// them, retaining the 5 cm kerb tolerance. A clamped route waypoint is
// not a reliable ground probe where a cross street ends at the coast.
export function onRoad({x,z}){
 const half=9.55
 if(Math.abs(z)>=Z.at(-1)+half)return false
 if(Math.abs(x-nearest(X,x))<half)return true
 return x>=X[0]&&x<=X.at(-1)&&Math.abs(z-nearest(Z,z))<half
}
export function route(from,to){
 const a=snap(from),b=snap(to)
 if(dist(from,to)<22)return [from,to]
 if(a.x===b.x||a.z===b.z)return [from,a,b,to]
 const ends=p=>X.includes(p.x)?Z.map(z=>({x:p.x,z})):X.map(x=>({x,z:p.z}))
 let best=Infinity,path=[]
 for(let u of ends(a)) for(let v of ends(b)){
   const length=dist(a,u)+Math.abs(u.x-v.x)+Math.abs(u.z-v.z)+dist(v,b)
   if(length<best){best=length;path=[from,a,u,{x:v.x,z:u.z},v,b,to]}
 }
 return path.filter((v,i)=>!i||dist(path[i-1],v)>.01)
}
export function district({x,z}){
 if(x>10)return '深圳湾公园'
 if(x<-245)return z<0?'市民中心':'南山西街'
 if(x<-100)return z<0?'科技园':'后海大道'
 if(z<-185)return '深圳湾口岸'
 if(z<-65)return '春茧体育场'
 if(z<58)return '人才公园'
 if(z>220)return '海岸城'
 return '滨海大道'
}
const pt=(x,z,name,kind='gate')=>({x,z,name,kind})
const start=(x,z,heading=0)=>({x,z,heading})
export const taxiRoutes={
 coast:[
   pt(-240,60,'右转 · 沿海岸城东行'),pt(0,60,'左转 · 驶向春茧'),pt(-6,-120,'春茧东门落客','stop')
 ],
 live:[
   pt(-240,-60,'右转 · 进入科技园'),pt(-120,-60,'左转 · 穿过科技园'),
   pt(-120,-180,'右转 · 沿北门绕行'),pt(0,-180,'右转 · 驶向春茧'),
   pt(-6,-120,'春茧东门落客','stop'),pt(-21,-120,'陪小夏走进东门','walk')
 ]
}
export const jobs=[
 {title:'追逐落日',type:'竞速',time:55,par:23,reward:800,start:spawn,
  brief:'沿海出发，第二道门左转，下一路口右转。追赶自己的最佳车影。',
  points:[pt(3,60,'沿海直行'),pt(0,-60,'左转 · 奔向科技园'),pt(-120,-60,'右转 · 冲向终点'),pt(-117,-180,'冲过终点')]},
 {title:'最后一杯冰美式',type:'配送',time:85,par:48,reward:1250,start:start(-3,-248,Math.PI),
  brief:'把冰美式送到科技园。高速急刹、猛打方向和撞车都会洒出咖啡。',
  points:[pt(-3,-60,'右转 · 驶向后海'),pt(-120,-63,'左转 · 进入后海大道'),pt(-123,60,'右转 · 进入南山西街'),pt(-240,57,'右转 · 向北行驶'),pt(-237,-127,'科技园门口停车','stop')]},
 {title:'海风来信',type:'摄影',time:0,reward:1100,start:start(6,155),
  brief:'步行拍下春笋与跨海桥。居中、左三分、右三分都能拿高分。',
  points:[pt(26,120,'去海滨步道拍春笋','photo'),pt(27,-216,'去观景台拍跨海桥','photo')]},
 {title:'今晚的安可',type:'接送',time:100,par:43,reward:1600,start:start(-246,277),
  brief:'停车接上乐迷小夏，选择沿海直达或绕行护送。平稳驾驶能提高乘客好感。',
  points:[pt(-246,206,'路边停车接小夏','stop'),...taxiRoutes.coast]},
 {title:'鹏城环线',type:'漂移',time:130,par:72,reward:2600,start:start(3,265),
  brief:'绕城挑战最佳车影。手刹过弯累计漂移，达到 45 米冲击 S 级。',
  points:[pt(3,-168,'沿海岸向北'),pt(2,-300,'左转 · 驶入北环'),pt(-240,-303,'穿越市民中心'),pt(-360,-302,'左转 · 进入西街'),pt(-363,60,'直行 · 穿过西街'),pt(-362,300,'左转 · 驶向海岸城'),pt(-120,303,'沿海岸城向东'),pt(0,302,'左转 · 最后冲刺'),pt(3,266,'冲过终点')]}
]
jobs[2].points[0].aim={x:-52,y:46,z:0}
jobs[2].points[1].aim={x:148,y:42,z:-370.6}
export const tokens=[pt(6,103,'湾区唱片'),pt(-70,-183,'春茧唱片'),pt(-243,-246,'市民唱片'),pt(-357,115,'西街唱片'),pt(-119,243,'后海唱片'),pt(26,8,'公园唱片')]
export const paints=[['日落橙',0xff5425,0],['湾区蓝',0x1ca9de,800],['樱花粉',0xff7396,1900],['松石绿',0x15dfad,3150],['曜石黑',0x202338,4800],['流金',0xffbd19,7000],['海盐白',0xe8f8ff,0],['晚霞紫',0x9755ea,0],['柠檬黄',0xcaff39,0]]
export function hitsSolid(x,z,r,solids){
 if(x< -371+r||x>33-r||z< -311+r||z>311-r)return true
 return solids.some(s=>Math.abs(x-s.x)<s.w/2+r&&Math.abs(z-s.z)<s.d/2+r)
}
export function overlaps(x,z,r,v){
 const c=Math.cos(v.heading),s=Math.sin(v.heading),a=x-v.x,b=z-v.z
 return Math.abs(a*c+b*s)<r+v.width*.5 && Math.abs(a*s-b*c)<r+v.length*.5
}
export function drive(c,control,dt,check){
 let {gas,brake,hand,turn,boost}=control
 const ground=onRoad(c),s=c.speed,abs=Math.abs(s)
 c.boost=boost&&gas&&!brake&&!hand&&c.energy>0&&s>=0&&!c.exhausted
 c.drift=hand&&abs>7&&Math.abs(turn)>.22
 c.energy=clamp(c.energy+dt*(c.boost?-27:c.drift?26:6.5),0,100)
 if(c.energy===0)c.exhausted=true
 if(c.energy>20)c.exhausted=false
 let speed=s
 // Hold comfortably at zero before shifting into reverse.
 const grip=c.kit===1, sport=c.kit===2
 const hatch=c.vehicle===1,suv=c.vehicle===2,wet=c.wet&&!suv
 const torque=c.tempStyle==='taxi'?.77:c.tempStyle==='car'?.86:hatch?.91:suv?.84:1
 const handling=c.tempStyle==='taxi'?1.08:c.tempStyle==='car'?.99:hatch?1.15:suv?.92:1
 c.reverseHold=brake&&s<=.15?(c.reverseHold||0)+dt:0
 if(brake){
   if(s>0)speed=Math.max(0,s-dt*(grip?27:23)*(wet?.84:1))
   else if(s<0||c.reverseHold>.38)speed-=dt*7
 }else if(gas)speed+=dt*torque*(s<0?20:c.boost?(sport?23:20):sport?14:11.8)
 const friction=(.008*abs*abs+(hand?10:gas||brake?.7:3.6)+(!ground?abs*(suv?.38:1.15):0))*dt
 speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-friction)
 c.steer+=(turn-c.steer)*(1-Math.exp(-dt*(suv?8.7:11)))
 speed=clamp(speed,-10,c.boost?(sport?55:51):Math.max(sport?42:38,abs-dt*6))
 let yaw=handling*c.steer*Math.sign(speed)*Math.min(1,abs/5)*(1.84-(abs/60))*(hand?1.62:grip?1.13:1)
 c.heading+=yaw*dt
 // Brief straight-line assist after releasing a turn on the orthogonal grid.
 if(!turn&&!hand&&ground&&abs>3){
   const offset=Math.round(c.heading/(Math.PI/2))*Math.PI/2-c.heading
   if(Math.abs(offset)<.235)c.heading+=offset*(1-Math.exp(-dt*(grip?9:6)))
 }
 c.slip+=(-yaw*(wet?1.56:suv?.67:1)*(c.drift?.25:grip?.024:.045)-c.slip)*(1-Math.exp(-dt*(hand?5:9)))
 const a=c.heading+c.slip
 const nx=c.x+Math.sin(a)*speed*dt,nz=c.z-Math.cos(a)*speed*dt
 // Moving collision samples at the nose, centre and tail keep tight turns possible.
 const h=Math.sin(c.heading),k=-Math.cos(c.heading)
 let blocked=false
 for(const offset of [0,1.32,-1.32]){
  const dx=h*offset,dz=k*offset
  if(check(nx+dx,nz+dz,1.01)&&!check(c.x+dx,c.z+dz,1.01)){blocked=true;break}
 }
 if(blocked||hitsSolid(nx,nz,1,[])){
  c.speed=-.22*speed
  c.slip=0
  return abs
 }
 c.x=nx;c.z=nz;c.speed=speed
 return 0
}

// The through road and its side streets alternate, with a brief all-red clearance.
export function trafficSignal(x,z,t,axis){
 if(!X.includes(x)||x===-360||!Z.includes(z)||Math.abs(z)===300)return 'green'
 const offset=4+(x/120)*2-(z-60)/120*2
 const phase=((t+offset+(axis==='z'?0:11))%22+22)%22
 return phase<8.6?'green':phase<10.2?'amber':'red'
}
