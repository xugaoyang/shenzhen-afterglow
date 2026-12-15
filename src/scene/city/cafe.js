import {Group,Mesh,MeshBasicMaterial,DoubleSide} from 'three'
import {Part,figure,coats} from '../actors/citizens.js'

// Seated visitors at the two existing oak bars. A bent pair of legs sits
// behind the glass, with both feet on the footrest. Bake the two lower
// bodies together. Each upper body pivots about its own seat as one mesh.
export function cafeSeats(parent){
  const guests=new Group(),legs=new Part(false)
  const fabric=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,color:0xffe6c7})
  guests.name='鹏城便利 · 夜班座位'
  parent.add(guests)
  function seat(x,style,phone){
    const pants=phone?0x354452:0x384863
    const skin=phone?0xf3b184:0xffccab
    const upper=new Part(false)
    const body=figure(style,false,true)[0]
    upper.append({pos:body.attributes.position.array,rgb:body.attributes.color.array,idx:body.index.array},0)
    for(const s of [-1,1]){
      const dx=x+s*.094
      legs.cord(pants,.083,[[dx,.86,-.734],[dx,.864,-.59],[dx,.848,-.408],
        [dx,.807,-.369,.84],[dx,.714,-.38,.81],[dx,.465,-.46,.57]],8)
      legs.oval(0xe7ddd0,dx,.423,-.419,.068,.055,.13)
      const wrist=phone?.472:.29
      upper.cord(coats[style],.067,[[s*.175,.43,-.007,.86],[s*.21,.395,-.033],
        [s*.226,.349,-.124],[s*.217,.255,-.224,.81]],8)
      upper.cord(skin,.046,[[s*.218,.285,-.2],[s*.213,.241,-.236,.95],
        [s*.136,wrist-.026,-.416,.78],[s*.09,wrist,-.449,.68]],7)
      upper.oval(skin,s*.087,wrist,-.454,.044,.034,.065,s*.18)
    }
    if(phone){
      upper.loft(0x203644,[[.405,.102,.013,-.433],[.42,.114,.02,-.439],
        [.568,.11,.018,-.503],[.575,.097,.011,-.505]],8,.32)
      upper.oval(0x89d7c5,.031,.556,-.512,.009,.009,.005)
    }
    const guest=new Mesh(upper.finish(),fabric)
    guest.name=phone?'客人 · 看手机':'客人 · 写邮件'
    guest.rotation.order='YXZ'
    guest.position.set(x,.844,-.714)
    guests.add(guest)
    return guest
  }
  const phone=seat(-2.488,2,true),writer=seat(2.61,4,false)
  guests.add(new Mesh(legs.finish(),fabric))
  return function animate(t,dist,software){
    guests.visible=dist<(software?15:34)
    if(!guests.visible)return
    // The phone reader looks up towards the door between messages.
    const glance=Math.max(0,Math.cos(.8*t))**6
    phone.rotation.set(-.13+.13*glance,Math.PI+.35*glance,.025*Math.sin(2*t))
    writer.rotation.set(-.098+.01*Math.sin(8.3*t),Math.PI+.048*Math.sin(1.47*t),-.033*Math.sin(1.47*t))
  }
}
