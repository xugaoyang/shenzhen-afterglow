// Keep elapsed time, grade and best records on the wall clock. Return only
// the unplayable part of a hitch as a small extension to casual deadlines.
export function addGrace(run,dt,wall){
  if((run.id===1||run.id===3)&&wall>dt){
    run.grace=Math.min(1.5,(run.grace||0)+wall-dt)
  }
}
