import * as T from 'three'

const screenVS = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const filterFS = [
  'uniform sampler2D src; uniform vec2 stepUV; uniform float threshold; varying vec2 vUv;',
  'vec3 tap(vec2 p){vec3 c=texture2D(src,p).rgb; return c*smoothstep(threshold-.225,threshold+.25,max(c.r,max(c.g,c.b)));}',
  'void main(){vec3 c=tap(vUv)*.25;',
  'c+=.25*(tap(vUv+stepUV*1.38)+tap(vUv-stepUV*1.38));',
  'c+=.095*(tap(vUv+stepUV*3.15)+tap(vUv-stepUV*3.15));',
  'c+=.03*(tap(vUv+stepUV*5.15)+tap(vUv-stepUV*5.15));',
  'gl_FragColor=vec4(c,1.);}',
].join('\n')
const finishFS = [
  'varying vec2 vUv; uniform sampler2D src,glow; uniform float boost,hit,bloom,grain,tick,scrape;uniform vec2 impactDir;',
  'float rnd(vec2 v){return fract(52.98213*fract(dot(v,vec2(.06711056,.00583715))));}',
  'void main(){',
  'vec2 d=vUv-.5;float radius=dot(d,d);',
  'vec2 u=vUv; vec3 col=texture2D(src,u).rgb;',
  'if(boost+hit>.005){vec2 off=d*radius*(boost*.032+hit*.024); col.r=texture2D(src,u+off).r; col.b=texture2D(src,u-off).b;}',
  'if(bloom>0.) {vec3 g=texture2D(glow,u).rgb; col+=g*(.39+boost*.22)*bloom;}',
  'float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,1.065);',
  'col*=1.-.76*pow(radius,1.05);',
  'float edge=dot(d,impactDir);',
  'float clipHit=smoothstep(-.17,.48,edge);',
  'col+=radius*radius*(hit*(.27+clipHit*2.34)*vec3(1.65,.086,.025)+boost*vec3(.0,.17,.51));',
  'col+=vec3(.18,.048,.003)*abs(scrape)*smoothstep(.26,.55,d.x*sign(scrape));',
  'gl_FragColor=vec4(col,1.);',
  '#include <colorspace_fragment>',
  'gl_FragColor.rgb+=(rnd(gl_FragCoord.xy+tick)-.5)*grain;',
  '}',
].join('\n')

export function wetRoad(art, course, mirror) {
  return new T.ShaderMaterial({
    uniforms: {
      pavement: { value: art.surface },
      mirror: { value: mirror.texture },
      projection: { value: new T.Matrix4() },
      reflectOn: { value: true },
      themeL: { value: new T.Color(course.color) },
      themeR: { value: new T.Color(course.accent) },
      fogColor: { value: new T.Color(course.fog) },
      warm: { value: course.id === 1 ? 1 : course.id === 6 ? 0.68 : 0 },
      deck: { value: false },
    },
    side: T.DoubleSide,
    vertexShader: [
      'uniform mat4 projection; varying vec4 proj; varying vec2 vUv; varying float dist;',
      'void main(){vUv=uv; vec4 world=modelMatrix*vec4(position,1.); proj=projection*world;',
      'vec4 view=viewMatrix*world;dist=-view.z;gl_Position=projectionMatrix*view;}',
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D pavement,mirror; uniform vec3 themeL,themeR,fogColor;',
      'uniform bool reflectOn,deck; uniform float warm; varying vec4 proj; varying vec2 vUv; varying float dist;',
      'void main(){',
      'vec3 mat=texture2D(pavement,vUv).rgb;float q=mat.r;float d=abs(.5-vUv.x)*2.;',
      'vec3 paint=mix(vec3(.011,.016,.043),vec3(.051,.026,.046),warm);',
      'vec3 col=paint*(.24+q*1.8);',
      'float grain=texture2D(pavement,vec2(vUv.x*1.57,vUv.y*.37)).r;',
      'vec3 edge=mix(themeL,themeR,smoothstep(.28,.72,vUv.x));',
      'float pole=pow(.5+.5*cos(vUv.y*9.18),3.);',
      'col+=edge*(.005+.142*pow(d,5.))*(.17+q)*(1.+.82*pole);',
      'if(reflectOn && proj.w>0.){',
      'vec2 uv=.5+.5*proj.xy/proj.w; float dx=(mat.g-.5);',
      'uv+=vec2((q-.4)*.012,.037*dx+(grain-.35)*.041)*clamp(25./max(1.,dist),.35,1.);',
      'float blend=smoothstep(.0,.065,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));',
      'vec3 reflected=texture2D(mirror,uv).rgb;',
      'reflected=(reflected*2.+texture2D(mirror,uv+vec2(0.,.013)).rgb+texture2D(mirror,uv-vec2(0.,.013)).rgb)*.25;',
      'float amount=.44*(1.-warm*.37)*(1.-.42*smoothstep(25.,160.,dist));',
      'col+=reflected*amount*blend*clamp(1.37-q*1.35,.23,1.);',
      '} else {col+=edge*pow(d,3.)*.12*(.25+grain+pole);}',
      'if(!deck)col=mix(col,vec3(.56,.68,.82),mat.b*.89);',
      'else col*=.68; col+=vec3(.008,.008,.018)*q;',
      'col=mix(col,fogColor,smoothstep(35.,390.,dist)); gl_FragColor=vec4(col,1.);',
      '#include <tonemapping_fragment>',
      '#include <colorspace_fragment>',
      '}',
    ].join('\n'),
  })
}

