// Motor dos efeitos 3D da mesa (28/12): uma cena three.js transparente por cima do mapa, com a
// câmera olhando de cima. O chão é o mapa (z = 0, 1 unidade = 1 px do mapa) e o que sobe vem na
// direção de quem olha, então tudo tem altura, luz e perspectiva de verdade.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export type V = THREE.Vector3
export type Cor = number
export const v3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
export const sorteio = (a: number, b: number) => a + Math.random() * (b - a)
export const suave = (k: number) => k * k * (3 - 2 * k)
export const chega = (k: number) => 1 - Math.pow(1 - k, 3)
export const parte = (k: number) => k * k * k
export const faixa = (k: number, a: number, b: number) => Math.min(1, Math.max(0, (k - a) / (b - a)))
const FOV = 32
const TAN = Math.tan((FOV / 2) * (Math.PI / 180))

const RUIDO = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ruido(p); p=p*2.03+17.1; a*=.5; } return s; }
`

// ---- Partículas ----
export type TipoParticula = 'brilho' | 'fagulha' | 'fumaca' | 'gota' | 'cinza' | 'fogo' | 'estrela' | 'cruz' | 'bolha'
const TIPO: Record<TipoParticula, number> = { brilho: 0, fagulha: 1, fumaca: 2, gota: 3, cinza: 4, fogo: 5, estrela: 6, cruz: 7, bolha: 8 }
export type Particula = {
  p: V; v?: V
  tam: [number, number]; cor: Cor | [Cor, Cor]; vida: number; tipo: TipoParticula
  alfa?: number; g?: number; arrasto?: number; giro?: number; turb?: number
  soma?: boolean // luz somada (senão, tinta normal por cima)
  chao?: boolean // para ao bater no chão
  puxa?: { p: V; forca: number; roda?: number }
}
type Viva = Particula & { t: number; vel: V; r: number; semente: number; c0: THREE.Color; c1: THREE.Color }

const LIMITE = 2600
const VERT_PONTO = /* glsl */ `
attribute float tamanho; attribute vec4 cor; attribute vec4 dado; // tipo, giro, semente, vida
uniform float escala; varying vec4 vCor; varying vec4 vDado;
void main(){ vCor=cor; vDado=dado; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(900.,tamanho*escala/-mv.z); }`
const FRAG_PONTO = /* glsl */ `
varying vec4 vCor; varying vec4 vDado; ${RUIDO}
void main(){
  vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float c=cos(vDado.y), s=sin(vDado.y); vec2 g=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);
  float t=vDado.x, k=vDado.w, r=length(q); vec3 cor=vCor.rgb; float a=0.;
  if(t<.5){ a=pow(max(0.,1.-r),2.2); cor=mix(cor,vec3(1.),pow(max(0.,1.-r*1.6),3.)*.75); }
  else if(t<1.5){ float d=length(g*vec2(1.,7.)); float h=max(0.,1.-d); a=pow(h,1.4)+pow(max(0.,1.-r),3.)*.22; cor=mix(cor,vec3(1.),pow(h,2.)*.8); }
  else if(t<2.5){ // fumaça com volume: a luz bate de cima à esquerda
    vec2 u=g*1.5+vDado.z*31.; float n=fbm(u+k*.8); float n2=fbm(u+vec2(.22,-.22)+k*.8);
    a=smoothstep(1.,.15,r+(.5-n)*1.0); vec3 nor=normalize(vec3(q*.75+(n-n2)*2.2,sqrt(max(.05,1.-r*r))));
    float l=clamp(dot(nor,normalize(vec3(-.5,.65,.6))),0.,1.); cor*=.42+.95*l; a*=.55+.6*n; }
  else if(t<3.5){ // gota: bolinha brilhante
    if(r>1.) discard; float z=sqrt(1.-r*r); vec3 n=vec3(q,z); float l=max(0.,dot(n,normalize(vec3(-.5,.6,.6))));
    cor=cor*(.35+.8*l)+vec3(1.)*pow(max(0.,dot(n,normalize(vec3(-.35,.45,.8)))),28.)*.85; a=smoothstep(1.,.88,r); }
  else if(t<4.5){ float n=ruido(g*2.6+vDado.z*50.); a=smoothstep(.75,.55,length(g*vec2(1.,1.7))+n*.45); cor*=.7+.5*n; }
  else if(t<5.5){ // labareda
    float n=fbm(vec2(g.x*1.7,g.y*1.3-k*2.2)+vDado.z*40.); float f=1.-r-(.62-n)*.95; a=smoothstep(0.,.35,f);
    vec3 quente=mix(cor,vec3(1.,.93,.65),smoothstep(.25,.8,f)*(1.-k)); cor=mix(quente,cor*.35,smoothstep(.45,1.,k)); }
  else if(t<6.5){ float e=max(0.,1.-abs(g.x)*9.)*max(0.,1.-abs(g.y))+max(0.,1.-abs(g.y)*9.)*max(0.,1.-abs(g.x)); a=e+pow(max(0.,1.-r),4.); cor=mix(cor,vec3(1.),min(1.,a*.6)); }
  else if(t<7.5){ vec2 b=abs(q); float d=min(max(b.x-.26,b.y-.8),max(b.y-.26,b.x-.8)); a=smoothstep(.06,-.03,d); float luz=.72+.45*clamp((q.y-q.x)*.6+.5,0.,1.); cor*=luz; cor+=vec3(.5)*smoothstep(.0,-.05,d)*smoothstep(-.13,-.05,d)*step(q.x,q.y); a=max(a,pow(max(0.,1.-r),2.)*.5); }
  else { float aro=smoothstep(.72,.95,r)*smoothstep(1.,.95,r); float bri=smoothstep(.28,.0,length(q-vec2(-.35,.4))); a=aro*.9+bri*.8+.16*step(r,.96); cor=mix(cor,vec3(1.),bri*.8); }
  a*=vCor.a; if(a<.004) discard; gl_FragColor=vec4(cor,a);
}`

// Luz pura: soma no mapa sem escurecer nada (a transparência do quadro não muda).
export function somar<T extends THREE.Material>(m: T): T {
  Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
  return m
}

class Particulas {
  vivas: Viva[] = []
  pontos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  constructor(cena: THREE.Scene, soma: boolean) {
    const g = new THREE.BufferGeometry()
    for (const [n, k] of [['position', 3], ['tamanho', 1], ['cor', 4], ['dado', 4]] as const) {
      const a = new THREE.BufferAttribute(new Float32Array(LIMITE * k), k)
      a.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(n, a)
    }
    const m = new THREE.ShaderMaterial({ vertexShader: VERT_PONTO, fragmentShader: FRAG_PONTO, transparent: true, depthWrite: false, uniforms: { escala: { value: 1 } } })
    if (soma) somar(m)
    this.pontos = new THREE.Points(g, m)
    this.pontos.frustumCulled = false
    this.pontos.renderOrder = soma ? 9 : 7
    cena.add(this.pontos)
  }
  por(p: Particula) {
    if (this.vivas.length >= LIMITE) return
    const [a, b] = Array.isArray(p.cor) ? p.cor : [p.cor, p.cor]
    this.vivas.push({ ...p, p: p.p.clone(), t: 0, vel: p.v?.clone() ?? v3(0, 0), r: Math.random() * 6.28, semente: Math.random(), c0: new THREE.Color(a), c1: new THREE.Color(b) })
  }
  passo(dt: number) {
    const g = this.pontos.geometry
    const pos = g.attributes.position.array as Float32Array, tam = g.attributes.tamanho.array as Float32Array
    const cor = g.attributes.cor.array as Float32Array, dado = g.attributes.dado.array as Float32Array
    let i = 0
    const ficam: Viva[] = []
    for (const x of this.vivas) {
      x.t += dt
      const k = x.t / x.vida
      if (k >= 1) continue
      ficam.push(x)
      if (x.arrasto) x.vel.multiplyScalar(Math.exp(-x.arrasto * dt))
      if (x.g) x.vel.z -= x.g * dt
      if (x.puxa) {
        const dx = x.puxa.p.x - x.p.x, dy = x.puxa.p.y - x.p.y, dz = x.puxa.p.z - x.p.z
        const d = Math.max(1, Math.hypot(dx, dy, dz)), f = (x.puxa.forca * dt) / d, w = ((x.puxa.roda ?? 0) * dt) / d
        x.vel.x += dx * f - dy * w
        x.vel.y += dy * f + dx * w
        x.vel.z += dz * f
      }
      if (x.turb) {
        x.vel.x += Math.sin(x.t * 5 + x.semente * 60) * x.turb * dt
        x.vel.y += Math.cos(x.t * 4.3 + x.semente * 90) * x.turb * dt
      }
      x.p.addScaledVector(x.vel, dt)
      if (x.chao && x.p.z <= 0 && x.vel.z < 0) {
        x.p.z = 0.5
        x.vel.set(0, 0, 0)
        x.g = 0
      }
      const j = i * 4
      pos.set([x.p.x, x.p.y, x.p.z], i * 3)
      tam[i] = x.tam[0] + (x.tam[1] - x.tam[0]) * chega(k)
      const mole = x.tipo === 'fumaca'
      cor[j] = x.c0.r + (x.c1.r - x.c0.r) * k
      cor[j + 1] = x.c0.g + (x.c1.g - x.c0.g) * k
      cor[j + 2] = x.c0.b + (x.c1.b - x.c0.b) * k
      cor[j + 3] = (x.alfa ?? 1) * Math.min(1, k * (mole ? 6 : 14)) * (x.tipo === 'gota' ? Math.min(1, (1 - k) * 4) : Math.pow(1 - k, mole ? 1.2 : 0.8))
      dado[j] = TIPO[x.tipo]
      dado[j + 1] = x.tipo === 'fagulha' ? Math.atan2(x.vel.y, x.vel.x) : x.r + (x.giro ?? 0) * x.t
      dado[j + 2] = x.semente
      dado[j + 3] = k
      i++
    }
    this.vivas = ficam
    g.setDrawRange(0, i)
    for (const n of ['position', 'tamanho', 'cor', 'dado']) {
      const a = g.attributes[n] as THREE.BufferAttribute
      a.updateRange.count = i * a.itemSize
      a.needsUpdate = i > 0
    }
  }
}

// ---- Materiais de desenho no plano (onda, golpe, espiral, poça…) ----
const VERT_PLANO = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'
const plano = (frag: string, u: Record<string, unknown>) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT_PLANO, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    fragmentShader: `uniform vec3 cor; uniform vec3 cor2; uniform float k; uniform float t; uniform float alfa; uniform vec4 par; varying vec2 vUv; ${RUIDO} void main(){ vec2 q=vUv*2.-1.; float r=length(q); float a=0.; vec3 c=cor; ${frag} a*=alfa; if(a<.004) discard; gl_FragColor=vec4(c,a); }`,
    uniforms: { cor: { value: new THREE.Color(1, 1, 1) }, cor2: { value: new THREE.Color(1, 1, 1) }, k: { value: 0 }, t: { value: 0 }, alfa: { value: 1 }, par: { value: new THREE.Vector4() }, ...u },
  })

const PLANOS = {
  onda: 'float R=k*.92; float n=fbm(vec2(atan(q.y,q.x)*2.5,k*2.)); float w=.05+.12*k; float d=(r-R)/w; a=(exp(-d*d*3.)+exp(-abs(d)*(d<0.?.9:7.))*.4)*(.6+.7*n)*pow(1.-k,1.3); a*=step(r,1.); c=mix(cor,vec3(1.),exp(-d*d*9.)*.7);',
  // Golpe: meia-lua com o fio branco. par.x = metade da abertura.
  golpe: 'float an=atan(q.y,q.x); float s=(an+par.x)/(2.*par.x); if(s<0.||s>1.) discard; float cab=smoothstep(0.,.5,k)*1.25; float d=cab-s; if(d<0.) discard; float ras=exp(-d*1.9); float lar=.42*sin(s*3.1416); float n=fbm(vec2(an*3.,r*9.)); float fx=smoothstep(.86-lar,.86,r)*(1.-smoothstep(.86,.9,r)); float fio=exp(-pow((r-.86)/.016,2.))*sin(s*3.1416); a=(fx*(.45+.5*n)+fio*1.3)*ras*(1.-smoothstep(.5,1.,k)); c=mix(cor,vec3(1.),clamp(fio+fx*.25,0.,1.));',
  // Espiral: par.x braços, par.y torção, par.z giro, par.w 1 = fecha no fim (buraco)
  espiral: 'float an=atan(q.y,q.x); float n=fbm(q*4.+t*.4); float f=sin(par.x*an+par.y*log(r+.03)+par.z*t+n*1.6); float b=smoothstep(.05,.9,f); float env=smoothstep(0.,.18,k)*(1.-smoothstep(.72,1.,k)); float raio=mix(smoothstep(0.,.35,k),1.,0.)*(1.-par.w*smoothstep(.75,1.,k)); a=b*smoothstep(raio,raio*.55,r)*env*(.65+.5*n); c=mix(cor,cor2,smoothstep(.55,1.,f)*(1.-r));',
  poca: 'float an=atan(q.y,q.x); float bo=fbm(vec2(cos(an),sin(an))*2.2+par.x)*.55; float R=(.45+bo)*smoothstep(0.,.3,k); float d=R-r; a=smoothstep(0.,.05,d)*(1.-smoothstep(.75,1.,k)); vec2 w=q*5.+vec2(t*.25,-t*.2); float h=fbm(w)+smoothstep(0.,.13,d)*.8; float hx=fbm(w+vec2(.18,0.))+smoothstep(0.,.13,R-length(q+vec2(.03,0.)))*.8; float hy=fbm(w+vec2(0.,.18))+smoothstep(0.,.13,R-length(q+vec2(0.,.03)))*.8; vec3 no=normalize(vec3((h-hx)*2.6,(h-hy)*2.6,1.)); float l=clamp(dot(no,normalize(vec3(-.5,.6,.65))),0.,1.); c=cor*(.35+.85*l)+cor2*pow(max(0.,dot(no,normalize(vec3(-.3,.4,.85)))),26.)*.8;',
  // Rachadura/fenda no chão: par.x semente
  fenda: 'float n=(fbm(vec2(q.x*4.,par.x))-.5)*.35; float lar=.16*(1.-q.x*q.x)*smoothstep(0.,.25,k)*(1.-smoothstep(.75,1.,k)); float d=abs(q.y-n); float dentro=smoothstep(lar,lar*.6,d); float bo=exp(-max(0.,d-lar)/.035)*step(.001,lar)*(1.-q.x*q.x); a=max(dentro*.95,bo*.8); c=mix(cor2,cor,dentro);',
  sombra: 'a=smoothstep(1.,.1,r)*.5;',
  // Clarão com raios de luz
  sol: 'float an=atan(q.y,q.x); float n=ruido(vec2(an*5.+par.x,t*1.5))*.6+ruido(vec2(an*13.,t*2.))*.4; a=(pow(max(0.,1.-r),2.)*1.1+pow(max(0.,1.-r),1.5)*n*.8)*smoothstep(0.,.12,k)*(1.-smoothstep(.35,1.,k)); c=mix(cor,vec3(1.),pow(max(0.,1.-r*1.5),2.));',
  // Aurora: cortinas de luz
  aurora: 'float n=fbm(vec2(q.x*2.+t*.25,q.y*.7-t*.15)); float f=sin(q.x*7.+n*7.+t*.8)*.5+.5; a=pow(f,2.)*smoothstep(1.,.3,r)*smoothstep(0.,.2,k)*(1.-smoothstep(.7,1.,k))*(.5+n*.7); c=mix(cor,cor2,n);',
  // Chuvisco digital (tela de ruído, cópias, mutar)
  chuvisco: 'vec2 b=floor(q*par.x); float h=hash(b+floor(t*18.)); float li=step(.82,fract(q.y*par.x*.5+t*3.)); a=(step(.62,h)*h*.75+li*.3)*smoothstep(1.,.8,r)*smoothstep(0.,.1,k)*(1.-smoothstep(.75,1.,k)); c=mix(cor,cor2,hash(b+7.));',
} as const
export type Plano = keyof typeof PLANOS

const VERT_CASCA = 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP=position; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }'
const casca = () =>
  somar(new THREE.ShaderMaterial({
    vertexShader: VERT_CASCA, side: THREE.DoubleSide,
    uniforms: { cor: { value: new THREE.Color(1, 1, 1) }, alfa: { value: 1 }, t: { value: 0 }, miolo: { value: 0.25 }, hexa: { value: 0 } },
    fragmentShader: `uniform vec3 cor; uniform float alfa,t,miolo,hexa; varying vec3 vN,vV,vP; ${RUIDO}
    float hx(vec2 p){ p=abs(p); return max(dot(p,vec2(.5,.866)),p.x); }
    void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); float n=fbm(vP.xy*3.5+vec2(t*.7,vP.z*3.-t*.5)); float a=f*.7+miolo*n*n*1.3;
      if(hexa>.5){ vec2 p=vP.xy*7.; vec2 s=vec2(1.,1.732); vec2 h1=mod(p,s)-s*.5,h2=mod(p-s*.5,s)-s*.5; vec2 g=dot(h1,h1)<dot(h2,h2)?h1:h2; a+=smoothstep(.40,.5,hx(g))*(.25+.5*n); }
      vec3 c=mix(cor,vec3(1.),clamp(f*.14+n*miolo*.22,0.,1.)); a*=alfa; if(a<.004) discard; gl_FragColor=vec4(c,a); }`,
  }))

const raioMat = () =>
  somar(new THREE.ShaderMaterial({
    vertexShader: VERT_PLANO, side: THREE.DoubleSide,
    uniforms: { cor: { value: new THREE.Color(1, 1, 1) }, alfa: { value: 1 } },
    fragmentShader: 'uniform vec3 cor; uniform float alfa; varying vec2 vUv; void main(){ float d=abs(vUv.y*2.-1.); float m=exp(-d*d*90.); float h=pow(1.-d,2.6); float a=(m*1.3+h*.6)*alfa*vUv.x; if(a<.004) discard; gl_FragColor=vec4(mix(cor,vec3(1.),m),a); }',
  }))

const feixeMat = () =>
  somar(new THREE.ShaderMaterial({
    vertexShader: VERT_PLANO, side: THREE.DoubleSide,
    uniforms: { cor: { value: new THREE.Color(1, 1, 1) }, alfa: { value: 1 }, t: { value: 0 } },
    fragmentShader: `uniform vec3 cor; uniform float alfa,t; varying vec2 vUv; ${RUIDO} void main(){ float n=fbm(vec2(vUv.x*14.,vUv.y*2.-t*1.6)); float a=pow(1.-vUv.y,1.5)*(.25+.9*n*n*1.6)*alfa; gl_FragColor=vec4(mix(cor,vec3(1.),n*.4),a); }`,
  }))

export type Anim = { t: number; dur: number; passo?: (k: number, t: number, dt: number) => void; fim?: () => void }

export class Motor {
  readonly cena = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000)
  readonly render: THREE.WebGLRenderer
  private anims: Anim[] = []
  private soma: Particulas
  private tinta: Particulas
  private luzes: { l: THREE.PointLight; livre: boolean }[] = []
  private quadro = 0
  private ultimo = 0
  private larg = 1
  private alt = 1
  onTremer: ((forca: number) => void) | null = null
  onParar: (() => void) | null = null
  constructor(canvas: HTMLCanvasElement) {
    this.render = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
    this.render.setClearColor(0, 0)
    this.render.outputEncoding = THREE.sRGBEncoding
    this.render.toneMapping = THREE.NoToneMapping
    const pm = new THREE.PMREMGenerator(this.render)
    this.cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
    const sol = new THREE.DirectionalLight(0xfff2dd, 0.85)
    sol.position.set(-0.6, 0.8, 1.1)
    const borda = new THREE.DirectionalLight(0x8fa8ff, 0.3)
    borda.position.set(0.9, -0.6, 0.35)
    this.cena.add(sol, borda)
    // Luzes que piscam com os efeitos: número fixo (mudar a conta recompila tudo e engasga).
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 0, 2)
      this.cena.add(l)
      this.luzes.push({ l, livre: true })
    }
    this.tinta = new Particulas(this.cena, false)
    this.soma = new Particulas(this.cena, true)
    // Deixa os programas prontos antes do primeiro efeito, e presos na memória.
    const molde = new THREE.Group()
    for (const k of Object.keys(PLANOS) as Plano[]) molde.add(new THREE.Mesh(new THREE.PlaneGeometry(), plano(PLANOS[k], {})))
    for (const m of [casca(), raioMat(), feixeMat(), new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial({ transparent: true }), somar(new THREE.MeshBasicMaterial())]) molde.add(new THREE.Mesh(new THREE.PlaneGeometry(), m))
    molde.visible = false
    this.cena.add(molde)
    this.render.compile(this.cena, this.camera)
  }

  // Onde a pessoa está olhando no mapa.
  vista(larg: number, alt: number, x: number, y: number, escala: number) {
    if (larg !== this.larg || alt !== this.alt) {
      this.larg = larg
      this.alt = alt
      this.render.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1))
      this.render.setSize(larg, alt, false)
    }
    const d = alt / 2 / escala / TAN
    this.camera.aspect = larg / alt
    this.camera.near = d * 0.08
    this.camera.far = d * 1.4
    this.camera.position.set((larg / 2 - x) / escala, -(alt / 2 - y) / escala, d)
    this.camera.updateProjectionMatrix()
    const px = (alt * this.render.getPixelRatio()) / 2 / TAN
    this.soma.pontos.material.uniforms.escala.value = px
    this.tinta.pontos.material.uniforms.escala.value = px
  }

  anim(dur: number, passo?: Anim['passo'], fim?: Anim['fim']) {
    this.anims.push({ t: 0, dur, passo, fim })
    this.ligar()
  }

  particula(p: Particula) {
    (p.soma ? this.soma : this.tinta).por(p)
    this.ligar()
  }

  // Põe um objeto na cena por um tempo e limpa a memória no fim.
  objeto(o: THREE.Object3D, dur: number, passo?: Anim['passo']) {
    this.cena.add(o)
    passo?.(0, 0, 0)
    this.anim(dur, passo, () => {
      this.cena.remove(o)
      o.traverse((x) => {
        const m = x as THREE.Mesh
        m.geometry?.dispose()
        for (const mt of ([] as THREE.Material[]).concat(m.material ?? [])) mt.dispose()
      })
    })
  }

  luz(p: V, cor: Cor, forca: number, alcance: number, dur: number) {
    const x = this.luzes.find((y) => y.livre)
    if (!x) return
    x.livre = false
    x.l.color.set(cor)
    x.l.position.copy(p)
    // Decaimento físico em pixels: a força cresce com o quadrado do alcance.
    this.anim(dur, (k) => { x.l.intensity = forca * alcance * alcance * 0.35 * (1 - k) * (1 - k) }, () => {
      x.l.intensity = 0
      x.livre = true
    })
  }

  plano(tipo: Plano, p: V, raio: number, dur: number, o: { cor: Cor; cor2?: Cor; alfa?: number; par?: [number, number, number, number]; soma?: boolean; gira?: number; inclina?: [number, number]; ordem?: number; segue?: () => V }) {
    const m = plano(PLANOS[tipo], {})
    if (o.soma) somar(m)
    m.uniforms.cor.value.set(o.cor)
    m.uniforms.cor2.value.set(o.cor2 ?? 0xffffff)
    m.uniforms.alfa.value = o.alfa ?? 1
    if (o.par) m.uniforms.par.value.set(...o.par)
    const q = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2, raio * 2), m)
    q.position.copy(p)
    q.rotation.set(o.inclina?.[0] ?? 0, o.inclina?.[1] ?? 0, o.gira ?? 0)
    q.renderOrder = o.ordem ?? 2
    q.frustumCulled = false
    this.objeto(q, dur, (k, t) => {
      m.uniforms.k.value = k
      m.uniforms.t.value = t
      if (o.segue) q.position.copy(o.segue())
    })
    return q
  }

  casca(p: V, dur: number, o: { cor: Cor; raio: (k: number) => number; alfa?: (k: number) => number; miolo?: number; hexa?: boolean; achata?: number; segue?: () => V }) {
    const m = casca()
    m.uniforms.cor.value.set(o.cor)
    m.uniforms.miolo.value = o.miolo ?? 0.25
    m.uniforms.hexa.value = o.hexa ? 1 : 0
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), m)
    s.position.copy(p)
    s.renderOrder = 6
    this.objeto(s, dur, (k, t) => {
      const r = Math.max(0.001, o.raio(k))
      s.scale.set(r, r, r * (o.achata ?? 1))
      m.uniforms.t.value = t
      m.uniforms.alfa.value = o.alfa ? o.alfa(k) : 1 - k
      if (o.segue) s.position.copy(o.segue())
    })
  }

  // Raio elétrico: refaz o caminho várias vezes por segundo.
  raio(a: V, b: V, cor: Cor, dur: number, o: { larg: number; desvio?: number; ramos?: number; alfa?: number }) {
    const m = raioMat()
    m.uniforms.cor.value.set(cor)
    const malha = new THREE.Mesh(new THREE.BufferGeometry(), m)
    malha.frustumCulled = false
    malha.renderOrder = 8
    const fita = (pontos: V[], larg: number, pos: number[], uv: number[], idx: number[], brilho: number) => {
      const base = pos.length / 3
      pontos.forEach((p, i) => {
        const q = pontos[Math.min(pontos.length - 1, i + 1)], s = pontos[Math.max(0, i - 1)]
        const dx = q.x - s.x, dy = q.y - s.y, d = Math.hypot(dx, dy) || 1
        const w = larg * (brilho < 1 ? 1 - i / pontos.length : 1)
        pos.push(p.x - (dy / d) * w, p.y + (dx / d) * w, p.z, p.x + (dy / d) * w, p.y - (dx / d) * w, p.z)
        uv.push(brilho, 1, brilho, 0)
        if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2)
      })
    }
    const caminho = (p: V, q: V, desvio: number, n = 6): V[] => {
      let l = [p.clone(), q.clone()]
      let d = desvio
      for (let i = 0; i < n - 1; i++) {
        const novo: V[] = []
        for (let j = 0; j < l.length - 1; j++) novo.push(l[j], l[j].clone().lerp(l[j + 1], 0.5).add(v3(sorteio(-d, d), sorteio(-d, d), sorteio(-d, d) * 0.6)))
        novo.push(l[l.length - 1])
        l = novo
        d *= 0.52
      }
      return l
    }
    const desvio = o.desvio ?? a.distanceTo(b) * 0.13
    let prox = 0
    this.objeto(malha, dur, (k, t) => {
      m.uniforms.alfa.value = (o.alfa ?? 1) * (k < 0.7 ? sorteio(0.7, 1.15) : ((1 - k) / 0.3) * sorteio(0.5, 1))
      if (t < prox && t) return
      prox = t + 0.045
      const pos: number[] = [], uv: number[] = [], idx: number[] = []
      const l = caminho(a, b, desvio)
      fita(l, o.larg, pos, uv, idx, 1)
      for (let i = 0; i < (o.ramos ?? 3); i++) {
        const p = l[Math.floor(sorteio(4, l.length - 4))]
        const dir = b.clone().sub(a).multiplyScalar(sorteio(0.15, 0.35)).applyAxisAngle(v3(0, 0, 1), sorteio(-1.1, 1.1))
        fita(caminho(p, p.clone().add(dir), desvio * 0.4, 4), o.larg * 0.55, pos, uv, idx, 0.75)
      }
      const g = malha.geometry
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      g.setIndex(idx)
    })
  }

  // Pilar de luz subindo na direção de quem olha.
  feixe(p: V, raio: number, altura: number, cor: Cor, dur: number, alfa = 0.9) {
    const m = feixeMat()
    m.uniforms.cor.value.set(cor)
    const g = new THREE.CylinderGeometry(raio * 1.25, raio, altura, 40, 1, true)
    g.rotateX(Math.PI / 2)
    g.translate(0, 0, altura / 2)
    const c = new THREE.Mesh(g, m)
    c.position.copy(p)
    c.renderOrder = 6
    this.objeto(c, dur, (k, t) => {
      m.uniforms.t.value = t
      m.uniforms.alfa.value = alfa * faixa(k, 0, 0.15) * (1 - faixa(k, 0.6, 1))
    })
  }

  // Tubo mole que se mexe (tentáculos, veias, laços, língua).
  tubo(dur: number, cor: Cor, caminho: (s: number, k: number, t: number) => V, grossura: (s: number, k: number) => number, o: { brilho?: number; emite?: Cor; soma?: boolean; aspero?: number } = {}) {
    const S = 22, R = 9
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array((S + 1) * R * 3)
    const idx: number[] = []
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
      const a = i * R + j, b = i * R + ((j + 1) % R)
      idx.push(a, b, a + R, b, b + R, a + R)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setIndex(idx)
    const claro = (c: Cor) => new THREE.Color(c).convertSRGBToLinear()
    // Fio de luz: cor pura somada ao mapa. O resto é molhado e pega a luz da cena.
    const m = o.soma
      ? somar(new THREE.MeshBasicMaterial({ color: claro(cor).multiplyScalar(0.32), side: THREE.DoubleSide }))
      : new THREE.MeshStandardMaterial({ color: claro(cor), roughness: o.aspero ?? 0.22, metalness: 0.1, transparent: true, side: THREE.DoubleSide, emissive: claro(o.emite ?? 0), emissiveIntensity: o.brilho ?? 0, envMapIntensity: 0.35 })
    const malha = new THREE.Mesh(g, m)
    malha.frustumCulled = false
    malha.renderOrder = 4
    const n1 = v3(0, 0), n2 = v3(0, 0), dir = v3(0, 0)
    this.objeto(malha, dur, (k, t) => {
      m.opacity = 1 - faixa(k, 0.85, 1)
      const l: V[] = []
      for (let i = 0; i <= S; i++) l.push(caminho(i / S, k, t))
      for (let i = 0; i <= S; i++) {
        dir.subVectors(l[Math.min(S, i + 1)], l[Math.max(0, i - 1)]).normalize()
        n1.set(-dir.y, dir.x, 0)
        if (n1.lengthSq() < 0.01) n1.set(1, 0, 0)
        n1.normalize()
        n2.crossVectors(dir, n1)
        const r = Math.max(0.01, grossura(i / S, k))
        for (let j = 0; j < R; j++) {
          const a = (j / R) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r
          pos.set([l[i].x + n1.x * c + n2.x * s, l[i].y + n1.y * c + n2.y * s, l[i].z + n1.z * c + n2.z * s], (i * R + j) * 3)
        }
      }
      g.attributes.position.needsUpdate = true
      g.computeVertexNormals()
    })
  }

  tremer(forca: number) {
    this.onTremer?.(forca)
  }

  get ocupado() {
    return this.anims.length > 0 || this.soma.vivas.length > 0 || this.tinta.vivas.length > 0
  }

  private ligar() {
    if (this.quadro) return
    this.ultimo = performance.now()
    this.quadro = requestAnimationFrame(this.laco)
  }

  private laco = (agora: number) => {
    const dt = Math.min(0.05, Math.max(0, (agora - this.ultimo) / 1000))
    this.ultimo = agora
    this.avancar(dt)
    if (this.ocupado) this.quadro = requestAnimationFrame(this.laco)
    else {
      this.quadro = 0
      this.render.clear()
      this.onParar?.()
    }
  }

  avancar(dt: number) {
    // Quem nasce durante este passo entra na lista e começa no próximo.
    const agora = this.anims
    this.anims = []
    const ficam: Anim[] = []
    for (const a of agora) {
      a.t += dt
      try {
        a.passo?.(Math.min(1, a.t / a.dur), a.t, dt)
        if (a.t >= a.dur) a.fim?.()
        else ficam.push(a)
      } catch {
        a.fim?.()
      }
    }
    this.anims = ficam.concat(this.anims)
    this.soma.passo(dt)
    this.tinta.passo(dt)
    this.render.render(this.cena, this.camera)
  }

  destruir() {
    cancelAnimationFrame(this.quadro)
    this.anims = []
    this.cena.traverse((x) => {
      const m = x as THREE.Mesh
      m.geometry?.dispose()
      for (const mt of ([] as THREE.Material[]).concat(m.material ?? [])) mt.dispose()
    })
    this.cena.environment?.dispose()
    this.render.dispose()
    this.render.forceContextLoss()
  }
}
