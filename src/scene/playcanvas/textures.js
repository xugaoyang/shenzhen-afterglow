import {
  Texture,RenderTarget,PIXELFORMAT_DEPTH16,PIXELFORMAT_SRGBA8,PIXELFORMAT_RGBA8,
  ADDRESS_REPEAT,ADDRESS_CLAMP_TO_EDGE,FILTER_NEAREST,FILTER_LINEAR,FILTER_LINEAR_MIPMAP_LINEAR
} from 'playcanvas'
import {RepeatWrapping,SRGBColorSpace,NearestFilter} from 'three'

const wrap=mode=>mode===RepeatWrapping?ADDRESS_REPEAT:ADDRESS_CLAMP_TO_EDGE

// Keep one device texture per source, including when the rain material
// replaces the road's diffuse map. A sun pass writes the exact depth
// texture that the street, trees and vehicles sample.
export function createTextures(device){
  const images=new WeakMap(),targets=new WeakMap()
  let count=0
  function texture(source){
    let pc=images.get(source)
    if(pc)return pc
    const image=source.image,depth=source.isDepthTexture
    const format=depth?PIXELFORMAT_DEPTH16:source.colorSpace===SRGBColorSpace?PIXELFORMAT_SRGBA8:PIXELFORMAT_RGBA8
    const mipmaps=!depth&&source.generateMipmaps
    pc=new Texture(device,{
      width:image.width,height:image.height,format,flipY:source.flipY,compareOnRead:false,
      mipmaps,addressU:wrap(source.wrapS),addressV:wrap(source.wrapT),
      minFilter:depth||source.minFilter===NearestFilter?FILTER_NEAREST:mipmaps?FILTER_LINEAR_MIPMAP_LINEAR:FILTER_LINEAR,
      magFilter:depth||source.magFilter===NearestFilter?FILTER_NEAREST:FILTER_LINEAR,
      anisotropy:source.anisotropy,levels:source.isDataTexture?[image.data]:undefined
    })
    if(!depth&&!source.isDataTexture)pc.setSource(image)
    device.setTexture(pc,0)
    images.set(source,pc)
    count++
    source.addEventListener('dispose',function dispose(){
      source.removeEventListener('dispose',dispose)
      images.delete(source)
      pc.destroy()
      count--
    })
    return pc
  }
  function target(source){
    if(!source)return null
    let rt=targets.get(source)
    if(!rt){
      rt=new RenderTarget({depthBuffer:texture(source.depthTexture)})
      targets.set(source,rt)
    }
    return rt
  }
  return {texture,target,get count(){return count}}
}
