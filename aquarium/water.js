import * as THREE from 'three';

const random = (i) => {
  const n = Math.sin(i * 127.1 + 18.17) * 43758.5453;
  return n - Math.floor(n);
};

export function water(scene) {
  const uniforms = { time: { value: 0 } };
  const background = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.99999, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        varying vec2 vUv;
        float sq(float x) { return x*x; }
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
              mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
        }
        float fbm(vec2 p) {
          return .53*noise(p)+.27*noise(p*2.03)+.13*noise(p*4.11)+.07*noise(p*8.12);
        }
        void main() {
          vec2 uv = vUv;
          float y = uv.y, x = uv.x;
          float t = time*.11;
          vec3 deep = vec3(.003,.012,.033);
          vec3 teal = vec3(.015,.24,.29);
          vec3 aqua = vec3(.02,.51,.52);
          float depth = pow(y,2.15);
          float glow = exp(-sq((x-.41)*2.15))*.7 + .3;
          float mist = fbm(vec2(x*5.+t*.11,y*5.-t*.22));
          vec3 c = deep + teal * depth * glow * (.50+mist*.58);
          c += aqua * pow(y,5.0)*glow*.34;
          float slope = (x-.38) - (1.-y)*.34;
          float beam = 0.;
          beam += exp(-sq((slope+.08 + .021*sin(t)) / .073))*.41;
          beam += exp(-sq((slope-.04 + .013*sin(t*1.8)) / .036))*.68;
          beam += exp(-sq((slope-.17 - .015*sin(t*1.4)) / .065))*.21;
          beam += exp(-sq((slope+.21 - .018*cos(t)) / .026))*.20;
          beam *= pow(y,.95)*(.4+mist*.60);
          c += vec3(.032,.46,.44)*beam*.40;
          float nebula = fbm(vec2(x*8.3 + t*.13,y*4.3));
          c += vec3(.005,.052,.063)*nebula*depth;
          float wave1 = sin((x*30. + sin(x*53.+t)*.8 + t)*.84);
          float wave2 = sin(x*55.-t*1.30+y*23.);
          float crest = .969 + .008*wave1 + .004*wave2;
          float ripple = exp(-sq((y-crest)*120.));
          float rippleNoise = .32+.68*noise(vec2(x*76.,t*.85));
          c += vec3(.12,.63,.62)*ripple*rippleNoise*glow*.19;
          c += vec3(.028,.17,.19)*exp(-sq((y-.91)*13.))*glow*.47;
          float vignette = 1.-.42*pow(abs(x-.5)*2.,2.3);
          c *= vignette;
          c += (hash(gl_FragCoord.xy)-.5)*.006;
          gl_FragColor = vec4(max(c,0.),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  background.frustumCulled = false;
  background.renderOrder = -1000;
  scene.add(background);

  const count = 840;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random(i * 5) - 0.5) * 36;
    positions[i * 3 + 1] = (random(i * 5 + 1) - 0.5) * 16;
    positions[i * 3 + 2] = -14 + random(i * 5 + 2) * 16;
    sizes[i] = .55 + Math.pow(random(i * 5 + 3), 3) * 3.1;
    seeds[i] = random(i * 5 + 4);
  }
  const particles = new THREE.BufferGeometry();
  particles.setAttribute('position',new THREE.BufferAttribute(positions,3));
  particles.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));
  particles.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
  const particulate = new THREE.Points(particles,new THREE.ShaderMaterial({
    uniforms,
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float time;
      attribute float aSeed;
      attribute float aSize;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vec3 p = position;
        p.x += sin(aSeed*15.+time*.13)*.31 + sin(time*.035)*.16;
        p.y += sin(aSeed*29.+time*.18)*.24;
        p.z += cos(aSeed*50.+time*.11)*.27;
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp(aSize*38./-mv.z, 1.45, 7.8);
        if (aSeed>.965) gl_PointSize = clamp(aSize*62./-mv.z,3.,14.5);
        vAlpha = (.38+.62*aSeed)*(.55+.45*sin(aSeed*65.+time*.32));
        vAlpha *= (1.-smoothstep(6.,27.,-mv.z));
        vSeed = aSeed;
      }
    `,
    fragmentShader:`
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vec2 p = gl_PointCoord-.5;
        float d=dot(p,p)*4.;
        float a=exp(-d*5.)*(1.-smoothstep(.25,1.,d))*vAlpha;
        vec3 col=mix(vec3(.26,.72,.78),vec3(.79,.91,.83),vSeed);
        if (vSeed>.965) {
          col=vec3(.13,.75,.73);
          a=exp(-d*2.4)*(1.-smoothstep(.48,1.,d))*.34;
        }
        gl_FragColor=vec4(col,a*.94);
        #include <colorspace_fragment>
      }
    `
  }));
  scene.add(particulate);

  // Receding reef profiles break the corners of the frame.
  const reefMaterials = ['#103746', '#082431', '#061724'].map(color =>
    new THREE.MeshBasicMaterial({ color, fog: false }));
  for (let layer = 0; layer < 3; layer++) {
    const z = -12 + 4.7 * layer;
    const outline = new THREE.Shape();
    const base = -9.5 + layer * 1.55;
    const outer = 30;
    const cornerHeight = 4.2 - layer * .35;
    outline.moveTo(-outer,-40);
    for (let i=0; i<=300; i++) {
      const x = -outer+2*outer*i/300;
      const edge = Math.abs(x);
      const rise = THREE.MathUtils.smoothstep(edge,2.3-layer*.38,10.5-layer*1.55);
      const rough = (random(i*7+layer*701)-.5)*.19;
      const taper = THREE.MathUtils.smoothstep(edge,1,6);
      const profile = rise*cornerHeight
        + Math.sin(x*1.3+layer)*.23*taper
        + Math.sin(x*3.23+layer)*.10*taper
        + rough*taper;
      outline.lineTo(x,base + profile);
    }
    outline.lineTo(outer,-40);
    outline.closePath();
    const reef = new THREE.Mesh(new THREE.ShapeGeometry(outline),reefMaterials[layer]);
    reef.position.z=z;
    scene.add(reef);
  }

  // Slender fronds have tapered curved leaves, kept to the sides.
  const kelp = [];
  for(const side of [-1,1]) {
    for(let i=0; i<13; i++) {
      const seed = i+(side+1)*36;
      const height = .45+random(seed+55)*1.8;
      const base = new THREE.Group();
      const x = side*(4.7+random(seed+2)*3.5);
      const slope = THREE.MathUtils.smoothstep(Math.abs(x),1.54,7.4);
      const reefHeight = -6.4 + slope*3.5 + Math.sin(x*1.3+2)*.23
        + Math.sin(x*3.23+2)*.10;
      base.position.set(x,reefHeight-.21,-2.3+random(seed+97)*.15);
      const color = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setRGB(.012,.045+random(seed+91)*.024,.066),
        side: THREE.DoubleSide, fog:false
      });
      const curve = new THREE.Shape();
      const bend = (random(seed+77)-.5)*.62;
      curve.moveTo(-.025,0);
      curve.bezierCurveTo(-.05,height*.38,bend-.04,height*.75,bend,height);
      curve.bezierCurveTo(bend+.07,height*.74,.06,height*.33,.025,0);
      curve.closePath();
      base.add(new THREE.Mesh(new THREE.ShapeGeometry(curve),color));
      for (let k=1;k<=6;k++) {
        const p=k/8;
        const leaf = new THREE.Shape();
        const sign=k%2?1:-1;
        const len= (.13+(1-p)*.18);
        leaf.moveTo(0,0);
        leaf.quadraticCurveTo(sign*len*.8,.09,sign*len,.28);
        leaf.quadraticCurveTo(sign*len*.34,.24,0,0);
        leaf.closePath();
        const m=new THREE.Mesh(new THREE.ShapeGeometry(leaf),color);
        m.position.set(bend*p*p,height*p,0);
        base.add(m);
      }
      kelp.push({base,seed});
      scene.add(base);
    }
  }

  // Tiny shapes at depth suggest schools passing through the light.
  const fishGeometry = new THREE.ShapeGeometry((() => {
    const shape=new THREE.Shape();
    shape.moveTo(.13,0);
    shape.quadraticCurveTo(.04,.061,-.09,.017);
    shape.lineTo(-.155,.059);
    shape.lineTo(-.145,-.059);
    shape.lineTo(-.09,-.017);
    shape.quadraticCurveTo(.04,-.061,.13,0);
    shape.closePath();
    return shape;
  })());
  const fish = [];
  const fishMaterial = new THREE.MeshBasicMaterial({
    color:'#082e44',transparent:true,opacity:.64,fog:false,side:THREE.DoubleSide
  });
  for(let school=0;school<3;school++) {
    const group=new THREE.Group();
    const sign=school===1?-1:1;
    for(let i=0;i<17;i++){
      const seed=i+school*89;
      const m=new THREE.Mesh(fishGeometry,fishMaterial);
      m.position.set((random(seed+901)-.5)*2.4,(random(seed+923)-.5)*.72,random(seed+87)*.5);
      m.scale.setScalar(.46+random(seed+70)*.51);
      m.rotation.y=sign===1?0:Math.PI;
      group.add(m);
    }
    scene.add(group);
    fish.push({ group,school,sign });
  }

  return (t) => {
    uniforms.time.value=t;
    for(const {base,seed} of kelp) base.rotation.z = Math.sin(t*.38+seed*.71)*.10;
    for(const {group,school,sign} of fish) {
      group.position.set(sign*(((t*.19+school*9.7)%34)-17),
        [3.7,.95,2.15][school]+Math.sin(t*.28+school)*.11,
        -10-school*1.7);
      for(let j=0;j<group.children.length;j++) {
        const m=group.children[j];
        m.rotation.z=Math.sin(t*1.5+j*.89)*.12;
        m.scale.x=(.46+random(j+school*89+70)*.51)*(.95+.05*Math.sin(t*6+j));
      }
    }
  };
}
