// Líquido de verdade (sangue, lodo, tinta, água), pedido da Millie em 28/12: em vez de bolinhas,
// cada gota soma "espessura" num quadro à parte; onde se encostam, viram um líquido só. Depois esse
// quadro ganha contorno, cor pela espessura (fino é vivo, grosso é escuro) e reflexo de molhado.
import * as THREE from 'three'
import { chega, faixa, mover, nascer, RUIDO, sorteio, type Cor, type Particula, type V, type Viva } from './base'

const LIMITE = 5000
const DURA = 8 // segundos que a mancha fica no chão

const VERT_GOTA = /* glsl */ `
attribute float tamanho; attribute vec4 cor; attribute vec4 dado; // giro, estica, semente, 1 = mancha
uniform float escala; varying vec4 vCor; varying vec4 vDado;
void main(){ vCor=cor; vDado=dado; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(900.,max(2.,tamanho*sqrt(dado.y)*escala/-mv.z)); }`
const FRAG_GOTA = /* glsl */ `
uniform float ganho; varying vec4 vCor; varying vec4 vDado; ${RUIDO}
void main(){
  vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float c=cos(vDado.x), s=sin(vDado.x); vec2 g=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);
  float larg=1.;
  if(vDado.w<.5) larg=mix(.45,1.,smoothstep(-1.,.55,g.x)); // no ar: cabeça cheia, rabo fino
  g.y*=vDado.y/larg; float r=length(g);
  if(vDado.w>.5){ // mancha no chão: borda irregular, com respingos puxados
    vec2 d=g/max(r,.001); r/=.58+.3*ruido(d*2.2+vDado.z*40.)+.35*pow(ruido(d*5.+vDado.z*90.),4.); }
  float b=max(0.,1.-r*r); float f=b*b*vCor.a; if(f<.003) discard;
  gl_FragColor=vec4(vCor.rgb*f,f)*ganho; }`

const VERT_POCA = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'
const FRAG_POCA = /* glsl */ `
uniform float ganho, abre, forca, semente; uniform vec3 cor; varying vec2 vUv; ${RUIDO}
void main(){ vec2 q=vUv*2.-1.; float r=length(q); vec2 d=q/max(r,.001);
  float R=(.34+.4*fbm(d*1.5+semente)+.5*pow(ruido(d*4.5+semente*3.),4.))*abre;
  float f=smoothstep(-.03,.2,R-r)*(.75+1.5*fbm(q*3.5+semente*7.))*forca; if(f<.003) discard;
  gl_FragColor=vec4(cor*f,f)*ganho; }`

const FRAG_FINAL = /* glsl */ `
uniform sampler2D campo; uniform vec2 px; uniform float ganho, relevo; varying vec2 vUv;
const float L=.3;
float alt(vec2 p){ return sqrt(max(0.,1.-exp(-max(0.,texture2D(campo,p).a/ganho-L)*2.6))); }
void main(){
  vec4 m=texture2D(campo,vUv); float h=m.a/ganho; float w=max(.03,fwidth(h)*.8); float a=smoothstep(L-w,L+w,h);
  if(a<.01) discard;
  vec3 cor=m.rgb/max(.0001,m.a); vec2 e=px*1.4;
  vec2 g=vec2(alt(vUv+vec2(e.x,0.))-alt(vUv-vec2(e.x,0.)),alt(vUv+vec2(0.,e.y))-alt(vUv-vec2(0.,e.y)));
  vec3 n=normalize(vec3(-g*relevo,1.)); float fundo=1.-exp(-(h-L)*1.25);
  cor*=mix(1.2,.42,fundo)*(.72+.4*clamp(dot(n,normalize(vec3(-.5,.65,.6))),0.,1.));
  float molhado=pow(max(0.,dot(n,normalize(vec3(-.42,.5,.8)))),70.)*step(.02,length(g))*.75;
  float ceu=pow(max(0.,dot(n,normalize(vec3(-.5,.62,.45)))),9.)*.13;
  cor+=mix(cor,vec3(1.,.95,.93),.75)*(molhado+ceu);
  gl_FragColor=vec4(cor,a*mix(.86,.98,fundo)); }`

