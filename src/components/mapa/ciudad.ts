import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/**
 * Motor 3D del mapa de /mapa: levanta los edificios reales a partir de public/mapa/ciudad.json
 * (lo genera scripts/mapa-datos.py). No sabe nada de React ni de precios.
 */

/** [altura dm, plantas, banderas (1 vivienda, 2 plantas reales), municipio, m² de huella, 0 | [calle, número], anillos, partes?] */
type EdCrudo = [number, number, number, number, number, 0 | [number, string], number[][], [number, number, number[]][]?];
export type Datos = {
  radio: number; municipios: string[]; edificios: EdCrudo[]; vias: [number, number[]][]; verde: number[][]; campo: number[][]; agua: number[][];
  barrios: [string, number, number, number][]; calles: [string, number, string, (string | number)[]][];
};
export type Edificio = {
  id: number; plantas: number; plantasReales: boolean; vivienda: boolean; huella: number; altura: number;
  municipio: string; calle: string | null; numero: string | null; cp: string | null; x: number; y: number;
};
export type Etiqueta = { x: number; y: number; h: number; el: HTMLElement; lejos?: number };

/** Anillo comprimido (decímetros, diferencias) → puntos en metros. */
function puntos(a: number[]): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  let x = 0, y = 0;
  for (let i = 0; i < a.length; i += 2) {
    x += a[i]; y += a[i + 1];
    out.push(new THREE.Vector2(x / 10, y / 10));
  }
  return out;
}

/** Color del horizonte en la dirección que se mira: el suelo lejano se funde con él y no se ve ningún corte. */
const BRUMA = /* glsl */ `
vec3 bruma(vec3 p, float dia, vec3 noche, vec3 cielo){
  float este = .5 + .5 * normalize(p.xz - cameraPosition.xz + 1e-4).x;
  return mix(noche + vec3(.85,.29,.07) * (.05 + .17 * este) + vec3(.34,.12,.42) * (.10 + .16 * este), cielo, dia);
}`;

const VERT = /* glsl */ `
attribute float aId; attribute vec2 aMuro; attribute float aTipo; attribute float aSemilla;
uniform float uTiempo; uniform float uRadio; uniform float uSel; uniform float uHover;
varying vec3 vN; varying vec3 vP; varying vec2 vMuro; varying float vTipo; varying float vSemilla; varying float vSel; varying float vHover; varying float vCrece; varying float vDist; varying float vAlto;
void main(){
  float d = length(position.xz);
  float t = clamp((uTiempo - d * .00095 - aSemilla * .35) / 1.1, 0., 1.);
  float c = 1. - pow(1. - t, 3.); c += sin(t * 3.1416) * .10;
  vCrece = sin(t * 3.1416) * (1. - t);
  vAlto = mod(aTipo, 1000.);
  vec3 p = position; p.y *= c;
  vSel = abs(aId - uSel) < .5 ? 1. : 0.;
  vHover = abs(aId - uHover) < .5 ? 1. : 0.;
  vN = normal; vP = position; vMuro = aMuro; vTipo = aTipo; vSemilla = aSemilla;
  vec4 mv = viewMatrix * vec4(p, 1.); vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `${BRUMA}