export class Pipeline {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({
      canvas,
      alpha: false,
      powerPreference: 'high-performance',
      antialias: false,
    })
    this.r.outputColorSpace = T.SRGBColorSpace
    this.r.info.autoReset = false
    const rt = (depth = true) =>
      new T.WebGLRenderTarget(16, 16, { depthBuffer: depth, colorSpace: T.SRGBColorSpace })
    this.color = rt()
    this.mirror = rt()
    this.blurA = rt(false)
    this.blurB = rt(false)
    this.mirrorCam = new T.PerspectiveCamera()
    this.clip = new T.Matrix4()
    this.filter = new T.ShaderMaterial({
      vertexShader: screenVS,
      fragmentShader: filterFS,
      uniforms: {
        src: { value: this.color.texture },
        stepUV: { value: new T.Vector2() },
        threshold: { value: 0.47 },
      },
    })
    this.finish = new T.ShaderMaterial({
      vertexShader: screenVS,
      fragmentShader: finishFS,
      uniforms: {
        src: { value: this.color.texture },
        glow: { value: this.blurB.texture },
        boost: { value: 0 },
        hit: { value: 0 },
        impactDir: { value: new T.Vector2() },
        scrape: { value: 0 },
        bloom: { value: 1 },
        grain: { value: 0.009 },
        tick: { value: 0 },
      },
    })
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.filter)
    this.quad.frustumCulled = false
    this.screen = new T.Scene()
    this.screen.add(this.quad)
    this.screenCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.width = 0
    this.height = 0
  }
  setSize(w, h, quality, scale = 1) {
    this.quality = quality
    const target = [660000, 1550000, 2650000][quality]
    const dpr = Math.min(devicePixelRatio, quality === 2 ? 1.75 : 1.32, Math.sqrt(target / (w * h))) * scale
    const width = Math.max(2, Math.round(w * dpr)),
      height = Math.max(2, Math.round(h * dpr))
    const aa = quality === 2 ? Math.min(4, this.r.capabilities.maxSamples) : 0
    if (this.width === width && this.height === height && this.color.samples === aa) return
    this.width = width
    this.height = height
    this.r.setSize(width, height, false)
    if (this.color.samples !== aa) {
      this.color.samples = aa
      this.color.dispose()
    }
    this.color.setSize(width, height)
    const ratio = quality === 2 ? 0.55 : 0.4
    this.mirror.setSize(Math.ceil(width * ratio), Math.ceil(height * ratio))
    for (const target of [this.blurA, this.blurB]) target.setSize(Math.ceil(width / 4), Math.ceil(height / 4))
  }

  render(scene, cam, surface, ground, normal, fx) {
    const r = this.r
    r.info.reset()
    cam.updateMatrixWorld(true)
    const uniforms = surface.material.uniforms
    uniforms.reflectOn.value = this.quality > 0
    if (this.quality > 0) {
      // Reflect the chase camera in the local tangent plane. The UV projection
      // accounts for banking and elevation instead of flipping screen pixels.
      const m = this.mirrorCam
      m.layers.set(0)
      m.layers.enable(this.quality === 2 ? 1 : 2)
      const pos = cam.position.clone().sub(ground).reflect(normal).add(ground)
      const fwd = cam.getWorldDirection(new T.Vector3()).reflect(normal)
      m.position.copy(pos)
      m.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(normal)
      m.lookAt(fwd.add(pos))
      m.projectionMatrix.copy(cam.projectionMatrix)
      m.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
      m.updateMatrixWorld(true)
      uniforms.projection.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse)
      const hidden = surface.userData.exclude || []
      for (const o of hidden) o.visible = false
      surface.visible = false
      r.setRenderTarget(this.mirror)
      r.render(scene, m)
      surface.visible = true
      for (const o of hidden) o.visible = true
    }
    r.setRenderTarget(this.color)
    r.render(scene, cam)
    if (this.quality > 0) {
      this.quad.material = this.filter
      const u = this.filter.uniforms
      u.threshold.value = 0.49
      u.src.value = this.color.texture
      u.stepUV.value.set(1 / this.blurA.width, 0)
      r.setRenderTarget(this.blurA)
      r.render(this.screen, this.screenCam)
      u.threshold.value = -0.28
      u.src.value = this.blurA.texture
      u.stepUV.value.set(0, 1 / this.blurA.height)
      r.setRenderTarget(this.blurB)
      r.render(this.screen, this.screenCam)
    }
    const u = this.finish.uniforms
    u.bloom.value = this.quality > 0 ? 1 : 0
    u.boost.value = fx.boost
    u.hit.value = fx.hit
    u.impactDir.value.set(fx.hitSide || 0, fx.hitForward || 0)
    u.scrape.value = fx.scrape || 0
    u.tick.value = Math.floor(fx.time * 28) % 131
    u.grain.value = fx.reduced ? 0 : 0.01
    this.quad.material = this.finish
    r.setRenderTarget(null)
    r.render(this.screen, this.screenCam)
  }
}
