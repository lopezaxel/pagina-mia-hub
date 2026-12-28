// Globo 3D del hero (Three.js). Se arma con `npm run globe` y genera public/js/globe3d.js.
//
// Si no hay WebGL, si el visitante pidió menos movimiento o si algo falla, no hace nada y queda el globo 2D
// que dibuja script.js. Cuando el 3D arranca, agrega .globe-3d a <html>: el CSS esconde el 2D y script.js
// deja de animarlo. Si se pierde el contexto de WebGL, avisa con el evento "globe:fallback" y vuelve el 2D.
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, EdgesGeometry, Group,
  IcosahedronGeometry, Line, LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points,
  RingGeometry, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LAND, STEP, LAT0, LAT1 } from './land.js';

const root = document.documentElement;
const hero = document.getElementById('hero');
const flat = document.getElementById('heroGlobe');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (hero && flat && !reduce) {
  try { start(); } catch (err) { root.classList.remove('globe-3d'); console.warn('globo 3D no disponible:', err); }
}

function start() {
  const D = Math.PI / 180, TAU = Math.PI * 2;
  const mobile = matchMedia('(max-width: 860px)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------- Renderer ----------
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-globe hero-globe--3d';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(new Color(0x0b0707), 1);
  flat.after(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.6, 0.45, 0.32);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const col = hex => new Color(hex);
  const uTime = { value: 0 };
  const uPR = { value: 1 };
  const uR = { value: 300 }; // radio del globo en px de pantalla: los tamaños de puntos se derivan de acá

  // ---------- Fondo: nebulosa y vía láctea (cuadro a pantalla completa) ----------
  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: { uTime, uA: { value: col(0x5a0a14) }, uB: { value: col(0x4a0830) }, uAspect: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime, uAspect; uniform vec3 uA, uB;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int k = 0; k < 5; k++) { v += a*n(p); p *= 2.03; a *= .5; } return v; }
      void main(){
        vec2 p = vec2(vUv.x * uAspect, vUv.y);
        float t = uTime * .006;
        float c = fbm(p * 2.2 + vec2(t, -t));
        float band = exp(-pow((vUv.y - (0.95 - vUv.x * .55)) * 3.2, 2.));
        vec3 col = uA * smoothstep(.45, 1., c) * .55 + uB * smoothstep(.55, 1., fbm(p * 3.1 - 7.)) * .45;
        col += vec3(.16, .06, .07) * band * smoothstep(.3, .9, c) * .6;
        gl_FragColor = vec4(col * .22, 1.);
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);

  // ---------- Estrellas (en coordenadas de pantalla: siempre cubren todo el fondo) ----------
  {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const COUNT = mobile.matches ? 1600 : 3400;
    const pos = new Float32Array(COUNT * 3), aS = new Float32Array(COUNT), aP = new Float32Array(COUNT), aC = new Float32Array(COUNT);
    for (let k = 0; k < COUNT; k++) {
      let x, y;
      if (k < COUNT * 0.35) { // banda diagonal más densa: la vía láctea
        const u = rnd() * 2 - 1, v = (rnd() + rnd() + rnd() - 1.5) * 0.32;
        x = u; y = 0.9 - (u + 1) * 0.55 + v;
      } else { x = rnd() * 2 - 1; y = rnd() * 2 - 1; }
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = 0;
      const b = rnd();
      aS[k] = b < 0.025 ? 3.6 : b < 0.15 ? 2.1 : 1.2;
      aP[k] = rnd() * TAU; aC[k] = rnd();
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aS', new BufferAttribute(aS, 1));
    g.setAttribute('aP', new BufferAttribute(aP, 1));
    g.setAttribute('aC', new BufferAttribute(aC, 1));
    const stars = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
      uniforms: { uTime, uPR },
      vertexShader: `
        attribute float aS, aP, aC; uniform float uTime, uPR; varying float vA; varying vec3 vC;
        void main(){
          float tw = .55 + .45 * sin(uTime * (.6 + fract(aP * 3.1) * 2.2) + aP);
          vA = (.35 + .65 * fract(aP * 7.7)) * mix(1., tw, step(.55, fract(aP * 5.3)));
          vC = aC < .22 ? vec3(1., .62, .56) : aC < .32 ? vec3(.75, .8, 1.) : vec3(1.);
          gl_PointSize = aS * uPR * (aS > 3. ? (.8 + .5 * tw) : 1.);
          gl_Position = vec4(position.xy, .998, 1.);
        }`,
      fragmentShader: `
        varying float vA; varying vec3 vC;
        void main(){
          vec2 q = gl_PointCoord - .5; float d = length(q);
          float core = smoothstep(.5, .0, d);
          float cross = max(smoothstep(.05, .0, abs(q.x)), smoothstep(.05, .0, abs(q.y))) * smoothstep(.5, .1, d);
          gl_FragColor = vec4(vC * (core + cross * .5) * vA * .8, 1.);
        }`,
    }));
    stars.frustumCulled = false; stars.renderOrder = -9;
    scene.add(stars);
  }

  // ---------- Globo ----------
  const tilt = new Group(); // inclinación: Sudamérica y Salta hacia la cámara
  const spin = new Group(); // giro de la tierra
  tilt.add(spin); scene.add(tilt);
  tilt.rotation.x = -30 * D;

  const toVec = (lat, lon, r = 1) => new Vector3(
    r * Math.cos(lat * D) * Math.sin(lon * D), r * Math.sin(lat * D), r * Math.cos(lat * D) * Math.cos(lon * D));

  // Cuerpo oscuro: tapa todo lo que queda del otro lado.
  const body = new Mesh(new SphereGeometry(1, 96, 64), new MeshBasicMaterial({ color: col(0x0c0304) }));
  body.renderOrder = 0;
  spin.add(body);

  // Borde iluminado por dentro (fresnel), más fuerte arriba.
  const viewNormal = `
    varying vec3 vN; varying vec3 vV;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv; }`;
  spin.add(new Mesh(new SphereGeometry(1.002, 96, 64), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uC: { value: col(0xff4a3a) }, uHi: { value: col(0xffb4a6) } },
    vertexShader: viewNormal,
    fragmentShader: `
      varying vec3 vN; varying vec3 vV; uniform vec3 uC, uHi;
      void main(){ float f = 1. - max(dot(vN, vV), 0.); float rim = pow(f, 3.2);
        float top = .45 + .55 * smoothstep(-.4, .9, vN.y);
        gl_FragColor = vec4(mix(uC, uHi, pow(f, 6.)) * rim * top * .42, 1.); }`,
  })));

  // Atmósfera exterior.
  const atmo = new Mesh(new SphereGeometry(1.16, 64, 48), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: BackSide,
    uniforms: { uC: { value: col(0xe11d26) } },
    vertexShader: viewNormal,
    fragmentShader: `
      varying vec3 vN; varying vec3 vV; uniform vec3 uC;
      // Cara interna de una esfera más grande: brilla pegada al borde del globo y se apaga hacia afuera.
      void main(){ float nz = -dot(vN, vV); float i = pow(clamp(nz * 1.95, 0., 1.), 3.2) * .38;
        gl_FragColor = vec4(uC * i, 1.); }`,
  }));
  tilt.add(atmo);

  // Puntos de tierra: más brillo hacia el borde, así el centro (donde va el texto) queda más oscuro.
  {
    const raw = atob(LAND), pts = [];
    let i = 0;
    for (let lat = LAT0; lat <= LAT1 + 1e-9; lat += STEP) {
      const n = Math.max(1, Math.floor(360 * Math.cos(lat * D) / STEP + 0.5));
      for (let j = 0; j < n; j++, i++) {
        if (raw.charCodeAt(i >> 3) & (1 << (i & 7))) pts.push(toVec(lat, -180 + (j + 0.5) * 360 / n, 1.004));
      }
    }
    const g = new BufferGeometry().setFromPoints(pts);
    spin.add(new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uR, uPR, uC: { value: col(0xff3b2e) }, uHi: { value: col(0xffa293) } },
      vertexShader: `
        uniform float uR, uPR; varying float vF;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.);
          vec3 n = normalize(normalMatrix * normalize(position)); vF = max(dot(n, normalize(-mv.xyz)), 0.);
          gl_PointSize = max(1.4, uR * .0075) * uPR * (.62 + .38 * vF);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        varying float vF; uniform vec3 uC, uHi;
        void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
          float e = 1. - vF; float a = (.3 + .55 * e * e) * smoothstep(.5, .2, d);
          gl_FragColor = vec4(mix(uC, uHi, e * e) * a, 1.); }`,
    })));

    // Destellos de ciudades: algunos puntos de tierra titilan fuerte.
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const C = 42, cp = new Float32Array(C * 3), ph = new Float32Array(C);
    for (let k = 0; k < C; k++) { const p = pts[Math.floor(rnd() * pts.length)]; cp.set([p.x * 1.002, p.y * 1.002, p.z * 1.002], k * 3); ph[k] = rnd() * TAU; }
    const cg = new BufferGeometry();
    cg.setAttribute('position', new BufferAttribute(cp, 3));
    cg.setAttribute('aP', new BufferAttribute(ph, 1));
    spin.add(new Points(cg, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime, uR, uPR, uC: { value: col(0xffd2c6) } },
      vertexShader: `
        attribute float aP; uniform float uTime, uR, uPR; varying float vA;
        void main(){ float s = max(0., sin(uTime * (.7 + fract(aP) * 1.3) + aP)); vA = s * s;
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          gl_PointSize = uR * .045 * uPR * (.4 + .6 * vA); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        varying float vA; uniform vec3 uC;
        void main(){ float d = length(gl_PointCoord - .5); float g = pow(smoothstep(.5, 0., d), 2.6);
          gl_FragColor = vec4(uC * g * vA * .9, 1.); }`,
    })));
  }

  // Red facetada: una cáscara de triángulos apenas por encima del globo, con nodos de luz que titilan.
  const shell = new Group();
  tilt.add(shell);
  {
    const ico = new IcosahedronGeometry(1.07, 1);
    shell.add(new LineSegments(new EdgesGeometry(ico, 1), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uC: { value: col(0xff6a56) } },
      vertexShader: `varying float vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.);
        vF = max(dot(normalize(normalMatrix * normalize(position)), normalize(-mv.xyz)), 0.); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vF; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC * (.05 + .2 * pow(1. - vF, 2.)), 1.); }`,
    })));
    // Nodos únicos de la red.
    const p = ico.getAttribute('position'), seen = new Map();
    for (let k = 0; k < p.count; k++) {
      const key = `${p.getX(k).toFixed(3)},${p.getY(k).toFixed(3)},${p.getZ(k).toFixed(3)}`;
      if (!seen.has(key)) seen.set(key, [p.getX(k), p.getY(k), p.getZ(k)]);
    }
    const nodes = [...seen.values()], np = new Float32Array(nodes.length * 3), nph = new Float32Array(nodes.length);
    nodes.forEach((v, k) => { np.set(v, k * 3); nph[k] = (k * 2.399) % TAU; });
    const ng = new BufferGeometry();
    ng.setAttribute('position', new BufferAttribute(np, 3));
    ng.setAttribute('aP', new BufferAttribute(nph, 1));
    shell.add(new Points(ng, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime, uR, uPR, uC: { value: col(0xffc0b2) } },
      vertexShader: `
        attribute float aP; uniform float uTime, uR, uPR; varying float vA;
        void main(){ vA = .5 + .5 * sin(uTime * 1.5 + aP);
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          gl_PointSize = uR * .05 * uPR * (.55 + .45 * vA); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        varying float vA; uniform vec3 uC;
        void main(){ float d = length(gl_PointCoord - .5); float g = pow(smoothstep(.5, 0., d), 3.);
          gl_FragColor = vec4(uC * g * (.25 + .6 * vA), 1.); }`,
    })));
  }

  // Arcos de luz desde Salta hacia otras ciudades, con una luz que los recorre.
  const SALTA = [-24.79, -65.41];
  const DEST = [[-34.6, -58.4], [-33.45, -70.66], [-23.55, -46.63], [-12.05, -77.04], [4.71, -74.07], [19.43, -99.13], [25.76, -80.19], [40.42, -3.7], [51.5, -0.12], [40.71, -74.0]];
  const arcMat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime, uC: { value: col(0xff4a38) }, uHi: { value: col(0xffe2d8) } },
    vertexShader: `attribute float aT; attribute float aO; varying float vT; varying float vO;
      void main(){ vT = aT; vO = aO; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
      varying float vT; varying float vO; uniform float uTime; uniform vec3 uC, uHi;
      void main(){ float head = fract(uTime * .22 + vO) * 1.5; float d = head - vT;
        float tail = d > 0. && d < .28 ? pow(1. - d / .28, 2.) : 0.;
        gl_FragColor = vec4(mix(uC, uHi, tail) * (.14 + 1.4 * tail), 1.); }`,
  });
  {
    const a = toVec(...SALTA, 1);
    DEST.forEach(([la, lo], k) => {
      const b = toVec(la, lo, 1), w = a.angleTo(b), P = 64;
      const pos = new Float32Array((P + 1) * 3), aT = new Float32Array(P + 1), aO = new Float32Array(P + 1).fill(k * 0.29);
      for (let s = 0; s <= P; s++) {
        const t = s / P, v = a.clone().multiplyScalar(Math.sin((1 - t) * w)).add(b.clone().multiplyScalar(Math.sin(t * w))).divideScalar(Math.sin(w));
        v.multiplyScalar(1.004 + Math.sin(Math.PI * t) * Math.min(0.32, w * 0.24));
        pos.set([v.x, v.y, v.z], s * 3); aT[s] = t;
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('aT', new BufferAttribute(aT, 1));
      g.setAttribute('aO', new BufferAttribute(aO, 1));
      spin.add(new Line(g, arcMat));
    });
  }

  // Textura de luz redonda para Salta y los cometas.
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,200,188,0.9)');
    gr.addColorStop(0.4, 'rgba(255,70,52,0.35)'); gr.addColorStop(1, 'rgba(255,40,30,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new CanvasTexture(c);
  })();
  const glow = size => {
    const s = new Sprite(new SpriteMaterial({ map: glowTex, blending: AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.setScalar(size); return s;
  };

  // Salta: luz fuerte y un anillo que late sobre la superficie.
  const saltaPos = toVec(...SALTA, 1.006);
  const salta = glow(0.16); salta.material.depthTest = false; salta.position.copy(saltaPos); spin.add(salta);
  const tmp = new Vector3();
  const ring = new Mesh(new RingGeometry(0.8, 1, 48), new MeshBasicMaterial({ color: col(0xff7a66), transparent: true, blending: AdditiveBlending, depthWrite: false }));
  ring.position.copy(saltaPos); ring.lookAt(saltaPos.clone().multiplyScalar(2)); spin.add(ring);

  // Órbitas: anillos inclinados con un cometa que deja estela; el globo tapa la mitad de atrás.
  const orbits = [[1.2, -0.22, 0.12, 0.05, 0], [1.34, 0.16, -0.1, -0.035, 2.2]].map(([r, rx, rz, spd, off]) => {
    const grp = new Group(); grp.rotation.set(Math.PI / 2 + rx * 2.2, 0, rz * 2.2);
    const P = 256, pos = new Float32Array((P + 1) * 3), aA = new Float32Array(P + 1);
    for (let s = 0; s <= P; s++) { const t = s / P * TAU; pos.set([Math.cos(t) * r, Math.sin(t) * r, 0], s * 3); aA[s] = s / P; }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aA', new BufferAttribute(aA, 1));
    const uHead = { value: 0 };
    grp.add(new Line(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uHead, uC: { value: col(0xff4a38) }, uHi: { value: col(0xffe0d6) }, uDir: { value: Math.sign(spd) } },
      vertexShader: `attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying float vA; uniform float uHead, uDir; uniform vec3 uC, uHi;
        void main(){ float d = fract((uHead - vA) * uDir); float tail = d < .3 ? pow(1. - d / .3, 2.) : 0.;
          gl_FragColor = vec4(mix(uC, uHi, tail) * (.06 + 1.2 * tail), 1.); }`,
    })));
    const comet = glow(0.14); grp.add(comet);
    scene.add(grp);
    return { grp, r, spd, off, uHead, comet };
  });

  // ---------- Tamaño y encuadre ----------
  // El globo va centrado y grande, asomando desde abajo como en una portada; en celular, arriba del título.
  let W = 0, H = 0;
  const layout = () => {
    W = hero.clientWidth; H = hero.clientHeight;
    if (!W || !H) return;
    const vh = Math.min(innerHeight, H);
    const pr = Math.min(devicePixelRatio || 1, mobile.matches ? 1.5 : 1.75);
    uPR.value = pr;
    renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
    composer.setPixelRatio(pr); composer.setSize(W, H);
    const Rpx = mobile.matches ? W * 0.62 : Math.min(W * 0.46, vh * 0.9);
    const cy = mobile.matches ? vh * 0.52 : vh * 0.2 + Rpx; // en celular, el globo entero detrás del título
    uR.value = Rpx;
    // Distancia de cámara para que la esfera mida Rpx en pantalla, y corrimiento de la vista para centrarla en cy.
    const k = Rpx * Math.tan(camera.fov * D / 2) / (H / 2);
    camera.position.set(0, 0, Math.sqrt(1 + 1 / (k * k)));
    camera.aspect = W / H;
    camera.setViewOffset(W, H, 0, H / 2 - cy, W, H);
    camera.updateProjectionMatrix();
    sky.material.uniforms.uAspect.value = W / H;
    bloom.strength = mobile.matches ? 0.5 : 0.6;
  };

  // ---------- Animación ----------
  const cam = { x: 0, y: 0, tx: 0, ty: 0 };
  if (fine) addEventListener('pointermove', e => { cam.tx = (e.clientX / innerWidth - 0.5) * 2; cam.ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });

  const t0 = performance.now();
  const frame = now => {
    const t = (now - t0) / 1000;
    uTime.value = t;
    cam.x += (cam.tx - cam.x) * 0.05; cam.y += (cam.ty - cam.y) * 0.05;
    spin.rotation.y = (95 - t * 4 - cam.x * 10) * D;    // gira de derecha a izquierda; arranca con Sudamérica de frente
    shell.rotation.y = (40 - t * 2.2 - cam.x * 6) * D;  // la red gira más lento: da profundidad
    tilt.rotation.x = (-30 + cam.y * 5) * D;
    const ph = (t % 2.4) / 2.4;
    ring.scale.setScalar(0.02 + ph * 0.09); ring.material.opacity = 1 - ph;
    salta.scale.setScalar(0.15 + 0.03 * Math.sin(t * 2.6));
    // La luz de Salta se dibuja sin prueba de profundidad (para que el halo no se corte contra la esfera):
    // se apaga a mano cuando Salta queda del otro lado.
    tilt.updateMatrixWorld(); salta.getWorldPosition(tmp);
    salta.visible = tmp.dot(camera.position.clone().sub(tmp)) > 0;
    for (const o of orbits) {
      const a = (o.off + t * o.spd * TAU) % TAU, ah = ((a % TAU) + TAU) % TAU;
      o.uHead.value = ah / TAU;
      o.comet.position.set(Math.cos(ah) * o.r, Math.sin(ah) * o.r, 0);
    }
    composer.render();
  };

  // Solo anima con el hero a la vista y la pestaña visible; "running" evita loops duplicados.
  let visible = true, running = false, last = 0;
  const tick = now => {
    if (!visible) { running = false; return; }
    requestAnimationFrame(tick);
    if (now - last < 15) return; // tope ~60 fps
    last = now;
    frame(now);
  };
  const go = () => { if (running || !visible) return; running = true; requestAnimationFrame(tick); };

  layout();
  frame(performance.now());
  root.classList.add('globe-3d');
  new ResizeObserver(layout).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; go(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; go(); });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); visible = false;
    root.classList.remove('globe-3d'); canvas.remove();
    document.dispatchEvent(new Event('globe:fallback'));
  });
  go();
}
