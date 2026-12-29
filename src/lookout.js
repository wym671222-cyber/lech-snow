// The first exposure uses a calibrated camera, with the original field of view,
// colour curve and grain. It supports optical rotation only. Do not claim that
// walking is ready until terrain, collision and all directions have loaded.
function trailLookout(T,origin,eye,res) {
  if(!eye)return null;
  let {node,reference}=eye;
  const map=new T.Texture(node);
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const normal=Math.tan(origin.fov*Math.PI/360);
  let w=node.naturalWidth*normal/reference,h=node.naturalHeight*normal/reference;
  const scene=new T.Scene();
  const photo=new T.Mesh(new T.PlaneGeometry(w*2,h*2),new T.ShaderMaterial({
    uniforms:{exposure:{value:map},resolution:{value:res}},
    vertexShader:`varying vec2 sampleAt;
      void main(){sampleAt=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 sampleAt;uniform sampler2D exposure;uniform vec2 resolution;
      void main(){
        vec2 d=gl_FragCoord.xy/resolution-.5;
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 c=texture2D(exposure,sampleAt).rgb*(1.-.21*pow(dot(d,d),1.19));
        gl_FragColor=vec4(c+(noise-.5)*.009,1.);
      }`
  }));
  scene.add(photo);
  photo.rotation.set(origin.pitch,origin.yaw,0,'YXZ');
  photo.translateZ(-1);
  const inverse=new T.Quaternion().copy(photo.quaternion).invert();
  const corner=new T.Vector3();
  return {scene,map,get reference(){return reference},
    replace(next){
      node=next.node;reference=next.reference;
      w=node.naturalWidth*normal/reference;h=node.naturalHeight*normal/reference;
      photo.geometry.dispose();
      photo.geometry=new T.PlaneGeometry(2*w,2*h);
      map.dispose();map.image=node;map.needsUpdate=true;
    },
    aim(camera,pose){
      // Test all four rays. Stay within the calibrated field until the
      // surrounding forest has arrived. A smaller viewport may pan further.
      const v=Math.tan(camera.fov*Math.PI/360),u=v*camera.aspect;
      const fits=()=>{
        for(const x of [-u,u])for(const y of [-v,v]){
          corner.set(x,y,-1).applyQuaternion(camera.quaternion).applyQuaternion(inverse);
          if(corner.z>=0||Math.abs(corner.x)>-w*corner.z||Math.abs(corner.y)>-h*corner.z)return false;
        }
        return true;
      };
      if(fits())return true;
      const yaw=pose.yaw,pitch=pose.pitch;
      camera.rotation.set(origin.pitch,origin.yaw,0,'YXZ');
      if(!fits()){
        // On an ultra-wide screen a fraction of a degree can lie outside
        // the overscan. During a larger rotation, keep the same focal length.
        const fit=Math.min(w/u,h/v);
        if(fit>.96)camera.fov=360/Math.PI*Math.atan(v*fit);
        camera.updateProjectionMatrix();
        return false;
      }
      let lo=0,hi=1;
      for(let i=0;i<10;i++){
        const m=(lo+hi)*.5;
        camera.rotation.set(origin.pitch+(pitch-origin.pitch)*m,origin.yaw+(yaw-origin.yaw)*m,0,'YXZ');
        if(fits())lo=m;else hi=m;
      }
      pose.yaw=origin.yaw+(yaw-origin.yaw)*lo;pose.pitch=origin.pitch+(pitch-origin.pitch)*lo;
      camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
      return true;
    },
    dispose(){photo.geometry.dispose();photo.material.dispose();scene.clear()}
  };
}
