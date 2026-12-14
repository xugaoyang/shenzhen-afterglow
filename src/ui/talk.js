// The encounter data is defined locally in neighborhood.js.
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
export function talkPanel({npc,title,brief,guide,limit,reward}){
  return `<section class="conversation" role="dialog" aria-label="与${npc.name}交谈">
    <div class="speaker"><strong>${npc.name}</strong><span>${icon('loc')}${npc.area}</span></div>
    <blockquote>${brief}</blockquote>
    <div class="proposal"><b>${title}</b><span>${icon('clock')}${limit} 秒</span><strong>+¥${reward}</strong></div>
    <p>${guide}</p>
    <div class="responses">
      <button data-act="resume">先逛逛</button>
      <button data-act="take" class="primary">接受委托 ${icon('arrow')}</button>
    </div>
  </section>`
}