class Camada {
  cena = new THREE.Scene()
  alvo: THREE.WebGLRenderTarget
  pontos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  tela: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  n = 0
  constructor(ganho: number, ordem: number, tipo: THREE.TextureDataType) {
    this.alvo = new THREE.WebGLRenderTarget(4, 4, { type: tipo, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
    const g = new THREE.BufferGeometry()
    for (const [nome, k] of [['position', 3], ['tamanho', 1], ['cor', 4], ['dado', 4]] as const) {
      const a = new THREE.BufferAttribute(new Float32Array(LIMITE * k), k)
      a.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(nome, a)
    }
    this.pontos = new THREE.Points(g, junta(new THREE.ShaderMaterial({ vertexShader: VERT_GOTA, fragmentShader: FRAG_GOTA, uniforms: { escala: { value: 1 }, ganho: { value: ganho } } })))
    this.pontos.frustumCulled = false
    this.cena.add(this.pontos)
    this.tela = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FRAG_FINAL,
      transparent: true, depthWrite: false, depthTest: false,
      uniforms: { campo: { value: this.alvo.texture }, px: { value: new THREE.Vector2(1, 1) }, ganho: { value: ganho }, relevo: { value: ordem === 1 ? 2.6 : 3.4 } },
    }))
    this.tela.frustumCulled = false
    this.tela.renderOrder = ordem
  }
  poe(p: V, tam: number, c: THREE.Color, forca: number, giro: number, estica: number, semente: number, mancha: number) {
    const i = this.n
    if (i >= LIMITE) return
    this.n++
    const g = this.pontos.geometry.attributes
    ;(g.position.array as Float32Array).set([p.x, p.y, p.z], i * 3)
    ;(g.tamanho.array as Float32Array)[i] = tam
    ;(g.cor.array as Float32Array).set([c.r, c.g, c.b, forca], i * 4)
    ;(g.dado.array as Float32Array).set([giro, estica, semente, mancha], i * 4)
  }
  fecha() {
    const g = this.pontos.geometry
    g.setDrawRange(0, this.n)
    for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
      a.updateRange.count = this.n * a.itemSize
      a.needsUpdate = this.n > 0
    }
    this.pontos.visible = this.n > 0
    this.tela.visible = this.n > 0 || this.cena.children.length > 1
    this.n = 0
  }
}
// Soma tudo, inclusive a espessura (alfa).
function junta(m: THREE.ShaderMaterial) {
  return Object.assign(m, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor })
}

type Mancha = { p: V; tam: number; cor: THREE.Color; giro: number; estica: number; semente: number; t: number; vida: number }

