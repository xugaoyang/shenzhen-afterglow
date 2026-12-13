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
export const onRoad=p=>dist(p,snap(p))<9.55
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
export const jobs=[
 {title:'追逐落日', type:'竞速', time:45,reward:800, start:spawn,
  brief:'沿滨海大道向北，依次穿过三道光门。直道上按住加速，冲过终点。',
  points:[pt(3,60,'滨海大道'),pt(3,-108,'春茧体育场'),pt(3,-274,'深圳湾口岸')]},
 {title:'最后一杯冰美式',type:'配送',time:85,reward:1250,start:start(-3,-248,Math.PI),
  brief:'把咖啡送去科技园。撞车会洒出咖啡，三次重撞就得重新出发。',
  points:[pt(-3,-60,'前方右转'),pt(-120,-63,'左转进后海大道'),pt(-123,60,'右转进南山西街'),pt(-240,57,'右转向北'),pt(-237,-127,'科技园门口停车','stop')]},
 {title:'海风来信',type:'摄影',time:0,reward:1100,start:start(6,155),
  brief:'在海边停好车，下车走到两个取景点。举起相机，对准地标拍照。',
  points:[pt(26,120,'去海滨步道拍春笋','photo'),pt(27,-216,'去观景台拍跨海桥','photo')]},
 {title:'今晚的安可',type:'接送', time:100,reward:1600,start:start(-237,277),
  brief:'在后海大道停车接乐迷，赶在开场前把人送到春茧东门，最后停稳。',
  points:[pt(-237,206,'停车接上乐迷','stop'),pt(-237,60,'右转去海边'),pt(0,63,'左转进滨海大道'),pt(3,-120,'春茧东门停车','stop')]},
 {title:'鹏城环线',type:'挑战',time:130,reward:2600,start:start(3,265),
  brief:'沿城市外环跑一圈。弯前松油，入弯时用手刹甩尾，漂移可以更快补充加速。',
  points:[pt(3,-168,'沿海岸向北'),pt(2,-300,'前方左转'),pt(-240,-303,'穿越市民中心'),pt(-360,-302,'前方左转'),pt(-363,60,'南山西街'),pt(-362,300,'前方左转'),pt(-120,303,'沿海岸城向东'),pt(0,302,'前方左转'),pt(3,266,'冲过终点')]}
]
jobs[2].points[0].aim={x:-52,y:46,z:0}
jobs[2].points[1].aim={x:210,y:23,z:-345}
export const tokens=[pt(6,103,'湾区唱片'),pt(-70,-183,'春茧唱片'),pt(-243,-246,'市民唱片'),pt(-357,115,'西街唱片'),pt(-119,243,'后海唱片'),pt(26,8,'公园唱片')]
export const paints=[['日落橙',0xff5425,0],['湾区蓝',0x1ca9de,800],['樱花粉',0xff7396,1900],['松石绿',0x15dfad,3150],['曜石黑',0x202338,4800],['流金',0xffbd19,7000]]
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
 if(brake)speed-=dt*(s>0?23:7)
 else if(gas)speed+=dt*(s<0?20:c.boost?20:11.8)
 const friction=(.008*abs*abs+(hand?10:gas||brake?.7:3.6)+(!ground?abs*1.15:0))*dt
 speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-friction)
 c.steer+=(turn-c.steer)*(1-Math.exp(-dt*11))
 speed=clamp(speed,-10,c.boost?51:Math.max(38,abs-dt*6))
 let yaw=c.steer*Math.sign(speed)*Math.min(1,abs/5)*(1.84-(abs/60))*(hand?1.62:1)
 c.heading+=yaw*dt
 c.slip+=(-yaw*(c.drift?.25:.045)-c.slip)*(1-Math.exp(-dt*(hand?5:9)))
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
