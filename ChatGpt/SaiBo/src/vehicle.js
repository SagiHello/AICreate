import * as T from 'three'
import { Batch, plain, glowPlane, flare, canvasTexture } from './geometry.js'
import { paints, TAU, clamp, damp } from './circuits.js'
import { contour, shellSurfaces, greenhouse, flanks, sides } from './coachwork.js'
import { aero, fascias } from './fascia.js'
import { rim, caliper } from './wheels.js'

// Local-space clear coat. Long luminous strips follow the curvature even as
// the inspector orbits around the car. The two broad key lights stay fixed,
// narrow signs and reflected windows scroll with distance along the road.
function enamel(glass = false) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { uTime: { value: 0 }, uGlass: { value: glass ? 1 : 0 }, uWarm: { value: 0 } },
    vertexShader: `
      varying vec3 base,N0,eye,local;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        local=position; base=color; N0=normal;
        eye=(-mv.xyz)*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec3 base,N0,eye,local;
      uniform float uTime,uGlass,uWarm;
      float band(float x,float w){float a=fwidth(x)+.002;return 1.-smoothstep(w*.52-a,w+a,abs(x));}
      float rectLight(vec3 q,float hi,float spread){
        return band(q.y-hi,spread)*smoothstep(.03,.52,abs(q.x));
      }
      void main(){
        vec3 V=normalize(eye),N=normalize(N0);
        if(dot(N,V)<0.)N=-N;
        vec3 R=reflect(-V,N);
        float fresnel=pow(clamp(1.-dot(N,V),0.,1.),4.);
        vec3 cool=mix(vec3(.012,.57,1.),vec3(1.,.36,.081),uWarm);
        vec3 hot=mix(vec3(1.,.018,.317),vec3(1.,.046,.02),uWarm);
        vec3 signColor=mix(cool,hot,smoothstep(-.65,.55,R.x+.32*R.z));
        vec3 key=vec3(.77,.865,1.);
        float t=uTime;
        float up=max(0.,N.y);
        float ambient=.322+.342*up+.041*N.z;
        float bounce=.128*smoothstep(.16,.89,N.y)-.034*N.x;
        float ao=smoothstep(.07,.577,local.y);
        vec3 diffuse=base*vec3(.99,.989,1.025)*(.62+.38*ao)*(ambient+bounce);
        // A moving city with a dark horizon, luminous mullions and a soft sky.
        float lon=atan(R.z,R.x);
        float az=lon*3.1831+local.z*.1+t*.56;
        float lane=fract(az);
        float lights=smoothstep(.17,.24,lane)*(1.-smoothstep(.71,.78,lane));
        float skyline=sin(floor(az)*47.51);
        float pane=step(.3,fract(az*7.))*smoothstep(.05,.43,fract(R.y*25.));
        float city=smoothstep(-.2,.09,R.y)*(1.-smoothstep(.33+.16*skyline,.37+.16*skyline,R.y));
        float glow=rectLight(R,.05+.13*R.z,.058)+.33*rectLight(R,.179+.13*R.z,.021);
        float strip=band(R.y+.21*R.z-.533,.037)*(.57+.43*max(R.x,0.));
        float roof=band(R.z+.21*R.x+.27,.064)*smoothstep(.31,.61,R.y);
        float soft=band(R.x+.19*R.z-.24,.283)*smoothstep(.43,.83,R.y);
        float warmKey=band(R.z-.75,.16)*smoothstep(.3,.8,R.y);
        float glint=band(1.-dot(R,normalize(vec3(-.52,.75,-.39))),.003);
        vec3 glassSky=mix(vec3(.018,.024,.053),vec3(.16,.29,.53),smoothstep(.22,.96,R.y));
        vec3 env=glassSky+city*(.092+lights*.28+pane*.082)*signColor
                 +signColor*(glow*(.79+.45*lights)+.22*band(lane-.39,.062)*city+.043)
                 +key*(strip*1.43+roof*1.4+.24*soft+.52*warmKey+glint*3.2);
        diffuse*=1.-.171*smoothstep(.5,.99,min(base.r,min(base.g,base.b)));
        vec3 col=diffuse+env*(.189+fresnel*.48);
        col+=base*(.15*strip+.3*roof+.052*soft);
        col+=mix(cool,hot,smoothstep(-.2,.22,N.x))*(.024+.118*fresnel)*abs(N.x);
        if(uGlass>.5){
          col=base*.57+env*(.118+.33*fresnel)+key*.017*up;
          col+=vec3(.008,.018,.032)*smoothstep(.7,1.21,local.y);
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function createVehicle(model, paint, maps, { ghost = false, simple = false } = {}) {
  const group = new T.Group(),
    body = new T.Group()
  group.add(body)
  const shell = new Batch(),
    detail = new Batch(),
    lamps = new Batch(),
    glass = new Batch(),
    wing = new Batch()
  const [, color, accent] = paints[paint]
  const shape = contour(model),
    parts = { shell, detail, lamps, glass, wing, color, accent, simple }
  shellSurfaces(parts, shape)
  greenhouse(parts, shape)
  flanks(parts, shape)
  const { port } = fascias(parts, shape)
  aero(parts, shape)
  const ghostMat = ghost
    ? new T.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        side: T.DoubleSide,
        vertexShader: `varying vec3 eye,N;
           void main(){
             vec4 mv=modelViewMatrix*vec4(position,1.);
             eye=-mv.xyz;
             N=normalMatrix*normal;
             gl_Position=projectionMatrix*mv;
           }`,
        fragmentShader: [
          'varying vec3 eye,N; void main(){',
          'float rim=pow(1.-clamp(abs(dot(normalize(N),normalize(eye))),0.,1.),1.65);',
          'float line=step(.46,fract(gl_FragCoord.y/4.));',
          'float farTint=smoothstep(14.,67.,length(eye));',
          'vec3 paint=mix(vec3(.25,.034,.76),vec3(.56,.21,1.),line);',
          'paint=mix(paint,vec3(1.,.79,1.5),clamp(rim*1.35+.23*farTint,0.,1.));',
          'gl_FragColor=vec4(paint,min(.97,.49+.14*line+.43*rim+.12*farTint));',
          '#include <colorspace_fragment>',
          '}',
        ].join('\n'),
      })
    : null
  const paintMat = ghostMat || enamel(),
    windowMat = ghostMat || enamel(true)
  const details = ghostMat || plain()
  const brake = ghostMat || plain()
  shell.put(body, paintMat, true)
  glass.put(body, windowMat, true)
  detail.put(body, details, ghost)
  lamps.put(body, brake, ghost)

  const airbrake = wing.put(body, details, ghost)
  const wheels = [],
    brakes = []

  const radius = shape.radius
  for (const s of sides) {
    const geo = rim(s, shape, simple)
    const cal = simple ? null : caliper(s, shape, accent)
    for (const z of shape.axles) {
      const wheel = new T.Mesh(geo, details)
      const x = shape.at(z).w - 0.151
      wheel.position.set(s * x, radius, z)
      group.add(wheel)
      wheels.push(wheel)
      if (cal) {
        const pad = new T.Mesh(cal, details)
        pad.position.copy(wheel.position)
        group.add(pad)
        brakes.push(pad)
      }
    }
  }
  const ground = new T.Group()
  const tails = [],
    jets = []
  if (!ghost) {
    group.add(ground)
    glowPlane(ground, maps.shadow, 0, 0.038, 0, 3.34, 5.99, '#00000b', 0.98, true)
    glowPlane(ground, maps.shine, 0, 0.056, 0.46, 3.86, 7.3, accent, 0.28)
    for (const s of sides) {
      tails.push(flare(body, maps.shine, s * 0.636, 0.693, shape.rear + 0.115, 1.249, 0.369, '#ff0028', 0.76))
      if (!simple) {
        const reflected = glowPlane(ground, maps.shine, s * 0.663, 0.047, 2.69, 1.03, 3.95, '#ff0832', 0.65)
        tails.push(reflected)
        glowPlane(ground, maps.shine, s * 0.59, 0.041, -4.18, 2.8, 6.9, '#a0cdff', 0.34)
        flare(
          body,
          maps.shine,
          s * 0.772,
          [0.781, 0.704, 0.55, 0.663][model],
          shape.front + [0.24, 0.399, 0.061, 0.284][model],
          0.76,
          0.272,
          '#8afaff',
          0.93
        )
      }
      const x = s * port[0]
      const jetsGroup = new T.Group()
      jetsGroup.position.set(x, port[1], port[2])
      body.add(jetsGroup)
      for (const [rad, length, c, op] of [
        [0.081, 0.66, '#dfffff', 0.98],
        [0.128, 1.06, '#09dafa', 0.61],
        [0.166, 1.36, '#385aff', 0.32],
      ]) {
        const geo = new T.ConeGeometry(rad, length, 10)
        const mesh = new T.Mesh(
          geo,
          new T.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: op,
            depthWrite: false,
            blending: T.AdditiveBlending,
          })
        )
        mesh.rotation.x = Math.PI / 2
        mesh.position.z = length / 2
        jetsGroup.add(mesh)
      }
      flare(jetsGroup, maps.shine, 0, 0.06, 0.3, 1.08, 0.71, '#12dfff', 0.9)
      glowPlane(jetsGroup, maps.shine, 0, -0.216, 1.21, 1.26, 3.47, '#00b8ff', 1)
      jetsGroup.visible = false
      jets.push(jetsGroup)
    }
    if (!simple) {
      const plate = canvasTexture(256, 56, (ctx, w, h) => {
        ctx.fillStyle = '#070817'
        ctx.fillRect(0, 0, w, h)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = 'italic 900 40px Arial'
        ctx.fillStyle = '#f7f8ff'
        ctx.fillText('NEON', 65, 31, 111)
        ctx.fillStyle = accent
        ctx.fillText('APEX', 193, 31, 107)
      })
      const badge = new T.Mesh(new T.PlaneGeometry(0.449, 0.098), new T.MeshBasicMaterial({ map: plate }))
      badge.position.set(0, 0.487, shape.rear + 0.092)
      body.add(badge)
    }
  }

  let spin = 0,
    pitch = 0,
    roll = 0,
    lift = 0
  function animate(obj, dt, t, warm = 0) {
    const speed = obj.speed || 0,
      s = obj.steer || 0,
      slide = obj.slide || 0
    spin = (spin - (speed * dt) / radius) % TAU
    for (const [i, m] of wheels.entries()) {
      m.rotation.order = 'YXZ'
      m.rotation.x = spin
      m.rotation.y = m.position.z < 0 ? -s * (0.285 - 0.511 * slide) : 0
      if (brakes[i]) brakes[i].rotation.y = m.rotation.y
    }
    pitch = damp(pitch, obj.braking && speed > 3 ? -0.018 : obj.boosting ? 0.01 : 0, 12, dt)
    roll = damp(roll, s * 0.028 * clamp(speed / 35, 0, 1), 10, dt)
    const compression = obj.compression || 0
    body.position.y = compression
      ? (-(obj.landingForce || 0) * 0.106 * Math.sin((0.26 - compression) * 25) * compression) / 0.26
      : 0
    body.rotation.z = roll + (obj.impactRoll || 0)
    body.rotation.x = pitch + (obj.impactPitch || 0)
    if (airbrake) {
      lift = damp(lift, clamp((speed - 19) / 34, 0, 1), 6, dt)
      airbrake.position.y = lift * 0.161
      const angle = obj.braking ? -0.149 * lift : 0
      airbrake.rotation.x = angle
      airbrake.position.y += Math.sin(angle) * 2.2
      airbrake.position.z = 2.2 * (1 - Math.cos(angle)) + 1.06 * Math.sin(-angle)
    }
    if (ghost) return
    for (const m of [paintMat, windowMat]) {
      m.uniforms.uTime.value = (obj.s || 0) * 0.04 + t * 0.049
      m.uniforms.uWarm.value = warm
    }
    for (const light of tails) light.material.opacity = obj.braking ? 0.998 : 0.515 + Math.sin(t * 8) * 0.022
    brake.color.setScalar(obj.braking ? 2.2 : 1)
    for (const jet of jets) {
      jet.visible = !!obj.boosting
      jet.scale.z = 0.89 + 0.2 * Math.sin(t * 77) + 0.061 * Math.cos(t * 113)
    }
  }
  const envelope = []
  if (!simple)
    for (const sign of sides) {
      for (let i = 0; i <= 18; i++) {
        const z = shape.front + ((shape.rear - shape.front) * i) / 18
        const section = shape.at(z)
        const x = sign * section.w
        envelope.push(new T.Vector3(x, 0.079, section.around(x)))
        envelope.push(new T.Vector3(x, section.roll, section.around(x)))
        envelope.push(new T.Vector3(...section.top(x * 0.8)))
      }
      for (const wheel of wheels) envelope.push(new T.Vector3(wheel.position.x, 0, wheel.position.z))
      for (const x of [0, 0.71, 0.95]) {
        envelope.push(new T.Vector3(sign * x, 0.075, shape.front - 0.142 + 0.24 * x ** 3))
        envelope.push(new T.Vector3(sign * x, 0.075, shape.rear + 0.19 - 0.22 * x ** 3))
      }
      envelope.push(new T.Vector3(sign * 0.64, [1.355, 1.239, 1.377, 1.251][model], 0.22))
      envelope.push(new T.Vector3(sign * 1.119, [1.443, 1.197, 1.276, 0.961][model], shape.rear - 0.1))
    }
  return { group, ground, body, wheels, envelope, animate }
}

// A single inexpensive mesh for distant traffic and the low-resolution
// reflection pass. The body and glass still follow the selected chassis.
// Camera layer 0 is shared, 1 for detail, 2 for balanced-quality mirrors.
export function raceLod(car, model, paint) {
  const b = new Batch(),
    shape = contour(model)
  const colour = paints[paint][1],
    frame = '#111728',
    glass = '#233454'
  const row = (z) => {
    const a = shape.at(z),
      w = a.w
    const p = [
      [-w, 0.134, a.around(w)],
      a.top(-w),
      a.top(-w * 0.76),
      a.top(0),
      a.top(w * 0.76),
      a.top(w),
      [w, 0.134, a.around(w)],
    ]
    return p
  }
  const sweep = (fn, start, end, n, tones) => {
    let last = fn(start)
    for (let j = 1; j <= n; j++) {
      const line = fn(start + ((end - start) * j) / n)
      for (let i = 0; i < line.length - 1; i++) b.quad(last[i], last[i + 1], line[i + 1], line[i], tones[i])
      last = line
    }
  }
  sweep(row, shape.front, shape.rear, 11, Array(6).fill(colour))
  for (const z of [shape.front, shape.rear]) b.polygon(row(z), colour)
  const canopy = (z) => {
    const a = shape.glassAt(-1, z),
      d = shape.glassAt(1, z)
    return [a.window(1), a.panel(0.92), d.panel(0.92), d.window(1)]
  }
  sweep(canopy, shape.z0, shape.z1, 7, [glass, glass, glass])
  b.box(0, 0.149, 0, 1.95, 0.142, shape.rear * 1.85, frame)
  b.box(0, 0.663, shape.rear, 1.72, 0.178, 0.062, frame)
  for (const side of [-1, 1]) {
    b.box(side * 0.602, 0.681, shape.rear + 0.038, 0.482, 0.079, 0.053, '#ff1334')
    b.box(side * 0.711, 0.553, shape.front, 0.412, 0.069, 0.036, '#bdeeff')
    for (const z of shape.axles) b.box(side * (shape.width - 0.126), 0.311, z, 0.289, 0.626, 0.555, frame)
  }
  if (model !== 3) b.box(0, [1.324, 1.195, 1.226][model], shape.rear - 0.09, 2.012, 0.073, 0.23, frame)
  const high = new T.Group()
  for (const obj of [...car.group.children]) high.add(obj)
  high.traverse((o) => o.layers.set(1))
  car.group.add(high)
  const low = b.put(car.group, plain())
  low.layers.set(2)
  car.distance = (gap, quality) => {
    const remote = gap > [40, 62, 96][quality]
    high.visible = !remote
    low.layers.set(remote ? 0 : 2)
    return !remote
  }
  return car
}