export class Liquido {
  private chao: Camada
  private ar: Camada
  private gotas: Viva[] = []
  private manchas: Mancha[] = []
  private pocas = 0
  private ganho: number
  private render: THREE.WebGLRenderer
  constructor(render: THREE.WebGLRenderer, cena: THREE.Scene) {
    this.render = render
    // Sem quadro de meia precisão, usa o comum com a espessura reduzida.
    const fino = render.capabilities.isWebGL2 && (render.extensions.has('EXT_color_buffer_float') || render.extensions.has('EXT_color_buffer_half_float'))
    this.ganho = fino ? 1 : 0.2
    const tipo = fino ? THREE.HalfFloatType : THREE.UnsignedByteType
    this.chao = new Camada(this.ganho, 1, tipo)
    this.ar = new Camada(this.ganho, 7, tipo)
    cena.add(this.chao.tela, this.ar.tela)
  }
  get ocupado() { return this.gotas.length > 0 || this.manchas.length > 0 || this.pocas > 0 }
  vista(larg: number, alt: number, escala: number) {
    const e = Math.min(1, 1800 / larg), w = Math.max(4, Math.round(larg * e)), h = Math.max(4, Math.round(alt * e))
    for (const c of [this.chao, this.ar]) {
      if (c.alvo.width !== w || c.alvo.height !== h) c.alvo.setSize(w, h)
      c.tela.material.uniforms.px.value.set(1 / w, 1 / h)
      c.pontos.material.uniforms.escala.value = escala * e
    }
  }
  por(p: Particula) {
    if (this.gotas.length < LIMITE) this.gotas.push(nascer(p))
  }
  // Um pedaço de fio líquido, só neste quadro (veias, cordões).
  trecho(p: V, tam: number, cor: THREE.Color, noChao: boolean) {
    (noChao ? this.chao : this.ar).poe(p, tam, cor, 0.75, 0, 1, 0, 0)
  }
  mancha(p: V, tam: number, cor: THREE.Color, giro = 0, estica = 1) {
    if (this.manchas.length > 1500) this.manchas.shift()
    this.manchas.push({ p: p.clone().setZ(0.5), tam, cor, giro, estica, semente: Math.random(), t: 0, vida: DURA * sorteio(0.65, 1) })
  }
  // Poça: devolve o desenho e o passo, e o motor cuida do tempo dela.
  poca(p: V, raio: number, cor: Cor) {
    const u = { ganho: { value: this.ganho }, abre: { value: 0 }, forca: { value: 1 }, semente: { value: Math.random() * 60 }, cor: { value: new THREE.Color(cor) } }
    const q = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2.3, raio * 2.3), junta(new THREE.ShaderMaterial({ vertexShader: VERT_POCA, fragmentShader: FRAG_POCA, uniforms: u })))
    q.position.set(p.x, p.y, 0.5)
    q.frustumCulled = false
    this.chao.cena.add(q)
    this.pocas++
    return {
      // Espirra rápido e depois ainda escorre devagar.
      passo: (k: number, t: number) => { u.abre.value = 0.72 * chega(faixa(t, 0, 0.28)) + 0.28 * chega(faixa(t, 0.1, 2.6)); u.forca.value = 1 - 0.88 * faixa(k, 0.72, 1) },
      fim: () => { this.chao.cena.remove(q); q.geometry.dispose(); q.material.dispose(); this.pocas-- },
    }
  }
  passo(dt: number) {
    const ficam: Viva[] = []
    for (const x of this.gotas) {
      mover(x, dt)
      const k = x.t / x.vida
      if (x.chao ? x.t > 4 : k >= 1) continue
      const rapidez = Math.hypot(x.vel.x, x.vel.y), giro = Math.atan2(x.vel.y, x.vel.x)
      const tam = x.tam[0] + (x.tam[1] - x.tam[0]) * Math.min(1, k)
      const cor = x.c0.clone().lerp(x.c1, Math.min(1, k))
      if (x.chao && x.p.z <= 0 && x.vel.z < 0) {
        // Bateu no chão: abre, puxada pro lado em que vinha.
        this.mancha(x.p, tam * sorteio(1.5, 2.5), cor, giro, 1 + Math.min(2.6, (rapidez / (Math.abs(x.vel.z) + 1)) * 0.8))
        continue
      }
      ficam.push(x)
      this.ar.poe(x.p, tam * 1.25, cor, (x.alfa ?? 1) * (x.chao ? 1 : Math.min(1, (1 - k) * 4)), giro, 1 + Math.min(3.2, (rapidez * 0.045) / Math.max(1, tam)), x.semente, 0)
    }
    this.gotas = ficam
    this.manchas = this.manchas.filter((m) => {
      m.t += dt
      if (m.t >= m.vida) return false
      this.chao.poe(m.p, m.tam * (0.5 + 0.5 * chega(faixa(m.t, 0, 0.12))), m.cor, 0.95 * (1 - 0.8 * faixa(m.t / m.vida, 0.7, 1)), m.giro, m.estica, m.semente, 1)
      return true
    })
  }
  // Pinta os dois quadros antes da cena principal.
  pintar(camera: THREE.Camera) {
    for (const c of [this.chao, this.ar]) {
      c.fecha()
      if (!c.tela.visible) continue
      this.render.setRenderTarget(c.alvo)
      this.render.clear()
      this.render.render(c.cena, camera)
    }
    this.render.setRenderTarget(null)
  }
  destruir() {
    for (const c of [this.chao, this.ar]) {
      c.alvo.dispose()
      for (const m of [c.pontos, c.tela]) { m.geometry.dispose(); m.material.dispose() }
    }
  }
}
