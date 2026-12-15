import {Box3,Frustum,Matrix4,Vector3} from 'three'
import {DrawCommands} from 'playcanvas'

// A single batch may span the whole boulevard. Keep the existing vertex
// order, cull short contiguous runs and merge neighbours for one submission.
// Neither scene geometry nor the indices used by raycasts are modified.
const stride=48*3,groupSize=16
export function createVisibility(device){
  const cache=new WeakMap(),local=new Frustum(),matrix=new Matrix4(),point=new Vector3()
  function prepare(mesh){
    const g=mesh.geometry,p=g.attributes.position,ix=g.index
    const total=ix?.count??p.count
    if(mesh.isInstancedMesh||!mesh.frustumCulled||cache.has(g)||
       g.drawRange.count!==Infinity||p.version||ix?.version||mesh.renderOrder===1000)return
    // Even a small hidden prop needs a sphere on its first visible frame.
    if(!g.boundingSphere)g.computeBoundingSphere()
    if(total<stride*12||g.boundingSphere.radius<36)return
    const boxes=[],groups=[]
    for(let start=0;start<total;start+=stride){
      const end=Math.min(start+stride,total),box=new Box3()
      for(let i=start;i<end;i++)box.expandByPoint(point.fromBufferAttribute(p,ix?ix.getX(i):i))
      boxes.push(box.expandByScalar(2)) // wind and wave displacement
    }
    // A boulevard can contain thousands of runs. Reject whole stretches
    // at once, preserving the fine-grained test on groups touching the view.
    if(boxes.length>=2*groupSize){
      for(let i=0;i<boxes.length;i+=groupSize){
        const box=new Box3()
        for(let j=i;j<Math.min(i+groupSize,boxes.length);j++)box.union(boxes[j])
        groups.push(box)
      }
    }
    const commands=new DrawCommands(device,ix?.array.BYTES_PER_ELEMENT??1)
    commands.allocate(boxes.length)
    cache.set(g,{boxes,groups,commands,total,p,ix,visible:0})
    g.addEventListener('dispose',function dispose(){
      g.removeEventListener('dispose',dispose)
      cache.delete(g)
      commands.destroy()
    })
  }

  function ranges(mesh,clip){
    const g=mesh.geometry,row=cache.get(g)
    if(!row||mesh.isInstancedMesh||!mesh.frustumCulled||g.drawRange.start||g.drawRange.count!==Infinity||
       row.p!==g.attributes.position||row.ix!==g.index||row.p.version||row.ix?.version)return null
    const {commands,boxes,groups,total}=row
    local.setFromProjectionMatrix(matrix.multiplyMatrices(clip,mesh.matrixWorld))
    let start=-1,count=0,visible=0
    for(let i=0;i<=boxes.length;){
      const skip=groups.length&&i<boxes.length&&i%groupSize===0&&!local.intersectsBox(groups[i/groupSize])
      if(!skip&&i<boxes.length&&local.intersectsBox(boxes[i])){
        if(start<0)start=i*stride
      }else if(start>=0){
        const size=Math.min(i*stride,total)-start
        commands.add(count++,size,1,start)
        visible+=size
        start=-1
      }
      i+=skip?groupSize:1
    }
    if(visible===total||(!device.extMultiDraw&&count>4))return null
    row.visible=visible
    commands.update(count)
    return row
  }
  return {prepare,ranges}
}
