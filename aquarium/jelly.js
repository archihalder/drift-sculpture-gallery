import * as THREE from 'three';

export function jelly(scene,x,y,z,r,tilt=0,seed=1) {
  const g = new THREE.Group();
  scene.add(g);
  let s = Math.imul(seed, 0x9e3779b1) >>> 0;
  const rnd = () => ((s = (1664525*s+1013904223)>>>0)/4294967296);
  const phase = rnd()*Math.PI*2;
  const hue = rnd();
  const bellGeo = new THREE.BufferGeometry();
  const vertices=[], uv=[], faces=[];
  const rings=36, sectors=100;
  for(let j=0;j<=rings;j++){
    const u=j/rings, lat=u*Math.PI/2;
    for(let i=0;i<=sectors;i++){
      const a=i/sectors*Math.PI*2;
      const scallop=1+0.019*Math.cos(a*16)*Math.pow(u,8);
      const rr=Math.sin(lat)*scallop;
      vertices.push(r*rr*Math.cos(a),r*(.88*Math.cos(lat)+.025*Math.cos(16*a)*Math.pow(u,7)),r*rr*Math.sin(a));
      uv.push(i/sectors,u);
      if(j<rings&&i<sectors){
        const k=j*(sectors+1)+i;
        faces.push(k,k+1,k+sectors+1,k+1,k+sectors+2,k+sectors+1);
      }
    }
  }
  bellGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  bellGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  bellGeo.setIndex(faces);
  bellGeo.computeVertexNormals();
  const bellMat=new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,
    uniforms:{ time:{value:0}, phase:{value:phase}, hue:{value:hue} },
    vertexShader:`
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main(){
        vUv=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vNormal=normalize(normalMatrix*normal);
        vView=normalize(-p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      uniform float time,phase,hue;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        float u=vUv.y; float a=vUv.x*6.2831853;
        float fres=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vView))),0.,1.),2.6);
        float rib=pow(.5+.5*cos(16.*a+1.45*sin(5.*u)),15.)*smoothstep(.14,.43,u);
        float fine=pow(.5+.5*cos(64.*a+4.*sin(7.*u)),28.)*.32*u;
        float lip=exp(-pow(abs(u-.98)/.035,2.));
        float band=exp(-pow(abs(u-.83)/.085,2.))*(.4+.6*cos(a*16.));
        vec2 grid=vec2(vUv.x*100.,u*24.);
        vec2 cell=floor(grid);
        vec2 delta=fract(grid)-vec2(.2+.6*hash(cell),.2+.6*hash(cell+13.));
        float spots=exp(-dot(delta,delta)*130.)*smoothstep(.2,.55,u)*hash(cell+17.);
        vec3 color=mix(vec3(.69,.17,.12),vec3(.73,.14,.27),hue)+mix(vec3(.84,.33,.19),vec3(.72,.25,.37),hue)*(fres*.62+rib*.80+fine+spots*1.38+max(band,0.)*.24);
        color+=vec3(1.,.68,.35)*lip*.93;
        color+=vec3(.92,.23,.17)*pow(1.-u,3.)*.22;
        float opacity=.32+.39*fres+.22*rib+.34*spots+.52*lip;
        gl_FragColor=vec4(color,clamp(opacity,0.,.95));
      }`
  });
  g.add(new THREE.Mesh(bellGeo,bellMat));
  const haloCanvas=document.createElement('canvas');
  haloCanvas.width=128;
  haloCanvas.height=128;
  const haloCtx=haloCanvas.getContext('2d');
  const gradient=haloCtx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(255,140,91,0.24)');
  gradient.addColorStop(.24,'rgba(255,114,88,0.15)');
  gradient.addColorStop(.55,'rgba(244,85,79,0.035)');
  gradient.addColorStop(1,'rgba(235,51,75,0)');
  haloCtx.fillStyle=gradient;
  haloCtx.fillRect(0,0,128,128);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({
    map:new THREE.CanvasTexture(haloCanvas),blending:THREE.AdditiveBlending,
    transparent:true,depthWrite:false,opacity:.68
  }));
  halo.position.y=r*.38;
  halo.scale.set(r*3.6,r*3.6,1);
  g.add(halo);
  const lineMaterials=[
    new THREE.LineBasicMaterial({color:0xffae8d,transparent:true,opacity:.56,blending:THREE.AdditiveBlending,depthWrite:false}),
    new THREE.LineBasicMaterial({color:0xf36f73,transparent:true,opacity:.43,blending:THREE.AdditiveBlending,depthWrite:false}),
    new THREE.LineBasicMaterial({color:0xffd5ac,transparent:true,opacity:.48,blending:THREE.AdditiveBlending,depthWrite:false})
  ];
  const tentacles=[];
  for(let i=0;i<43;i++){
    const a=(i/43)*Math.PI*2+(rnd()-.5)*.12;
    const len=r*(2.5+1.7*rnd());
    const points=90;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(points*3),3));
    g.add(new THREE.Line(geo,lineMaterials[i%3]));
    tentacles.push({a,len,points,geo,w:.4+rnd()*1.4,p:rnd()*6.28,amp:.12+rnd()*.23});
  }
  const frills=[];
  const frillMaterial=new THREE.MeshBasicMaterial({color:0xe76d81,transparent:true,opacity:.14,side:THREE.DoubleSide,depthWrite:false,blending:THREE.NormalBlending});
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;
    const n=115, m=13;
    const geo=new THREE.BufferGeometry(), pos=new Float32Array(n*m*3), ind=[];
    for(let j=0;j<n-1;j++)for(let k=0;k<m-1;k++){
      const p=j*m+k;
      ind.push(p,p+1,p+m,p+1,p+m+1,p+m);
    }
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setIndex(ind);
    g.add(new THREE.Mesh(geo,frillMaterial));
    frills.push({a,geo,n,m,len:1.55+rnd()*1.3,p:rnd()*6.28});
  }
  const rim=[];
  for(let i=0;i<=160;i++){
    const a=i/160*Math.PI*2, rr=r*(1+.019*Math.cos(16*a));
    rim.push(new THREE.Vector3(rr*Math.cos(a),r*.025*Math.cos(16*a),rr*Math.sin(a)));
  }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rim),new THREE.LineBasicMaterial({color:0xffb37d,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false})));
  const update=t=>{
    g.position.set(x+r*.16*Math.sin(t*.19+phase),y+r*.18*Math.sin(t*.39+phase),z+r*.13*Math.cos(t*.22+phase));
    g.rotation.z=tilt+.07*Math.sin(t*.48+phase);
    const pulse=Math.sin(t*1.72+phase);
    g.scale.set(1+.075*pulse,1-.08*pulse,1+.075*pulse);
    bellMat.uniforms.time.value=t;
    for(const {a,len,points,geo,w,p,amp} of tentacles){
      const arr=geo.attributes.position.array;
      for(let j=0;j<points;j++){
        const u=j/(points-1), sway=u*Math.sin(t*.83-u*5+phase+p);
        const angle=a+u*.32*Math.sin(t*.47-u*5+p);
        const radial=r*(1-u*.47+amp*Math.sin(u*11*w+p+t*.64)*u);
        arr[j*3]=Math.cos(angle)*radial+r*(.25*sway+u*u*.24);
        arr[j*3+1]=-u*len+r*.035*Math.cos(16*a)*Math.exp(-u*10);
        arr[j*3+2]=Math.sin(angle)*radial+r*.2*u*Math.sin(t*.64-u*7+p);
      }
      geo.attributes.position.needsUpdate=true;
      geo.computeBoundingSphere();
    }
    for(const {a,geo,n,m,len,p} of frills){
      const arr=geo.attributes.position.array;
      for(let j=0;j<n;j++){
        const u=j/(n-1);
        const angle=a+u*2.4+.22*Math.sin(t*.65-u*8+p);
        const rad=r*(.24+.12*Math.sin(u*10+p));
        const width=r*(.07+.20*Math.sin(Math.PI*u))*Math.pow(1-u,.4);
        for(let k=0;k<m;k++){
          const v=k/(m-1)*2-1, frill=Math.sin(u*38+v*4+p-t*.9);
          const rr=rad+v*width*(1+.18*frill);
          const i=(j*m+k)*3;
          arr[i]=Math.cos(angle)*rr+r*.2*u*Math.sin(t*.6-u*5+p);
          arr[i+1]=-r*u*len+r*.045*frill*v*v;
          arr[i+2]=Math.sin(angle)*rr;
        }
      }
      geo.attributes.position.needsUpdate=true;
      geo.computeBoundingSphere();
    }
  };
  update(0);
  return update;
}
