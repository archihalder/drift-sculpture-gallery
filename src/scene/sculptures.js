import * as THREE from 'three';
import { neutralCameraZ, neutralKnotZ, sculptureDepth } from './depth.js';

export function sculptures(scene) {
  const objects=[];
  const material=(color, roughness=.55, metalness=0)=>
    new THREE.MeshStandardMaterial({color,roughness,metalness});
  function put(geometry,mat,position,rotation,amplitude=.12,frequency=.3){
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.rotation.set(...rotation);
    scene.add(mesh);
    objects.push({mesh,position,rotation,amplitude,frequency});
    return mesh;
  }
  class Trefoil extends THREE.Curve {
    getPoint(t,target=new THREE.Vector3()){
      t*=Math.PI*2;
      const radius=1.12+.51*Math.cos(3*t);
      return target.set(radius*Math.cos(2*t),radius*Math.sin(2*t),.47*Math.sin(3*t));
    }
  }
  const pottery=material('#ae5b44',.42,.04);
  const knot=put(new THREE.TubeGeometry(new Trefoil(),360,.305,32,true),pottery,[0,.075,neutralKnotZ],[.08,-.12,.20],0,.24);
  const ivory=material('#e3d8c3',.62);
  put(new THREE.IcosahedronGeometry(.65,0),ivory,[-2.87,1.75,-.65],[.22,.3,.19],.15,.36);
  const ink=material('#34424a',.61);
  const rounded = new THREE.BoxGeometry(1.18,1.18,1.18,12,12,12);
  const positions=rounded.attributes.position;
  const point=new THREE.Vector3();
  const half=.47,radius=.12;
  for(let i=0;i<positions.count;i++){
    point.fromBufferAttribute(positions,i);
    const core=point.clone().clampScalar(-half,half);
    point.sub(core).normalize().multiplyScalar(radius).add(core);
    positions.setXYZ(i,point.x,point.y,point.z);
  }
  rounded.computeVertexNormals();
  put(rounded,ink,[3.2,1.68,-3.65],[.65,.6,.2],.13,.31);
  put(new THREE.SphereGeometry(.79,48,24),material('#8a9a80',.72),[-2.95,-1.72,-1.8],[0,.4,0],.13,.28);
  put(new THREE.TorusGeometry(.57,.115,24,96),material('#af8d50',.37,.67),[3.08,-1.24,.25],[.55,-.58,.24],.10,.37);
  put(new THREE.SphereGeometry(.31,36,20),material('#d7a358',.56),[1.9,3.12,-4.4],[0,0,0],.15,.29);
  put(new THREE.SphereGeometry(.39,40,24),material('#464746',.74),[-2.12,-2.52,1.55],[0,0,0],.13,.26);
  put(new THREE.OctahedronGeometry(.56,0),material('#bab4a8',.64),[2.2,-2.28,-4.2],[.55,.16,.62],.13,.34);
  put(new THREE.SphereGeometry(.36,32,16),material('#a87a68',.62),[-2.9,.21,-6.8],[0,0,0],.09,.26);
  return function update(elapsed,aspect,knotZ = neutralKnotZ,cameraZ = neutralCameraZ){
    const horizontal=Math.min(1.42,aspect/1.20);
    const centerScale=Math.min(1,aspect*.51/.46);
    const portrait = Math.max(0, Math.min(1, (0.85 - aspect) / 0.39));
    const portraitY = [.075, 2.08, 1.65, -1.92, -1.45, 3.02, -2.17, -2.4, .65];
    for(let i=0;i<objects.length;i++){
      const {mesh,position:p,rotation:q,amplitude,frequency:f}=objects[i];
      const phase=i*1.83;
      const a=amplitude*.5;
      const spread=i===objects.length-1?Math.min(1,aspect/1.20):horizontal;
      mesh.position.set(p[0]*spread*(i===6?1-.45*portrait:1)+a*.25*Math.sin(elapsed*f+phase),THREE.MathUtils.lerp(p[1],portraitY[i],portrait)+a*Math.sin(elapsed*f+phase),sculptureDepth(p[2],cameraZ,knotZ)+a*.3*Math.sin(elapsed*f*.8+phase));
      mesh.rotation.set(q[0]+.08*Math.sin(elapsed*f*.6+phase),q[1]+.12*Math.sin(elapsed*f*.6+phase),q[2]+.07*Math.sin(elapsed*f*.72+phase));
      mesh.scale.setScalar(i===0?.755*centerScale:Math.min(1,aspect/.9));
    }
  };
}
