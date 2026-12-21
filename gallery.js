import * as THREE from 'three';

const depth = 12;

function wallMaterial(type) {
  const uniforms = {
    panelType: { value: type },
    panelWidth: { value: 8 },
  };
  const material = new THREE.MeshStandardMaterial({
    color: '#ded4c3',
    roughness: .86,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 galleryPosition;'
    ).replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ngalleryPosition = (modelMatrix * vec4(position,1.)).xyz;'
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 galleryPosition;
      uniform float panelType;
      uniform float panelWidth;
      float seam(float p, float grid) {
        float d = abs(fract(p/grid + .5)-.5)*grid;
        return 1. - smoothstep(.007,.021,d);
      }`
    ).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p=galleryPosition;
      float sideDistance = panelWidth*.5-abs(p.x);
      float heightDistance = 4.-abs(p.y);
      float rearDistance = p.z+12.;
      float occlusion=0.;
      float grout=0.;
      float panelTint=0.;
      float a;
      float b;
      if (panelType < .5) {
        a = p.z; b=p.y;
        occlusion=.28*exp(-heightDistance*2.1)+.22*exp(-rearDistance*1.75);
        grout=max(seam(a,3.),seam(b+2.,4.)*.78);
      } else if(panelType<1.5) {
        a=p.x; b=p.z;
        occlusion=.29*exp(-sideDistance*1.6)+.28*exp(-rearDistance*1.8);
        grout=max(seam(a,2.7),seam(b,3.));
      } else {
        a=p.x; b=p.y;
        occlusion=.34*exp(-sideDistance*1.6)+.28*exp(-heightDistance*1.8);
        grout=max(seam(a,2.7),seam(b+2.,4.)*.80);
      }
      panelTint = fract(sin(dot(floor(vec2(a,b)/vec2(2.7,3.)),vec2(12.9898,78.233))) * 43758.5453)-.5;
      float grain=fract(sin(dot(p.xy+p.yz,vec2(12.9898,78.233)))*43758.5453)-.5;
      float diffuse=(1.-occlusion)*(1.-grout*.31)*(1.+panelTint*.035+grain*.017);
      diffuseColor.rgb*=diffuse;
    `);
  };
  material.customProgramCacheKey = () => 'gallery-panels-' + type;
  return { material, uniforms };
}

export function gallery(scene) {
  const sideStyle = wallMaterial(0);
  const horizontalStyle = wallMaterial(1);
  const rearStyle = wallMaterial(2);
  const floorStyle = wallMaterial(1);
  floorStyle.material.color.set('#bfb2a1');
  const createPlane = (style) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1),style.material);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const left = createPlane(sideStyle);
  const right = createPlane(sideStyle);
  const ceiling = createPlane(horizontalStyle);
  const floor = createPlane(floorStyle);
  const back = createPlane(rearStyle);
  left.rotation.y = Math.PI*.5;
  right.rotation.y = -Math.PI*.5;
  ceiling.rotation.x = Math.PI*.5;
  floor.rotation.x = -Math.PI*.5;
  left.scale.set(depth,8,1);
  right.scale.copy(left.scale);

  const hemi = new THREE.HemisphereLight('#fff5e6','#837a71',1.5);
  scene.add(hemi);

  const key = new THREE.DirectionalLight('#fff1d7',3.1);
  key.position.set(-5.5,9,8);
  key.target.position.set(.5,-2,-5.5);
  key.castShadow = true;
  const shadowSize = matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -12;
  key.shadow.camera.near = .5;
  key.shadow.camera.far = 43;
  key.shadow.normalBias = .028;
  key.shadow.bias = -.00012;
  key.shadow.radius = 4;
  scene.add(key,key.target);

  const fill = new THREE.DirectionalLight('#e2e9f3',.60);
  fill.position.set(4,1.4,10);
  fill.target.position.set(-1,0,-4);
  scene.add(fill,fill.target);
  const bounce = new THREE.PointLight('#f3d3be',12,17,2.0);
  bounce.position.set(1,-2.4,-5.5);
  scene.add(bounce);

  let width = 0;
  return (_elapsed, aspect = 1.5) => {
    const nextWidth = 8 * aspect;
    if (Math.abs(width-nextWidth)<.001) return;
    width=nextWidth;
    left.position.set(-width*.5,0,-depth*.5);
    right.position.set(width*.5,0,-depth*.5);
    ceiling.position.set(0,4,-depth*.5);
    floor.position.set(0,-4,-depth*.5);
    back.position.set(0,0,-depth);
    ceiling.scale.set(width,depth,1);
    floor.scale.set(width,depth,1);
    back.scale.set(width,8,1);
    for(const style of [sideStyle,horizontalStyle,floorStyle,rearStyle]){
      style.uniforms.panelWidth.value=width;
    }
  };
}
