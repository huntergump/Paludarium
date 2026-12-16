import {
  CircleGeometry, GreaterDepth, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Vector3,
  type PerspectiveCamera, type Vector4, type WebGLRenderer,
} from 'three'

// Project the scissor rectangle onto its own viewport. This leaves the
// original pixel coordinates intact while tightening Three's frustum too.
export function cropCamera(source:PerspectiveCamera,crop:PerspectiveCamera,rect:Vector4,w:number,h:number){
  crop.position.copy(source.position)
  crop.quaternion.copy(source.quaternion)
  const projection=crop.projectionMatrix.copy(source.projectionMatrix)
  const m=projection.elements
  m[0]*=w/rect.z
  m[5]*=h/rect.w
  m[8]=(m[8]*w+2*rect.x+rect.z-w)/rect.z
  m[9]=(m[9]*h+2*rect.y+rect.w-h)/rect.w
  crop.projectionMatrixInverse.copy(projection).invert()
  crop.updateMatrixWorld()
}

// Test a colourless silhouette against the depth already drawn for this frame.
// GreaterDepth passes only where something lies in front of the resident.
// Read a completed query on a later frame. Never wait for the GPU.
export function obstruction(renderer:WebGLRenderer){
  const gl=renderer.getContext() as WebGL2RenderingContext
  const plane=new Mesh(new PlaneGeometry(2,2),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthFunc:GreaterDepth,
  }))
  // A circumscribed disc covers the fish's bounding sphere without
  // treating the corners of a nearby window as an obstruction.
  const disc=new Mesh(new CircleGeometry(1,16),plane.material)
  const flat=new OrthographicCamera(-1,1,1,-1,0,1)
  const last=new Vector3(),eye=new Vector3(),point=new Vector3()
  let query:WebGLQuery|null=null,pending=false
  let sent=0,lastSize=0,lastFish=false
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    query=null
    pending=false
  })
  return (camera:PerspectiveCamera,x:number,y:number,depth:number,radius:number,fish=false)=>{
    const now=performance.now(),box=gl.ANY_SAMPLES_PASSED
    let blocked=true
    if(pending && gl.getQueryParameter(query!,gl.QUERY_RESULT_AVAILABLE)){
      blocked=!!gl.getQueryParameter(query!,gl.QUERY_RESULT)
      pending=false
    }
    point.set(x,y,depth)
    // Ignore stale results after a switch, a pan, or a change in scale.
    const clear=!blocked && now-sent<100 && eye.distanceToSquared(camera.position)<.08 &&
      lastSize===radius && lastFish===fish && Math.abs(last.z-depth)<.25 &&
      Math.hypot(last.x-x,last.y-y)*depth<radius*.4
    if(!pending){
      query??=gl.createQuery()
      if(!query)return true
      const m=camera.projectionMatrix.elements
      const front=depth-radius*.85
      const z=.5*(1-m[10]+m[14]/front)
      const shape=fish?disc:plane
      const size=radius*(fish?1.05:1.2)/depth
      shape.position.set(2*x-1,2*y-1,-z)
      shape.scale.set(size*m[0],size*m[5],1)
      lastFish=fish
      last.copy(point)
      eye.copy(camera.position)
      lastSize=radius
      sent=now
      renderer.autoClear=false
      gl.beginQuery(box,query)
      renderer.render(shape,flat)
      gl.endQuery(box)
      renderer.autoClear=true
      pending=true
    }
    return !clear
  }
}