uniform float uTiempo; uniform float uDia; uniform float uHaySel; uniform float uPiso; uniform float uRadio; uniform vec3 uNoche; uniform vec3 uCielo;
varying vec3 vN; varying vec3 vP; varying vec2 vMuro; varying float vTipo; varying float vSemilla; varying float vSel; varying float vHover; varying float vCrece; varying float vDist; varying float vAlto;
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec3 n = normalize(vN);
  bool techo = n.y > .5;
  float viv = step(999., vTipo);
  vec3 sol = normalize(vec3(-.55, .62, .5));
  float luz = max(dot(n, sol), 0.);
  // Noche: volúmenes azul violeta con un resplandor cálido que sube desde la calle.
  vec3 noche = mix(vec3(.085,.070,.135), vec3(.225,.185,.335), techo ? .25 + .45 * vSemilla : clamp(vP.y / 30., 0., 1.)) * (.62 + .75 * luz);
  if (!techo) {
    noche += vec3(.62,.25,.07) * exp(-max(vP.y, 0.) * .30) * .75;                       // luz de las farolas en la fachada
    noche += vec3(.52,.36,.42) * smoothstep(vAlto - .75, vAlto - .25, vP.y);   // canto de la azotea
  }
  // Día: fachadas claras, tejados de teja en los edificios bajos.
  vec3 fach = mix(vec3(.93,.87,.79), mix(vec3(.90,.76,.62), vec3(.86,.86,.88), step(.6, vSemilla)), step(.35, vSemilla));
  vec3 cub = mix(vec3(.78,.47,.33), vec3(.80,.77,.74), step(9.5, vP.y));
  vec3 dia = mix(vec3(.80,.81,.84), techo ? cub : fach, .35 + .65 * viv) * (.70 + .40 * luz);
  if (!techo) dia *= .82 + .18 * smoothstep(0., 7., vP.y);
  vec3 col = mix(noche, dia, uDia);

  if (!techo && viv > .5) {
    vec2 g = vec2(vMuro.x / 3.1, (vP.y - .5) / 3.05);
    vec2 celda = floor(g), f = fract(g);
    vec2 an = fwidth(g) * 1.2 + .02;
    float hueco = smoothstep(.24 - an.x, .24 + an.x, f.x) * (1. - smoothstep(.76 - an.x, .76 + an.x, f.x))
                * smoothstep(.26 - an.y, .26 + an.y, f.y) * (1. - smoothstep(.80 - an.y, .80 + an.y, f.y));
    float lejos = smoothstep(.35, 1.1, max(fwidth(g.x), fwidth(g.y)));
    hueco = mix(hueco, .28, lejos) * step(0., vP.y - .5) * step(1.2, vMuro.y - vMuro.x + 1.2);
    float r = azar(celda + vSemilla * 91.7);
    float enc = step(.60, r);
    enc *= .72 + .28 * sin(uTiempo * (.25 + r) + r * 40.);
    enc = mix(enc, .34, lejos);
    vec3 calida = mix(vec3(1., .56, .20), vec3(1., .83, .55), azar(celda + 7.3));
    col = mix(col, mix(col * .55, vec3(.36,.47,.58), uDia * .75), hueco * .85);
    col += calida * hueco * enc * mix(1.2, 1.9, lejos) * (1. - uDia);
  }
  // Al levantarse, el canto superior brilla en naranja.
  col += vec3(1.,.41,.11) * vCrece * (techo ? .9 : 1.7);
  // Aviso al pasar el ratón y edificio elegido.
  col = mix(col, col + vec3(.42,.17,.05), vHover * (1. - vSel));
  float apagado = uHaySel * (1. - vSel);
  col *= 1. - apagado * mix(.45, .22, uDia);
  if (vSel > .5) {
    vec3 nar = vec3(1.,.41,.11);
    float barrido = exp(-abs(vP.y - mod(uTiempo * 11., 60.)) * .8);
    float planta = uPiso < -.5 ? 0. : step(uPiso * 3.05 + .4, vP.y) * (1. - step((uPiso + 1.) * 3.05 + .4, vP.y));
    if (techo) planta = 0.;
    col = mix(col, nar * (techo ? .8 : .55), mix(.55, .72, uDia)) + nar * (barrido * .7 + planta * 1.5) + vec3(1.,.8,.55) * planta * .35;
  }
  // Bruma hacia el borde del mapa.
  float borde = smoothstep(uRadio * .70, uRadio * .99, length(vP.xz));
  float aire = 1. - exp(-vDist * .00013);
  col = mix(col, bruma(vP, uDia, uNoche, uCielo), max(borde, aire * .55));
  gl_FragColor = vec4(clamp(col, 0., 2.5), 1.); // sin picos: un píxel de borde no puede quemar el brillo
}`;

const PLANO_V = `varying vec3 vP; varying float vDist; attribute vec3 aColor; varying vec3 vC; void main(){ vP = position; vC = aColor; vec4 mv = viewMatrix * vec4(position,1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
/** Suelo, calles, parques y agua: aColor.r = tipo (0 suelo, 1 calle, 2 verde, 3 campo, 4 agua, 5 avenida). */
const PLANO_F = /* glsl */ `${BRUMA}
uniform float uDia; uniform float uTiempo; uniform float uRadio; uniform vec3 uNoche; uniform vec3 uCielo; uniform vec4 uOnda;
varying vec3 vP; varying float vDist; varying vec3 vC;
void main(){
  float t = vC.r; vec3 n, d;
  if (t < .5) { n = vec3(.066,.052,.092); d = vec3(.905,.89,.865); }
  else if (t < 1.5) { n = vec3(.56,.27,.115) * (.42 + .58 * vC.g); d = vec3(.985,.98,.97); }
  else if (t < 2.5) { n = vec3(.045,.150,.125); d = vec3(.63,.76,.52); }
  else if (t < 3.5) { n = vec3(.062,.074,.090); d = vec3(.80,.82,.66); }
  else if (t < 4.5) { float o = .85 + .15 * sin(uTiempo * 1.5 + vP.x * .6 + vP.z * .8); n = vec3(.10,.62,.74) * o; d = vec3(.30,.72,.86) * o; }
  else { n = vec3(.95,.42,.13) * (.5 + .3 * vC.g); d = vec3(1.,.90,.72); }
  float rev = smoothstep(0., .6, uTiempo - length(vP.xz) * .00095 + .5);
  vec3 col = mix(n * mix(.15, 1., rev), d, uDia);
  // Onda que sale del edificio elegido.
  float r = length(vP.xz - uOnda.xy), w = uOnda.z;
  col += vec3(1.,.41,.11) * uOnda.w * (exp(-abs(r - w) * .22) * exp(-w * .012) * 1.3 + exp(-r * .05) * .5);
  float borde = smoothstep(uRadio * .70, uRadio * .99, length(vP.xz));
  col = mix(col, bruma(vP, uDia, uNoche, uCielo), max(borde, (1. - exp(-vDist * .00013)) * .55));
  gl_FragColor = vec4(col, 1.);
}`;

const CIELO_F = /* glsl */ `
varying vec3 vD; uniform float uDia; uniform vec3 uNoche; uniform vec3 uCielo;
float azar(vec3 p){ return fract(sin(dot(p, vec3(12.98,78.23,37.71))) * 43758.5); }
void main(){
  float h = normalize(vD).y;
  float este = .5 + .5 * normalize(vD.xz + 1e-4).x;
  vec3 noche = mix(uNoche, vec3(.030,.024,.070), smoothstep(.0, .55, h));
  noche += vec3(.85,.29,.07) * exp(-max(h, 0.) * 9.) * (.05 + .17 * este);
  noche += vec3(.34,.12,.42) * exp(-max(h, 0.) * 4.) * (.10 + .16 * este);
  vec3 c = floor(normalize(vD) * 190.);
  noche += vec3(1.,.95,.9) * step(.9975, azar(c)) * smoothstep(.1, .45, h) * .8;
  vec3 dia = mix(uCielo, vec3(.42,.66,.90), smoothstep(0., .5, h));
  gl_FragColor = vec4(mix(noche, dia, uDia) + (azar(vec3(gl_FragCoord.xy, 1.)) - .5) / 200., 1.);
}`;

export class Ciudad {
  readonly edificios: Edificio[] = [];
  onElegir?: (e: Edificio | null) => void;
  onHover?: (e: Edificio | null, x: number, y: number) => void;
  onPrimerGesto?: () => void;

  private r: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private ctl: MapControls;
  private comp: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private u = {
    uTiempo: { value: 0 }, uDia: { value: 0 }, uRadio: { value: 2900 }, uSel: { value: -1 }, uHover: { value: -1 }, uHaySel: { value: 0 }, uPiso: { value: -1 },
    uNoche: { value: new THREE.Color(0.10, 0.055, 0.10) }, uCielo: { value: new THREE.Color(0.86, 0.90, 0.93) }, uOnda: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  private trozos: THREE.Mesh[] = [];
  private haz: THREE.Mesh;
  private coches: { pts: THREE.Points; rutas: Float32Array[]; est: Float32Array } | null = null;
  private etiquetas: Etiqueta[] = [];
  private vuelo: { t: number; dur: number; p0: THREE.Vector3; p1: THREE.Vector3; o0: THREE.Vector3; o1: THREE.Vector3; alto: number } | null = null;
  private diaMeta = 0;
  private selMeta = 0;
  private sel: Edificio | null = null;
  private ultimo = 0;
  private raf = 0;
  private lento = 0;
  private tocado = false;
  private limpiar: (() => void)[] = [];
  private reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private margen = { x: 0, y: 0 };

  constructor(private caja: HTMLElement, private d: Datos) {
    const movil = caja.clientWidth < 820;
    this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.r.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.6 : 1.75));
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; // los shaders ya pintan en color de pantalla
    this.r.domElement.setAttribute("aria-hidden", "true");
    caja.prepend(this.r.domElement);
    this.cam = new THREE.PerspectiveCamera(38, 1, 5, 14000);
    this.ctl = new MapControls(this.cam, this.r.domElement);
    Object.assign(this.ctl, { enableDamping: true, dampingFactor: 0.07, minDistance: 90, maxDistance: 3600, maxPolarAngle: 1.36, zoomToCursor: true, autoRotateSpeed: 0.28 });
    this.u.uRadio.value = d.radio;

    this.suelo();
    this.casas();
    this.arboles(movil ? 1200 : 3200);
    this.farolas(movil ? 3500 : 9000);
    this.trafico(movil ? 260 : 620);
    const cielo = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.u, fragmentShader: CIELO_F,
      vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    }));
    cielo.renderOrder = -1;
    this.escena.add(cielo);

    // Haz de luz sobre el edificio elegido.
    this.haz = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: "varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying float vY; uniform float uHaySel; uniform float uTiempo; uniform float uDia; void main(){ float a = pow(1. - vY, 2.2) * (.34 + .06 * sin(uTiempo * 3. - vY * 20.)); gl_FragColor = vec4(vec3(1.,.45,.14) * a * uHaySel * mix(1., 1.3, uDia), a); }",
    }));
    this.haz.visible = false;
    this.escena.add(this.haz);

    if (!this.reducido) {
      this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: movil ? 2 : 4 }));
      this.comp.addPass(new RenderPass(this.escena, this.cam));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.68);
      this.comp.addPass(this.bloom);
    }
    this.medir();
    const ro = new ResizeObserver(() => this.medir());
    ro.observe(caja);
    this.limpiar.push(() => ro.disconnect());
    this.eventos();

    // Entrada: desde muy alto hasta el centro de Viladecans.
    if (this.reducido) {
      this.cam.position.set(500, 620, 980);
      this.u.uTiempo.value = 20;
    } else {
      this.cam.position.set(-1500, 2500, 2600);
      this.volar(new THREE.Vector3(180, 0, -330), new THREE.Vector3(500, 330, 840), 6.5, 0);
    }
    this.ctl.update();
  }

  /* ---------- Geometría ---------- */
  private capa(polis: THREE.Vector2[][], tipo: number, y: number, pos: number[], col: number[], idx: number[]) {
    for (const p of polis) {
      const b = pos.length / 3;
      for (const v of p) { pos.push(v.x, y, -v.y); col.push(tipo, 0, 0); }
      for (const [a, c, e] of THREE.ShapeUtils.triangulateShape(p, [])) idx.push(b + a, b + c, b + e);
    }
  }

  private suelo() {
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const n = 96, R = this.d.radio * 3;
    pos.push(0, -0.6, 0); col.push(0, 0, 0);
    for (let ring = 1; ring <= 12; ring++) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = R * (ring / 12) ** 1.6;
      pos.push(Math.cos(a) * r, -0.6, Math.sin(a) * r); col.push(0, 0, 0);
      const j = (i + 1) % n, q = 1 + (ring - 1) * n, s = q - n;
      if (ring === 1) idx.push(0, q + j, q + i);
      else idx.push(s + i, q + j, q + i, s + i, s + j, q + j);
    }
    this.capa(this.d.campo.map(puntos), 3, -0.35, pos, col, idx);
    this.capa(this.d.verde.map(puntos), 2, -0.15, pos, col, idx);
    this.capa(this.d.agua.map(puntos), 4, 0.35, pos, col, idx);
    // Calles: una cinta por tramo.
    const ancho = [3.5, 6.5, 9, 11, 17, 3];
    for (const [k, linea] of this.d.vias) {
      const p = puntos(linea), w = ancho[k] / 2, b = pos.length / 3;
      p.forEach((v, i) => {
        const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)];
        const l = Math.hypot(c.x - a.x, c.y - a.y) || 1, nx = (-(c.y - a.y) / l) * w, ny = ((c.x - a.x) / l) * w;
        const y = 0.05 + k * 0.03, t = k === 5 ? 0 : k >= 3 ? 5 : 1, g = k === 4 ? 1 : k === 2 ? 0.8 : k === 0 ? 0 : 0.45;
        pos.push(v.x + nx, y, -(v.y + ny), v.x - nx, y, -(v.y - ny));
        col.push(t, g, 0, t, g, 0);
        if (i) idx.push(b + i * 2 - 2, b + i * 2 - 1, b + i * 2, b + i * 2, b + i * 2 - 1, b + i * 2 + 1);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: PLANO_V, fragmentShader: PLANO_F, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    this.escena.add(m);
  }

  private casas() {
    const L = 600;
    const grupos = new Map<string, { pos: number[]; nor: number[]; muro: number[]; id: number[]; tipo: number[]; sem: number[]; idx: number[] }>();
    const { municipios, calles } = this.d;
    this.d.edificios.forEach((e, id) => {
      const [h10, plantas, flags, muni, huella, dir, anillos, partes] = e;
      const ext = puntos(anillos[0]);
      let cx = 0, cy = 0;
      for (const p of ext) { cx += p.x; cy += p.y; }
      cx /= ext.length; cy /= ext.length;
      const calle = dir ? calles[dir[0]] : null;
      this.edificios.push({
        id, plantas, plantasReales: !!(flags & 2), vivienda: !!(flags & 1), huella, altura: h10 / 10, municipio: municipios[muni] ?? "",
        calle: calle?.[0] ?? null, numero: dir ? dir[1] : null, cp: calle?.[2] || null, x: cx, y: cy,
      });
      const k = `${Math.floor(cx / L)}|${Math.floor(cy / L)}`;
      let g = grupos.get(k);
      if (!g) grupos.set(k, (g = { pos: [], nor: [], muro: [], id: [], tipo: [], sem: [], idx: [] }));
      const sem = (id * 0.61803) % 1, viv = (flags & 1) * 1000;
      const volumen = (rs: THREE.Vector2[][], y0: number, y1: number) => {
        const v = (x: number, y: number, z: number, nx: number, ny: number, nz: number, a: number, b: number) => {
          g.pos.push(x, y, -z); g.nor.push(nx, ny, -nz); g.muro.push(a, b); g.id.push(id); g.tipo.push(viv + y1); g.sem.push(sem);
          return g.pos.length / 3 - 1;
        };
        for (const p of rs) {
          for (let i = 0; i < p.length; i++) {
            const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.y - a.y);
            if (l < 0.05) continue;
            const nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l;
            // Centra las ventanas en el muro: ancho útil = múltiplo de 3,1 m.
            const u0 = -((l % 3.1) / 2);
            const q = v(a.x, y0, a.y, nx, 0, ny, u0, l);
            v(b.x, y0, b.y, nx, 0, ny, u0 + l, l); v(b.x, y1, b.y, nx, 0, ny, u0 + l, l); v(a.x, y1, a.y, nx, 0, ny, u0, l);
            g.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        }
        const todos = rs.flat(), q0 = g.pos.length / 3;
        for (const p of todos) v(p.x, y1, p.y, 0, 1, 0, 0, 0);
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rs[0], rs.slice(1))) g.idx.push(q0 + a, q0 + b, q0 + c);
      };
      if (partes?.length) for (const [h, min, an] of partes) volumen([puntos(an)], min / 10, h / 10);
      else volumen([ext, ...anillos.slice(1).map(puntos)], 0, h10 / 10);
    });
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
    for (const g of grupos.values()) {
      const b = new THREE.BufferGeometry();
      b.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
      b.setAttribute("normal", new THREE.Float32BufferAttribute(g.nor, 3));
      b.setAttribute("aMuro", new THREE.Float32BufferAttribute(g.muro, 2));
      b.setAttribute("aId", new THREE.Float32BufferAttribute(g.id, 1));
      b.setAttribute("aTipo", new THREE.Float32BufferAttribute(g.tipo, 1));
      b.setAttribute("aSemilla", new THREE.Float32BufferAttribute(g.sem, 1));
      b.setIndex(g.idx);
      b.computeBoundingSphere();
      const m = new THREE.Mesh(b, mat);
      this.trozos.push(m);
      this.escena.add(m);
    }
  }

  private arboles(max: number) {
    const sitios: [number, number, number][] = [];
    const azar = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    for (const a of this.d.verde) {
      const p = puntos(a), n = Math.min(60, Math.abs(THREE.ShapeUtils.area(p)) / 110);
      const b = new THREE.Box2().setFromPoints(p);
      for (let i = 0, k = 0; k < n && i < n * 5; i++) {
        const x = b.min.x + azar() * (b.max.x - b.min.x), y = b.min.y + azar() * (b.max.y - b.min.y);
        let dentro = false;
        for (let q = 0, w = p.length - 1; q < p.length; w = q++)
          if (p[q].y > y !== p[w].y > y && x < ((p[w].x - p[q].x) * (y - p[q].y)) / (p[w].y - p[q].y) + p[q].x) dentro = !dentro;
        if (dentro) { sitios.push([x, y, 1.5 + azar() * 1.5]); k++; }
      }
    }
    const paso = Math.max(1, sitios.length / max), n = Math.floor(sitios.length / paso);
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: "uniform float uTiempo; varying vec3 vN; varying vec3 vP; void main(){ vec4 w = instanceMatrix * vec4(position, 1.); float c = smoothstep(0., 1., uTiempo - length(instanceMatrix[3].xz) * .00095 - .4); w.y *= c; vN = normal; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: BRUMA + "uniform float uDia; uniform float uRadio; uniform vec3 uNoche; uniform vec3 uCielo; varying vec3 vN; varying vec3 vP; void main(){ float l = .55 + .45 * max(dot(normalize(vN), normalize(vec3(-.55,.62,.5))), 0.); vec3 c = mix(vec3(.07,.235,.175), vec3(.36,.56,.30), uDia) * l; gl_FragColor = vec4(mix(c, bruma(vP, uDia, uNoche, uCielo), smoothstep(uRadio*.7, uRadio*.99, length(vP.xz))), 1.); }",
    }), n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const [x, y, s] = sitios[Math.floor(i * paso)];
      mesh.setMatrixAt(i, m.makeScale(s, s * 1.25, s).setPosition(x, s * 1.3, -y));
    }
    mesh.frustumCulled = false;
    this.escena.add(mesh);
  }

  /** Farolas: puntos de luz cálida a los dos lados de cada calle. */
  private farolas(max: number) {
    const pos: number[] = [];
    for (const [k, l] of this.d.vias) {
      if (k === 0 || k === 5) continue;
      const p = puntos(l), paso = k === 1 ? 26 : 32, w = [0, 3.4, 4.8, 6, 9][k];
      let resto = paso / 2, lado = 1;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], d = a.distanceTo(b);
        for (; resto < d; resto += paso, lado = -lado) {
          const f = resto / d, nx = (-(b.y - a.y) / d) * w * lado, ny = ((b.x - a.x) / d) * w * lado;
          pos.push(a.x + (b.x - a.x) * f + nx, 5.5, -(a.y + (b.y - a.y) * f + ny));
        }
        resto -= d;
      }
    }
    // Las más cercanas al centro primero: en el móvil se quedan fuera las del borde.
    const orden = Array.from({ length: pos.length / 3 }, (_, i) => i).sort((a, b) => Math.hypot(pos[a * 3], pos[a * 3 + 2]) - Math.hypot(pos[b * 3], pos[b * 3 + 2])).slice(0, max);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(orden.flatMap((i) => pos.slice(i * 3, i * 3 + 3)), 3));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: "uniform float uTiempo; uniform float uRadio; uniform float uHaySel; varying float vA; void main(){ float d = length(position.xz); vec4 mv = viewMatrix * vec4(position, 1.); float s = 6200. / -mv.z; gl_PointSize = clamp(s, 2.2, 30.); vA = smoothstep(0., .5, uTiempo - d * .00095 - .9) * (1. - smoothstep(uRadio*.65, uRadio*.95, d)) * clamp(s / 3.2, .35, 1.) * (1. - uHaySel * .45); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "varying float vA; uniform float uDia; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(1. - d, 0.); a = a * a * a; gl_FragColor = vec4(vec3(1.,.60,.24) * a * vA * 1.35 * (1. - uDia), a); }",
    }));
    pts.frustumCulled = false;
    this.escena.add(pts);
  }

  /** Luces de coches: blancas en un sentido y rojas en el otro. */
  private trafico(n: number) {
    const rutas = this.d.vias.filter(([k, l]) => k >= 2 && k <= 4 && l.length >= 4).map(([k, l]) => {
      const p = puntos(l), out = new Float32Array(p.length * 3 + 1);
      let s = 0;
      p.forEach((v, i) => { if (i) s += v.distanceTo(p[i - 1]); out.set([v.x, v.y, s], i * 3 + 1); });
      out[0] = k;
      return out;
    }).filter((r) => r[r.length - 1] > 40);
    if (!rutas.length) return;
    const largo = rutas.map((r) => r[r.length - 1] * (r[0] === 4 ? 3 : 1)), total = largo.reduce((a, b) => a + b, 0);
    const est = new Float32Array(n * 4), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let q = ((i + 0.5) / n) * total, r = 0;
      while (q > largo[r] && r < rutas.length - 1) q -= largo[r++];
      const ida = i % 2 ? 1 : -1;
      est.set([r, Math.random() * rutas[r][rutas[r].length - 1], ida * (rutas[r][0] === 4 ? 26 : 11) * (0.8 + Math.random() * 0.4), 0], i * 4);
      col.set(ida > 0 ? [1, 0.9, 0.7] : [1, 0.16, 0.08], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: "attribute vec3 aCol; varying vec3 vC; uniform float uRadio; uniform float uTiempo; void main(){ vC = aCol * (1. - smoothstep(uRadio*.6, uRadio*.9, length(position.xz))) * smoothstep(1.5, 4., uTiempo); vec4 mv = viewMatrix * vec4(position, 1.); gl_PointSize = clamp(5200. / -mv.z, 2., 22.); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "varying vec3 vC; uniform float uDia; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - d, 0.), 2.); gl_FragColor = vec4(vC * a * 1.7 * (1. - uDia * .85), a); }",
    }));
    pts.frustumCulled = false;
    this.escena.add(pts);
    this.coches = { pts, rutas, est };
  }

  private moverCoches(dt: number) {
    const c = this.coches;
    if (!c) return;
    const p = c.pts.geometry.getAttribute("position") as THREE.BufferAttribute, a = p.array as Float32Array;
    for (let i = 0; i < a.length / 3; i++) {
      const r = c.rutas[c.est[i * 4]], fin = r[r.length - 1], v = c.est[i * 4 + 2];
      let s = c.est[i * 4 + 1] + v * dt;
      if (s > fin) s -= fin; else if (s < 0) s += fin;
      c.est[i * 4 + 1] = s;
      let k = 4;
      while (k < r.length - 3 && r[k + 2] < s) k += 3;
      const l = r[k + 2] - r[k - 1] || 1, f = (s - r[k - 1]) / l, dx = (r[k] - r[k - 3]) / l, dy = (r[k + 1] - r[k - 2]) / l;
      const lado = (v > 0 ? 1 : -1) * (r[0] === 4 ? 5 : 2.2);
      a[i * 3] = r[k - 3] + dx * l * f + dy * lado;
      a[i * 3 + 1] = 1.4;
      a[i * 3 + 2] = -(r[k - 2] + dy * l * f - dx * lado);
    }
    p.needsUpdate = true;
  }

  /* ---------- Interacción ---------- */
  private rayo = new THREE.Raycaster();
  private apuntar(cx: number, cy: number): Edificio | null {
    const b = this.r.domElement.getBoundingClientRect();
    this.rayo.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam);
    const h = this.rayo.intersectObjects(this.trozos, false)[0];
    if (!h?.face) return null;
    const id = ((h.object as THREE.Mesh).geometry.getAttribute("aId") as THREE.BufferAttribute).getX(h.face.a);
    return this.edificios[id] ?? null;
  }

  private eventos() {
    const el = this.r.domElement;
    let ini = { x: 0, y: 0, t: 0 }, pend = 0, dedos = 0, multi = false;
    const on = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      el.addEventListener(n, f as EventListener, o);
      this.limpiar.push(() => el.removeEventListener(n, f as EventListener, o));
    };
    const gesto = () => {
      this.ctl.autoRotate = false;
      this.vuelo = null;
      if (!this.tocado) { this.tocado = true; this.onPrimerGesto?.(); }
    };
    on("pointerdown", (e) => { dedos++; if (dedos > 1) multi = true; else { multi = false; ini = { x: e.clientX, y: e.clientY, t: e.timeStamp }; } gesto(); });
    on("wheel", gesto, { passive: true });
    on("pointerup", (e) => {
      dedos = Math.max(0, dedos - 1);
      if (multi || Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 7 || e.timeStamp - ini.t > 600) return;
      const ed = this.apuntar(e.clientX, e.clientY);
      this.onElegir?.(ed);
    });
    on("pointercancel", () => { dedos = 0; });
    on("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons || pend) return;
      pend = requestAnimationFrame(() => {
        pend = 0;
        const ed = this.apuntar(e.clientX, e.clientY);
        this.u.uHover.value = ed ? ed.id : -1;
        el.style.cursor = ed ? "pointer" : "grab";
        this.onHover?.(ed, e.clientX, e.clientY);
      });
    });
    on("pointerleave", () => { this.u.uHover.value = -1; this.onHover?.(null, 0, 0); });
    const perdido = (e: Event) => e.preventDefault();
    el.addEventListener("webglcontextlost", perdido);
  }

  /** Vuela hasta un edificio y lo ilumina. null = quitar la selección. */
  elegir(e: Edificio | null) {
    this.sel = e;
    this.selMeta = e ? 1 : 0;
    this.u.uPiso.value = -1;
    if (!e) return;
    this.tocado = true;
    this.ctl.autoRotate = false;
    this.u.uSel.value = e.id;
    this.u.uOnda.value.set(e.x, -e.y, 0, 1);
    const r = Math.max(9, Math.sqrt(e.huella / Math.PI) * 1.15);
    this.haz.position.set(e.x, 0, -e.y);
    this.haz.scale.set(r, 230, r);
    this.haz.visible = true;
    const az = Math.atan2(this.cam.position.x - this.ctl.target.x, this.cam.position.z - this.ctl.target.z) + 0.35;
    const dist = Math.min(420, 165 + e.altura * 3 + Math.sqrt(e.huella) * 1.6);
    this.volar(new THREE.Vector3(e.x, e.altura * 0.45, -e.y), new THREE.Vector3(Math.sin(az) * dist, dist * 0.52, Math.cos(az) * dist), 2.1, 60);
  }

  /** Ilumina una planta (0 = bajos). -1 = ninguna. */
  planta(n: number) { this.u.uPiso.value = n; }
  dia(si: boolean) { this.diaMeta = si ? 1 : 0; }
  etiquetar(e: Etiqueta[]) { this.etiquetas = e; }
  /** Espacio que tapa la ficha (px): el edificio queda centrado en la parte libre. */
  hueco(x: number, y: number) { this.margen = { x, y }; this.medir(); }
  volarA(x: number, y: number, dist = 520) {
    this.volar(new THREE.Vector3(x, 0, -y), new THREE.Vector3(dist * 0.55, dist * 0.75, dist * 0.7), 2.2, 80);
  }
  zoom(f: number) {
    const o = this.cam.position.clone().sub(this.ctl.target).multiplyScalar(f);
    if (o.length() > this.ctl.minDistance && o.length() < this.ctl.maxDistance) this.volar(this.ctl.target.clone(), o, 0.45, 0);
  }

  private volar(obj: THREE.Vector3, off: THREE.Vector3, dur: number, alto: number) {
    if (this.reducido) { this.ctl.target.copy(obj); this.cam.position.copy(obj).add(off); return; }
    this.vuelo = { t: 0, dur, p0: this.ctl.target.clone(), p1: obj, o0: this.cam.position.clone().sub(this.ctl.target), o1: off, alto: alto * Math.min(1, obj.distanceTo(this.ctl.target) / 400) };
  }

  /* ---------- Bucle ---------- */
  private medir() {
    const w = this.caja.clientWidth, h = this.caja.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h);
    this.comp?.setPixelRatio(this.r.getPixelRatio());
    this.comp?.setSize(w, h);
    this.bloom?.setSize(w / 2, h / 2);
    this.cam.aspect = w / h;
    this.cam.fov = w < h ? 52 : 38;
    if (this.margen.x || this.margen.y) this.cam.setViewOffset(w, h, this.margen.x / 2, this.margen.y / 2, w, h);
    else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }

  /** Avanza la escena dt segundos y dibuja. */
  paso(dt: number) {
    const u = this.u;
    u.uTiempo.value += dt;
    u.uDia.value += (this.diaMeta - u.uDia.value) * Math.min(1, dt * 2.4);
    u.uHaySel.value += (this.selMeta - u.uHaySel.value) * Math.min(1, dt * 4);
    if (this.selMeta === 0 && u.uHaySel.value < 0.02) { u.uSel.value = -1; this.haz.visible = false; }
    u.uOnda.value.z = (u.uOnda.value.z + dt * 95) % 330;
    u.uOnda.value.w = u.uHaySel.value;
    const v = this.vuelo;
    if (v) {
      v.t = Math.min(1, v.t + dt / v.dur);
      const e = v.t < 0.5 ? 4 * v.t ** 3 : 1 - (-2 * v.t + 2) ** 3 / 2;
      this.ctl.target.lerpVectors(v.p0, v.p1, e);
      // Interpola el desplazamiento en esféricas para girar alrededor del objetivo en vez de atravesarlo.
      const a = new THREE.Spherical().setFromVector3(v.o0), b = new THREE.Spherical().setFromVector3(v.o1);
      let dth = b.theta - a.theta;
      if (dth > Math.PI) dth -= 2 * Math.PI; else if (dth < -Math.PI) dth += 2 * Math.PI;
      const s = new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dth * e);
      this.cam.position.setFromSpherical(s).add(this.ctl.target);
      this.cam.position.y += Math.sin(e * Math.PI) * v.alto;
      if (v.t >= 1) { this.vuelo = null; if (!this.reducido && (!this.tocado || this.sel)) this.ctl.autoRotate = true; }
    }
    // No dejar salir del mapa.
    const t = this.ctl.target, l = Math.hypot(t.x, t.z), max = this.d.radio * 0.72;
    if (l > max) { const dx = t.x * (max / l - 1), dz = t.z * (max / l - 1); t.x += dx; t.z += dz; this.cam.position.x += dx; this.cam.position.z += dz; }
    if (!v) this.ctl.update(dt); else this.cam.lookAt(t);
    if (!this.reducido) this.moverCoches(dt);
    if (this.bloom) this.bloom.strength = 0.5 * (1 - u.uDia.value) + 0.02;
    if (this.comp && u.uDia.value < 0.97) this.comp.render(dt);
    else this.r.render(this.escena, this.cam);
    this.rotular();
  }

  private tmp = new THREE.Vector3();
  private rotular() {
    const w = this.caja.clientWidth, h = this.caja.clientHeight;
    for (const e of this.etiquetas) {
      const p = this.tmp.set(e.x, e.h, -e.y);
      const d = p.distanceTo(this.cam.position);
      p.project(this.cam);
      const ver = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && d < (e.lejos ?? 1e9) && this.u.uTiempo.value > 2.6;
      e.el.style.opacity = ver ? "1" : "0";
      e.el.style.visibility = ver ? "visible" : "hidden";
      if (ver) e.el.style.transform = `translate(${(((p.x + 1) / 2) * w).toFixed(1)}px,${(((1 - p.y) / 2) * h).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  arrancar() {
    const f = (ms: number) => {
      this.raf = requestAnimationFrame(f);
      const dt = Math.min(0.06, (ms - this.ultimo) / 1000 || 0.016);
      this.ultimo = ms;
      // Si el equipo no puede con los brillos, se quitan (y luego se baja la nitidez).
      this.lento = dt > 0.045 ? this.lento + 1 : Math.max(0, this.lento - 0.5);
      if (this.lento > 40) {
        this.lento = 0;
        if (this.comp) { this.comp.dispose(); this.comp = null; this.bloom = null; }
        else if (this.r.getPixelRatio() > 1) { this.r.setPixelRatio(1); this.medir(); }
      }
      this.paso(dt);
    };
    this.raf = requestAnimationFrame(f);
  }

  parar() {
    cancelAnimationFrame(this.raf);
    for (const f of this.limpiar) f();
    this.ctl.dispose();
    this.escena.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x?.dispose());
    });
    this.comp?.dispose();
    this.r.dispose();
    this.r.domElement.remove();
  }
}
