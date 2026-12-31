'use strict';
const $ = s => document.querySelector(s);
const cv = $('#stage'), g = cv.getContext('2d');
const INK = '#1c0f09', INNER = '#5d1a10', TEETH = '#f7ecd8', TONGUE = '#c4562f', LIP = '#8a3a1c';
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const nice = s => s.replace(/_/g, ' ');

/* ---------- images ---------- */
const IMG = { rig: {}, views: {}, hands: {}, poses: {}, mouths: {} };
const BASE_IMG = { rig:{}, views:{}, hands:{}, poses:{}, mouths:{} };
const CUSTOM_FILES = new Map();
const CUSTOM_URLS = new Set();
let bgImage = null;
const CUSTOM = {};
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* ---------- arm poses, angles in degrees for the arm on the viewer's left ---------- */
const POSE = {
  reposo: [99.7, 98.6], saludar: [166, 262], arriba: [230, 262], T: [180, 181], cadera: [134, 42],
  cruzado: [80, -10], cruzado2: [84, 4], menton: [80, -72, .9, 1.25], cabeza: [224, -46], boca: [78, -78, .85, 1.45],
  pecho: [100, -42], senalar: [172, 183], senalarUp: [205, 268], encoger: [122, 212], explicar: [110, 208],
  aplauso: [97, -26], juntos: [100, -20], puno: [206, 276], alto: [128, 256], pulgar: [132, -82],
  paz: [134, 262], atras: [88, 54], correr: [104, -52, .92, .72]
};
const osc = (amp, hz, i) => t => { const v = Math.sin(t * hz * 6.2832) * amp; return i === 'b' ? [0, v] : [v * .5, v]; };
const arm = (p, hand, o) => Object.assign({ p, hand: hand || 'natural' }, o || {});
const REST = arm('reposo');
const ARMS = {
  reposo: [REST, REST],
  saludar: [arm('saludar', 'saludo', { osc: osc(17, 1.8, 'b') }), REST],
  saludar_con_las_dos: [arm('saludar', 'saludo', { osc: osc(17, 1.8, 'b') }), arm('saludar', 'saludo', { osc: osc(17, 1.8, 'b') })],
  brazos_arriba: [arm('arriba', 'palma_abierta'), arm('arriba', 'palma_abierta')],
  brazos_abiertos: [arm('T', 'palma_abierta'), arm('T', 'palma_abierta')],
  manos_en_la_cadera: [arm('cadera', 'puno_cerrado'), arm('cadera', 'puno_cerrado')],
  brazos_cruzados: [arm('cruzado', 'ninguna', { front: 1 }), arm('cruzado2', 'mano_recogida', { front: 1 })],
  mano_al_menton: [arm('menton', 'mano_recogida', { front: 1 }), REST],
  rascarse_la_cabeza: [arm('cabeza', 'mano_recogida', { front: 1, osc: osc(9, 3, 'b') }), REST],
  mano_a_la_boca: [arm('boca', 'mano_recogida', { front: 1 }), REST],
  mano_al_pecho: [arm('pecho', 'alto', { front: 1 }), REST],
  senalarse: [arm('pecho', 'indice_arriba', { front: 1 }), REST],
  senalar_a_la_izquierda: [arm('senalar', 'senalar_izquierda'), REST],
  senalar_a_la_derecha: [REST, arm('senalar', 'senalar_izquierda')],
  senalar_arriba: [REST, arm('senalarUp', 'indice_arriba')],
  encogerse_de_hombros: [arm('encoger', 'palma_inclinada'), arm('encoger', 'palma_inclinada')],
  explicar: [arm('explicar', 'palma_inclinada', { osc: osc(12, .9, 'b') }), arm('explicar', 'palma_inclinada', { osc: osc(-12, .9, 'b') })],
  aplaudir: [arm('aplauso', 'alto', { front: 1, dir: -68, osc: osc(10, 3.4, 'b') }), arm('aplauso', 'alto', { front: 1, dir: -68, osc: osc(10, 3.4, 'b') })],
  juntar_las_manos: [arm('juntos', 'mano_recogida', { front: 1, dir: -40 }), arm('juntos', 'mano_recogida', { front: 1, dir: -40 })],
  puno_en_alto: [REST, arm('puno', 'puno_cerrado')],
  alto: [REST, arm('alto', 'alto')],
  pulgar_arriba: [REST, arm('pulgar', 'pulgar_arriba', { dir: -90 })],
  paz: [arm('paz', 'paz'), REST],
  contar: [arm('paz', 'indice_arriba', { cycle: ['indice_arriba', 'paz', 'dos_y_circulo', 'saludo', 'palma_abierta'] }), REST],
  manos_atras: [arm('atras', 'natural', { back: 1 }), arm('atras', 'natural', { back: 1 })]
};

/* ---------- faces: brow = [height, inner end (+ down), arch] ---------- */
const E = (o) => Object.assign({ bl: [0, 0, 0], br: null, open: 1, lid: 0, look: [0, 0], mouth: 'reposo' }, o);
const EXPR = {
  neutral: E({}),
  feliz: E({ bl: [-5, 0, 3], happy: 1, mouth: 'sonrisa_abierta' }),
  alegre: E({ bl: [-7, 0, 4], happy: 1, mouth: 'sonrisa_abierta', head: -4 }),
  entusiasmado: E({ bl: [-11, 0, 4], open: 1.25, mouth: 'sonrisa_abierta' }),
  tranquilo: E({ closed: 1, mouth: 'sonrisa' }),
  agradecido: E({ bl: [-4, -3, 2], happy: 1, mouth: 'sonrisa', head: 4 }),
  serio: E({ bl: [3, 5, 0], lid: .2 }),
  confiado: E({ bl: [2, 5, 0], br: [-6, 0, 3], lid: .25, mouth: 'ladeada' }),
  determinado: E({ bl: [4, 10, 0], mouth: 'E' }),
  enojado: E({ bl: [5, 13, 0], lid: .22, mouth: 'dientes' }),
  irritado: E({ bl: [6, 11, 0], lid: .35, mouth: 'dientes' }),
  molesto: E({ bl: [4, 9, 0], lid: .35, mouth: 'triste' }),
  frustrado: E({ bl: [5, 9, 0], closed: 1, mouth: 'dientes', head: 9, arms: 'rascarse_la_cabeza' }),
  triste: E({ bl: [0, -11, 0], lid: .35, look: [0, 3], mouth: 'triste', head: 5 }),
  llorando: E({ bl: [-2, -12, 0], closed: 1, mouth: 'abierta_triste', tear: 1 }),
  decepcionado: E({ bl: [3, -5, 0], lid: .4, look: [0, 3], mouth: 'triste' }),
  preocupado: E({ bl: [-2, -11, 0], look: [0, 2], mouth: 'triste', arms: 'mano_a_la_boca' }),
  dolorido: E({ bl: [6, 9, 0], closed: 1, mouth: 'dientes', sweat: 1 }),
  sorprendido: E({ bl: [-15, 0, 5], open: 1.35, mouth: 'O' }),
  asustado: E({ bl: [-11, -10, 2], open: 1.35, pupil: .6, mouth: 'abierta_triste', sweat: 1 }),
  temeroso: E({ bl: [-9, -12, 1], open: 1.2, pupil: .75, mouth: 'abierta_triste' }),
  inseguro: E({ bl: [-2, -8, 0], look: [-5, 2], mouth: 'ondulada' }),
  dudoso: E({ bl: [-7, 0, 4], br: [2, -3, 0], look: [4, 0], mouth: 'ondulada' }),
  confundido: E({ bl: [-11, 0, 4], br: [3, 5, 0], look: [5, -3], mouth: 'ladeada', head: -8 }),
  pensativo: E({ bl: [2, 6, 0], br: [-7, 0, 3], lid: .15, look: [6, -4], arms: 'mano_al_menton' }),
  pensativo_serio: E({ bl: [4, 8, 0], closed: 1, arms: 'mano_al_menton', head: 5 }),
  esceptico: E({ bl: [4, 5, 0], br: [-9, 0, 3], lid: .4, mouth: 'ladeada' }),
  sarcastico: E({ br: [-8, 0, 3], lid: .5, mouth: 'ladeada', head: -5 }),
  ironico: E({ bl: [-2, 0, 2], lid: .5, mouth: 'sonrisa', head: 4 }),
  cansado: E({ bl: [0, -4, 0], lid: .62, mouth: 'entreabierta', head: 6 }),
  aburrido: E({ lid: .6, look: [-5, 0], mouth: 'ladeada', head: 10 }),
  timido: E({ bl: [-2, -7, 0], look: [7, 2], blush: 1, mouth: 'pequena', head: 7 }),
  avergonzado: E({ bl: [0, -10, 0], closed: 1, blush: 1, mouth: 'ondulada', head: 9 }),
  guinando: E({ bl: [-4, 0, 3], wink: 1, mouth: 'sonrisa_abierta', head: -5 })
};

/* ---------- mouths ---------- */
const MOUTH_NAMES = ['reposo', 'A', 'E', 'I', 'O', 'U', 'M_B_P', 'F_V', 'L_T_D_N', 'R', 'S', 'K_G_J', 'CH_LL_Y', 'Ñ'];
function stroke(c, w, col) { c.lineWidth = w; c.strokeStyle = col || INK; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
function line(c, w, col, a) { c.beginPath(); c.moveTo(a[0], a[1]); if (a.length === 6) c.quadraticCurveTo(a[2], a[3], a[4], a[5]); else if (a.length === 8) c.bezierCurveTo(a[2], a[3], a[4], a[5], a[6], a[7]); else c.lineTo(a[2], a[3]); stroke(c, w, col); }
function cavity(c, w, t, b, o) {
  const path = () => { c.beginPath(); c.moveTo(-w, 0); c.bezierCurveTo(-w * .5, -t, w * .5, -t, w, 0); c.bezierCurveTo(w * .72, b * 1.3, -w * .72, b * 1.3, -w, 0); c.closePath(); };
  path(); c.fillStyle = INNER; c.fill(); c.save(); c.clip(); c.fillStyle = TEETH;
  const top = -t * .75, bot = b * .97;
  if (o.tongue) { c.fillStyle = TONGUE; c.beginPath(); c.ellipse(0, bot + 2, w * .6, b * .42, 0, 0, 7); c.fill(); }
  c.fillStyle = TEETH;
  if (o.teeth) c.fillRect(-w - 2, top - 14, 2 * w + 4, o.teeth + 14);
  if (o.low) c.fillRect(-w - 2, bot - o.low, 2 * w + 4, o.low + 14);
  if (o.tip) { c.beginPath(); c.ellipse(0, top + o.teeth + 4, w * .36, 7, 0, 0, 7); c.fillStyle = TONGUE; c.fill(); stroke(c, 2); }
  c.restore(); path(); stroke(c, 5);
}
function lipShadow(c, y) { line(c, 3, LIP, [-8, y, 0, y + 3, 8, y]); }
function drawMouth(c, name) {
  if (IMG.mouths[name.toLowerCase()]) { c.drawImage(IMG.mouths[name.toLowerCase()], -40, -28, 80, 56); return; }
  switch (name) {
    case 'sonrisa': line(c, 6, INK, [-27, -5, 0, 14, 27, -5]); lipShadow(c, 13); break;
    case 'triste': line(c, 6, INK, [-23, 6, 0, -10, 23, 6]); lipShadow(c, 9); break;
    case 'ladeada': line(c, 6, INK, [-24, 3, -6, 5, 12, 4, 28, -9]); lipShadow(c, 12); break;
    case 'pequena': line(c, 6, INK, [-10, 0, 0, 3, 10, 0]); lipShadow(c, 9); break;
    case 'ondulada': c.beginPath(); c.moveTo(-23, 2); c.quadraticCurveTo(-11, -7, 0, 1); c.quadraticCurveTo(11, 9, 23, -2); stroke(c, 5.5); break;
    case 'entreabierta': cavity(c, 18, 4, 11, {}); break;
    case 'sonrisa_abierta': c.translate(0, -6); cavity(c, 31, 1, 29, { teeth: 10, tongue: 1 }); break;
    case 'M_B_P': line(c, 8, INK, [-23, 0, 0, -2, 23, 0]); line(c, 3, LIP, [-11, -9, 0, -12, 11, -9]); line(c, 3.5, LIP, [-13, 10, 0, 15, 13, 10]); break;
    case 'F_V': cavity(c, 25, 6, 10, { teeth: 14 }); line(c, 7, LIP, [-18, 8, 0, 3, 18, 8]); break;
    case 'A': c.translate(0, -7); cavity(c, 23, 11, 33, { teeth: 8, tongue: 1 }); break;
    case 'E': c.translate(0, -3); cavity(c, 29, 6, 21, { teeth: 9, tongue: 1, low: 4 }); break;
    case 'I': cavity(c, 31, 4, 13, { teeth: 8, low: 7 }); break;
    case 'O': c.beginPath(); c.ellipse(0, 4, 16, 19, 0, 0, 7); c.fillStyle = INNER; c.fill(); c.save(); c.clip(); c.beginPath(); c.ellipse(0, 23, 13, 9, 0, 0, 7); c.fillStyle = TONGUE; c.fill(); c.restore(); c.beginPath(); c.ellipse(0, 4, 16, 19, 0, 0, 7); stroke(c, 5.5); break;
    case 'U': c.beginPath(); c.ellipse(0, 2, 10, 11, 0, 0, 7); c.fillStyle = INNER; c.fill(); stroke(c, 7); c.beginPath(); c.ellipse(0, 2, 16, 17, 0, .3, 2.85); stroke(c, 3, LIP); break;
    case 'L_T_D_N': c.translate(0, -4); cavity(c, 25, 7, 23, { teeth: 7, tip: 1 }); break;
    case 'R': c.translate(0, -3); cavity(c, 21, 7, 19, { teeth: 6 }); line(c, 6, TONGUE, [-11, 11, 0, -3, 11, 9]); break;
    case 'S': cavity(c, 27, 5, 11, { teeth: 20 }); line(c, 2.5, INK, [-22, 3, 0, 5, 22, 3]); break;
    case 'K_G_J': c.translate(0, -3); cavity(c, 21, 8, 22, { teeth: 5 }); break;
    case 'CH_LL_Y': c.beginPath(); c.roundRect(-17, -11, 34, 27, 12); c.fillStyle = TEETH; c.fill(); stroke(c, 6); line(c, 4, INNER, [-12, 3, 12, 3]); c.beginPath(); c.ellipse(0, 3, 23, 19, 0, .5, 2.65); stroke(c, 3, LIP); break;
    case 'Ñ': c.translate(0, -3); cavity(c, 28, 5, 18, { teeth: 7, tongue: 1, tip: 1 }); break;
    case 'dientes': c.beginPath(); c.roundRect(-28, -9, 56, 21, 8); c.fillStyle = TEETH; c.fill(); stroke(c, 5); line(c, 2.5, INK, [-27, 2, 27, 2]); for (let x = -14; x <= 14; x += 14) line(c, 2, INK, [x, -8, x, 11]); break;
    case 'abierta_triste': c.beginPath(); c.moveTo(-23, 14); c.bezierCurveTo(-17, -15, 17, -15, 23, 14); c.quadraticCurveTo(0, 8, -23, 14); c.fillStyle = INNER; c.fill(); stroke(c, 5); break;
    default: line(c, 6, INK, [-26, -1, 0, 3, 26, -1]); lipShadow(c, 11);
  }
}

/* ---------- eyes and brows ---------- */
function drawEye(c, x, side, f) {
  const y = 142, winked = f.wink && side > 0;
  if (f.closed || f.happy || winked || f.open < .12) {
    const up = f.happy || winked;
    line(c, 6, INK, [x - 19, y + (up ? 4 : -1), x, y + (up ? -12 : 11), x + 19, y + (up ? 4 : -1)]); return;
  }
  const hi = 13 * f.open, lo = 9 * Math.min(1.15, f.open);
  const shape = () => { c.beginPath(); c.moveTo(x - 20, y + 2); c.bezierCurveTo(x - 11, y - hi * 1.25, x + 11, y - hi * 1.25, x + 20, y + 1); c.bezierCurveTo(x + 11, y + lo * 1.3, x - 11, y + lo * 1.3, x - 20, y + 2); c.closePath(); };
  shape(); c.fillStyle = '#f7efe4'; c.fill(); c.save(); c.clip();
  const ix = x + f.lx, iy = y + f.ly, r = 11 * (f.pupil || 1);
  c.fillStyle = '#3a1c0d'; c.beginPath(); c.arc(ix, iy, r, 0, 7); c.fill();
  c.fillStyle = '#0d0603'; c.beginPath(); c.arc(ix, iy, r * .62, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(ix - 3.5, iy - 4, 2.8, 0, 7); c.fill();
  const lidY = y - hi + f.lid * 21;
  if (f.lid > .02) { c.fillStyle = A.skin; c.fillRect(x - 26, y - 34, 52, lidY - (y - 34)); line(c, 5, INK, [x - 24, lidY + 1, x, lidY - 2, x + 24, lidY]); }
  c.restore();
  if (f.lid <= .02) { c.beginPath(); c.moveTo(x - 21, y + 2); c.bezierCurveTo(x - 11, y - hi * 1.25, x + 11, y - hi * 1.25, x + 21, y + 1); stroke(c, 6); }
  else line(c, 3, INK, [x - 20, y - hi * .55, x, y - hi - 3, x + 20, y - hi * .55]);
  line(c, 2.2, INK, [x - 15, y + lo * .72, x, y + lo * 1.12, x + 15, y + lo * .65]);
}
function drawBrow(c, side, b) {
  const inX = 208 + side * 15, outX = 208 + side * 59;
  const inY = 112 + b[0] + b[1], outY = 119 + b[0] - b[1] * .35, midX = 208 + side * 38, midY = 101 + b[0] - b[2] + b[1] * .2;
  c.beginPath(); c.moveTo(inX, inY - 6); c.quadraticCurveTo(midX, midY - 4, outX, outY);
  c.quadraticCurveTo(midX, midY + 8, inX, inY + 5); c.closePath(); c.fillStyle = '#180c06'; c.fill(); stroke(c, 3, '#180c06');
}
function drop(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r * 2); c.quadraticCurveTo(x + r * 1.4, y + r, x, y + r); c.quadraticCurveTo(x - r * 1.4, y + r, x, y - r * 2); c.fillStyle = '#9fd4e8'; c.fill(); stroke(c, 2.5, '#2b5a70'); }

/* ---------- state ---------- */
const BASE = () => ({ view: 'frente', pose: null, expr: 'neutral', arms: 'reposo', handL: 'auto', handR: 'auto', sh: 'normal', torso: 'recto', head: 'recta', legs: 'quieto', man: {} });
const S = Object.assign(BASE(), { shot: 'entero', bg: 'papel', auto: true, x: 0 });
const C = { kuL: 1, kfL: 1, kuR: 1, kfR: 1, aL: 99.7, bL: 98.6, aR: 80.3, bR: 81.4, shL: 0, shR: 0, lean: 0, sx: 1, sy: 1, hr: 0, hx: 0, hy: 0, bx: 0, by: 0,
  blh: 0, bli: 0, bla: 0, brh: 0, bri: 0, bra: 0, open: 1, lid: 0, lx: 0, ly: 0, liftL: 0, liftR: 0, s: .482, cx: 208, cy: 530 };
let now = 0, oneShot = null, legsAt = 0, speech = null, mouthNow = 'reposo', letterNow = '';
let blinkAt = 2.5, glance = [0, 0], glanceAt = 4, autoArm = null, autoAt = 0;

const HEADS = { recta: {}, ladear_izquierda: { hr: -10 }, ladear_derecha: { hr: 10 }, mirar_arriba: { hy: -9, ly: -6 }, mirar_abajo: { hy: 12, ly: 6 },
  mirar_izquierda: { hx: -9, lx: -7 }, mirar_derecha: { hx: 9, lx: 7 },
  asentir: { f: t => ({ hy: Math.max(0, Math.sin(t * 9)) * 17 }) }, negar: { f: t => ({ hx: Math.sin(t * 9) * 13, hr: Math.sin(t * 9) * 4, lx: -Math.sin(t * 9) * 4 }) },
  menear: { f: t => ({ hr: Math.sin(t * 5) * 11 }) } };
const SHOULDERS = { normal: {}, subir: { shL: -22, shR: -22, hy: 7 }, caidos: { shL: 13, shR: 13, hy: 8 }, subir_izquierdo: { shL: -24 }, subir_derecho: { shR: -24 },
  temblar: { f: t => ({ shL: Math.sin(t * 34) * 5 - 6, shR: Math.cos(t * 31) * 5 - 6, bx: Math.sin(t * 40) * 3 }) },
  alternar: { f: t => ({ shL: -Math.max(0, Math.sin(t * 6)) * 24, shR: -Math.max(0, -Math.sin(t * 6)) * 24 }) } };
const TORSOS = { recto: {}, inclinar_izquierda: { lean: -8 }, inclinar_derecha: { lean: 8 }, hacia_delante: { sy: .955, hy: 17, by: 6 }, hacia_atras: { sy: 1.025, hy: -8 },
  girar_a_la_izquierda: { sx: .9, hx: -13, lx: -5 }, girar_a_la_derecha: { sx: .9, hx: 13, lx: 5 }, balancear: { f: t => ({ lean: Math.sin(t * 2.6) * 7 }) },
  pecho_inflado: { sx: 1.07, sy: 1.015, hy: -4 } };
const LEGS = { quieto: 0, caminar_en_el_sitio: 1, correr_en_el_sitio: 1, agacharse: 1, pisotear: 1, paso_lateral: 1, bailar: 1,
  caminar_a_la_derecha: 1, caminar_a_la_izquierda: 1, correr_a_la_derecha: 1, correr_a_la_izquierda: 1 };
const ONESHOTS = { saltar: 1.1, sobresalto: .8, reverencia: 1.8, giro_completo: 1.5 };
const VIEWS = { frente: null, tres_cuartos_derecha: ['tres_cuartos', 1], perfil_derecha: ['perfil', 1], espalda: ['posterior', 1],
  perfil_izquierda: ['perfil', -1], tres_cuartos_izquierda: ['tres_cuartos', -1] };
const SHOTS = { entero: 1, medio: 1, primer_plano: 1 };
const BGS = { papel: '#f3e2c8', verde: '#00b140', blanco: '#ffffff', noche: '#2a1a30' };

/* joints that can be moved by hand: [min, max, start, label, tab] */
const MANUAL = {
  brazo_izq: [-10, 180, 10, 'Brazo izquierdo', 'm-arms'], codo_izq: [-150, 150, 0, 'Codo izquierdo', 'm-arms'],
  brazo_der: [-10, 180, 10, 'Brazo derecho', 'm-arms'], codo_der: [-150, 150, 0, 'Codo derecho', 'm-arms'],
  hombro_izq: [-15, 28, 0, 'Subir hombro izquierdo', 'm-arms'], hombro_der: [-15, 28, 0, 'Subir hombro derecho', 'm-arms'],
  torso: [-15, 15, 0, 'Inclinar el torso', 'm-body'], cabeza: [-22, 22, 0, 'Ladear la cabeza', 'm-body'],
  parpado: [0, 100, 100, 'Apertura de párpados', 'm-face'],
  pierna_izq: [-55, 55, 0, 'Cadera izquierda', 'm-legs'], rodilla_izq: [-120, 120, 0, 'Rodilla izquierda', 'm-legs'],
  pierna_der: [-55, 55, 0, 'Cadera derecha', 'm-legs'], rodilla_der: [-120, 120, 0, 'Rodilla derecha', 'm-legs']
};

/* ---------- commands ---------- */
let recording = false, recStart = 0;
function run(cmd, fromScript) {
  const m = cmd.trim().match(/^(\S+)\s*(.*)$/); if (!m) return false;
  const [, k, v] = m; let ok = true;
  const front = () => { S.view = 'frente'; S.pose = null; };
  const still = () => { if (/_a_la_/.test(S.legs)) { S.legs = 'quieto'; S.x = 0; } };
  if (k === 'expresion' && EXPR[v]) { still(); front(); const prev = EXPR[S.expr].arms; S.expr = v; if (EXPR[v].arms) S.arms = EXPR[v].arms; else if (prev && S.arms === prev) S.arms = 'reposo'; }
  else if (k === 'brazos' && ARMS[v]) { still(); front(); S.arms = v; S.handL = S.handR = 'auto'; for (const j of ['brazo_izq', 'brazo_der', 'codo_izq', 'codo_der']) delete S.man[j]; }
  else if (k === 'mover') { const [j, n] = v.split(/\s+/); if (MANUAL[j] && n !== undefined && isFinite(+n)) { still(); front(); S.man[j] = Math.max(MANUAL[j][0], Math.min(MANUAL[j][1], +n)); } else ok = false; }
  else if ((k === 'mano_izq' || k === 'mano_der') && (v === 'auto' || v === 'natural' || v === 'ninguna' || A.hands[v])) { still(); front(); S[k === 'mano_izq' ? 'handL' : 'handR'] = v; }
  else if (k === 'hombros' && SHOULDERS[v]) { still(); front(); S.sh = v; }
  else if (k === 'torso' && TORSOS[v]) { still(); front(); S.torso = v; }
  else if (k === 'cabeza' && HEADS[v]) { still(); front(); S.head = v; }
  else if (k === 'piernas' && v in LEGS) { if (/_a_la_/.test(v)) { S.view = 'frente'; S.pose = null; } else if (v !== 'quieto') front(); S.legs = v; S.x = 0; legsAt = now; }
  else if (k === 'accion' && ONESHOTS[v]) { still(); front(); oneShot = { name: v, at: now }; }
  else if (k === 'giro' && v in VIEWS) { still(); S.view = v; S.pose = null; }
  else if (k === 'pose' && IMG.poses[v]) { still(); S.pose = v; }
  else if (k === 'plano' && SHOTS[v]) S.shot = v;
  else if (k === 'fondo' && (BGS[v] || (v === 'imagen' && bgImage))) S.bg = v;
  else if (k === 'decir' && v) { front(); still(); say(v); }
  else if (k === 'reiniciar') { Object.assign(S, BASE(), { x: 0, shot: 'entero' }); speech = null; oneShot = null; stopAudio(); }
  else ok = false;
  // a button press that would happen out of frame widens the shot
  if (ok && !fromScript && (k === 'pose' || k === 'accion' || (k === 'piernas' && v !== 'quieto'))) S.shot = 'entero';
  if (ok && !fromScript && (k === 'brazos' || k === 'mano_izq' || k === 'mano_der') && S.shot === 'primer_plano') S.shot = 'medio';
  if (ok && recording && !fromScript) { const ta = $('#script'); ta.value = ta.value.replace(/\n*$/, '\n') + ((performance.now() - recStart) / 1000).toFixed(1) + '  ' + cmd + '\n'; }
  if (ok) mark();
  return ok;
}

/* ---------- speech: letters and sounds to mouths ---------- */
const VOW = { a: 'A', e: 'E', i: 'I', o: 'O', u: 'U' };
const DIGITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
function visemes(text) {
  const low = text.toLowerCase(), t = [...low].map(ch => ch === 'ñ' || ch === 'ü' ? ch : ch.normalize('NFD')[0]).join('');
  const out = []; let i = 0;
  const add = (m, d, len, extra) => out.push(Object.assign({ m, d, i, len: len || 1, t: low.substr(i, len || 1) }, extra));
  while (i < t.length) {
    const c = t[i], n = t[i + 1] || '', n2 = t[i + 2] || ''; let step = 1;
    if (VOW[c]) add(VOW[c], .12);
    else if (c === 'c' && n === 'h') { add('CH_LL_Y', .1, 2); step = 2; }
    else if (c === 'l' && n === 'l') { add('CH_LL_Y', .1, 2); step = 2; }
    else if (c === 'r' && n === 'r') { add('R', .13, 2); step = 2; }
    else if ((c === 'q' || c === 'g') && n === 'u' && (n2 === 'e' || n2 === 'i')) { add('K_G_J', .08, 2); step = 2; }
    else if (c === 'c') add(n === 'e' || n === 'i' ? 'S' : 'K_G_J', .08);
    else if ('gjkq'.includes(c)) add('K_G_J', .08);
    else if (c === 's' || c === 'z') add('S', .09);
    else if (c === 'x') { add('K_G_J', .06); add('S', .08); }
    else if (c === 'h') { /* silent */ }
    else if (c === 'y') add(VOW[n] ? 'CH_LL_Y' : 'I', .09);
    else if (c === 'ñ') add('Ñ', .1);
    else if ('bpmv'.includes(c)) add('M_B_P', .085);
    else if (c === 'f') add('F_V', .09);
    else if ('ltdn'.includes(c)) add('L_T_D_N', .075);
    else if (c === 'r') add('R', .07);
    else if (c === 'w' || c === 'ü') add('U', .09);
    else if (/\d/.test(c)) visemes(DIGITS[+c]).forEach(s => out.push(Object.assign(s, { i, len: 1, t: c })));
    else if (c === ' ' || c === '\n' || c === '-') add('reposo', .07, 1, { pause: 1 });
    else if (',;:'.includes(c)) add('reposo', .24, 1, { pause: 1 });
    else if ('.!?…'.includes(c)) add('reposo', .42, 1, { pause: 1, end: c });
    i += step;
  }
  return out;
}
let ac = null, acDest = null, audio = null, audioSrc = null;
function browserVoice(text, speed) {
  const u = new SpeechSynthesisUtterance(text), es = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang));
  u.lang = 'es-US'; const v = es.find(v => /CO|US|MX|419/i.test(v.lang)) || es[0]; if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = speed; const mine = speech;
  u.onstart = () => { if (speech === mine) mine.at = now; };
  u.onboundary = e => { if (speech !== mine) return; const s = mine.segs.find(s => s.i >= e.charIndex && !s.pause); if (s) mine.at = now - s.from; };
  speechSynthesis.speak(u);
}
function stopAudio() { if (window.speechSynthesis) speechSynthesis.cancel(); if (audioSrc) { try { audioSrc.stop(); } catch (e) {} audioSrc = null; } }
function say(text, useAudio) {
  stopAudio();
  const speed = +$('#speed').value, segs = visemes(text);
  let q = false, ex = false, total = 0;
  for (let k = segs.length - 1; k >= 0; k--) { const s = segs[k]; if (s.end) { q = s.end === '?'; ex = s.end === '!'; } s.q = q; s.ex = ex; }
  const au = audio && (useAudio || $('#useAudio').checked) ? audio : null;
  const voice = !au && $('#voice').checked && !!window.speechSynthesis;
  segs.forEach(s => { s.d *= (voice ? .8 : 1) / speed; });
  if (au) {
    const sum = segs.filter(s => !s.pause).reduce((a, s) => a + s.d, 0), k = sum ? au.voicedSec / sum : 1;
    segs.forEach(s => { s.d = s.pause ? 0 : s.d * k; });
    audioSrc = ac.createBufferSource(); audioSrc.buffer = au.buf; audioSrc.connect(ac.destination); audioSrc.connect(acDest); ac.resume(); audioSrc.start();
  }
  segs.forEach(s => { s.from = total; total += s.d; });
  speech = { text, segs, total, at: now, au };
  if (voice) browserVoice(text, speed);
  $('#karaoke').textContent = text;
}
function speechFrame() {
  if (!speech) { mouthNow = null; return null; }
  const el = now - speech.at; let seg = null, m = 'reposo';
  if (speech.au) {
    const au = speech.au; if (el > au.buf.duration) { speech = null; return null; }
    const k = Math.min(au.env.length - 1, Math.floor(el / .02));
    if (au.voiced[k]) {
      if (speech.segs.length) { const v = au.cum[k] * .02; seg = speech.segs.find(s => s.d > 0 && v < s.from + s.d) || null; if (seg) m = seg.m; }
      else { const l = au.env[k] / au.max; m = l < .25 ? 'E' : l < .5 ? 'O' : 'A'; }
    }
  } else {
    if (el > speech.total) { speech = null; autoArm = null; return null; }
    seg = speech.segs.find(s => el < s.from + s.d); if (seg) m = seg.m;
  }
  mouthNow = m; letterNow = seg ? seg.t : '';
  const k = $('#karaoke');
  if (seg && speech.segs.length) { const tx = speech.text; if (k.dataset.i !== String(seg.i)) { k.dataset.i = seg.i; k.textContent = ''; const b = document.createElement('mark'); b.textContent = tx.substr(seg.i, seg.len); k.append(tx.slice(0, seg.i), b, tx.slice(seg.i + seg.len)); } }
  return { m, seg };
}
async function loadAudio(file) {
  try {
    ac = ac || new AudioContext(); acDest = acDest || ac.createMediaStreamDestination();
    const buf = await ac.decodeAudioData(await file.arrayBuffer()), ch = buf.getChannelData(0), hop = Math.floor(buf.sampleRate * .02), env = [];
    for (let i = 0; i < ch.length; i += hop) { let s = 0, n = Math.min(hop, ch.length - i); for (let j = 0; j < n; j++) s += ch[i + j] * ch[i + j]; env.push(Math.sqrt(s / n)); }
    const max = env.reduce((a, b) => Math.max(a, b), 1e-6), voiced = env.map(v => v > max * .09), cum = []; let c = 0;
    voiced.forEach(v => { cum.push(c); if (v) c++; });
    audio = { buf, env, max, voiced, cum, voicedSec: c * .02 };
    $('#useAudio').checked = true; note('Audio cargado: ' + buf.duration.toFixed(1) + ' s');
  } catch (e) { note('No pude leer ese audio. Prueba con un MP3 o WAV.'); }
}

/* ---------- frame logic ---------- */
function targets() {
  const ex = EXPR[S.expr], t = { shL: 0, shR: 0, lean: 0, sx: 1, sy: 1, hr: ex.head || 0, hx: 0, hy: 0, bx: 0, by: 0, lx: ex.look[0], ly: ex.look[1], liftL: 0, liftR: 0, hop: 0 };
  const add = o => { if (!o) return; for (const k in o) { if (k === 'f') add(o.f(now)); else if (k === 'sx' || k === 'sy') t[k] *= o[k]; else t[k] += o[k]; } };
  add(HEADS[S.head]); add(SHOULDERS[S.sh]); add(TORSOS[S.torso]);
  add({ shL: -(S.man.hombro_izq || 0), shR: -(S.man.hombro_der || 0), lean: S.man.torso || 0, hr: S.man.cabeza || 0 });
  let armName = S.arms;
  const L = S.legs, u = now - legsAt;
  if (L === 'caminar_en_el_sitio') { const p = u * 7; t.liftL = Math.max(0, Math.sin(p)) * 45; t.liftR = Math.max(0, -Math.sin(p)) * 45; t.by += -Math.abs(Math.cos(p)) * 9 + 9; t.lean += Math.sin(p) * 1.6; }
  if (L === 'correr_en_el_sitio') { const p = u * 12; t.liftL = Math.max(0, Math.sin(p)) * 92; t.liftR = Math.max(0, -Math.sin(p)) * 92; t.by += -Math.abs(Math.sin(p)) * 28 + 14; t.sy *= .975; }
  if (L === 'agacharse') { t.by += 92; t.hy += 8; }
  if (L === 'pisotear') { const p = u * 11; t.liftR = Math.max(0, Math.sin(p)) * 70; t.by += Math.max(0, -Math.sin(p)) * 10; }
  if (L === 'paso_lateral') { const p = u * 3.2; t.bx += Math.sin(p) * 62; t.liftL = Math.max(0, Math.cos(p)) * 26; t.liftR = Math.max(0, -Math.cos(p)) * 26; t.by += 16; }
  if (L === 'bailar') { const p = u * 6.3; t.bx += Math.sin(p / 2) * 36; t.by += Math.abs(Math.sin(p)) * 30; t.lean += Math.sin(p / 2) * 6; t.hr += -Math.sin(p / 2) * 8; t.shL += Math.sin(p) * 10; t.shR -= Math.sin(p) * 10; if (armName === 'reposo') armName = 'explicar'; }
  if (oneShot) {
    const q = (now - oneShot.at) / ONESHOTS[oneShot.name];
    if (q >= 1) oneShot = null;
    else if (oneShot.name === 'saltar') { if (q < .24) t.by += Math.sin(q / .24 * 1.571) * 95; else if (q < .74) { const a = Math.sin((q - .24) / .5 * 3.1416); t.hop = -a * 190; t.liftL = t.liftR = a * 65; } else t.by += Math.sin((q - .74) / .26 * 3.1416) * 75; }
    else if (oneShot.name === 'sobresalto') { const a = Math.sin(q * 3.1416); t.hop = -a * 55; t.shL -= a * 28; t.shR -= a * 28; t.lean += Math.sin(q * 30) * 1.5; }
    else if (oneShot.name === 'reverencia') { const a = Math.sin(q * 3.1416); t.sy *= 1 - a * .13; t.hy += a * 56; t.by += a * 34; }
  }
  return { t, armName };
}
const ease = (k, target, rate) => { C[k] += (target - C[k]) * rate; };
const easeAng = (k, target, rate) => { C[k] += ((((target - C[k]) % 360) + 540) % 360 - 180) * rate; };

function step(dt) {
  const { t, armName } = targets(), ex = EXPR[S.expr], fast = 1 - Math.exp(-dt * 13), face = 1 - Math.exp(-dt * 22);
  const sp = speechFrame();
  if (sp && S.auto) {
    if (now > autoAt) { autoAt = now + .9 + Math.random() * .9; const pick = ['explicar', 'izq', 'der', null, 'pecho'][Math.floor(Math.random() * 5)]; autoArm = pick; }
    t.hy += Math.max(0, Math.sin(now * 7)) * 5; t.hr += Math.sin(now * 1.9) * 3;
  }
  let preset = ARMS[armName];
  if (sp && S.auto && armName === 'reposo' && autoArm) preset = autoArm === 'explicar' ? ARMS.explicar : autoArm === 'pecho' ? ARMS.mano_al_pecho : autoArm === 'izq' ? [ARMS.explicar[0], REST] : [REST, ARMS.explicar[1]];
  const running = S.legs === 'correr_en_el_sitio' && armName === 'reposo';
  if (running) preset = [arm('correr', 'puno_cerrado', { front: 1 }), arm('correr', 'puno_cerrado', { front: 1 })];
  C.preset = preset;
  preset.forEach((d, i) => {
    let [a, b, ku = 1, kf = 1] = POSE[d.p];
    const side = i ? 'der' : 'izq', ma = S.man['brazo_' + side], mb = S.man['codo_' + side], free = ma !== undefined || mb !== undefined;
    if (free) { const bend = mb !== undefined ? mb : b - a; if (ma !== undefined) a = 90 + ma; b = a + bend; ku = kf = 1; }
    ease(i ? 'kuR' : 'kuL', ku, fast); ease(i ? 'kfR' : 'kfL', kf, fast);
    if (d.osc && !free) { const [da, db] = d.osc(now); a += da; b += db; }
    if (S.legs === 'caminar_en_el_sitio' && d.p === 'reposo') { const w = Math.sin((now - legsAt) * 7) * (i ? -1 : 1); a += w * 7; b += w * 11; }
    if (running) { const w = Math.sin((now - legsAt) * 12) * (i ? -1 : 1); a += w * 8; b += w * 30; }
    if (i) { a = 180 - a; b = 180 - b; }
    easeAng(i ? 'aR' : 'aL', a, fast); easeAng(i ? 'bR' : 'bL', b, fast);
  });
  for (const k of ['shL', 'shR', 'lean', 'sx', 'hr', 'hx', 'hy', 'bx', 'by', 'liftL', 'liftR']) ease(k, t[k], fast);
  ease('sy', t.sy, fast); C.hop = t.hop;
  const bl = ex.bl, br = ex.br || ex.bl, raise = sp && sp.seg && (sp.seg.q || sp.seg.ex) ? -6 : 0;
  ease('blh', bl[0] + raise, face); ease('bli', bl[1], face); ease('bla', bl[2], face);
  ease('brh', br[0] + raise, face); ease('bri', br[1], face); ease('bra', br[2], face);
  ease('open', ex.open, face); ease('lid', ex.lid, face);
  if (now > glanceAt) { glanceAt = now + 2 + Math.random() * 3; glance = S.auto && S.expr === 'neutral' && Math.random() < .5 ? [(Math.random() - .5) * 11, (Math.random() - .5) * 4] : [0, 0]; }
  ease('lx', t.lx + glance[0], face); ease('ly', t.ly + glance[1], face);
  const cam = shotCam(); ease('s', cam.s, 1 - Math.exp(-dt * 6)); ease('cx', cam.cx, fast); ease('cy', cam.cy, 1 - Math.exp(-dt * 6));
  if (/_a_la_/.test(S.legs)) {
    const dir = S.legs.endsWith('derecha') ? 1 : -1, v = S.legs.startsWith('correr') ? 640 : 250, half = cv.width / 2 / C.s + 260;
    S.x += dir * v * dt; if (Math.abs(S.x) > half) S.x = -dir * half;
  }
  if (now > blinkAt + .2) blinkAt = now + 2.2 + Math.random() * 3;
}
function shotCam() {
  const W = cv.width, H = cv.height, tall = H > W;
  if (S.shot === 'medio') return { s: H * (tall ? .9 : 1.3) / 1164, cx: 208, cy: 370 };
  if (S.shot === 'primer_plano') return { s: H * (tall ? 1.6 : 2.7) / 1164, cx: 208, cy: 205 };
  return { s: tall ? H * .72 / 1164 : H * .76 / 1164, cx: 208, cy: 535 };
}

/* ---------- drawing ---------- */
function part(name) { const p = A.rig[name]; g.drawImage(IMG.rig[name], p.x, p.y, p.w, p.h); }
function around(px, py, qx, qy, d, fn) { g.save(); g.translate(px, py); g.rotate(rad(d)); g.translate(-qx, -qy); fn(); g.restore(); }
function ball(x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); stroke(g, 8); }
const AR = [{ S: [96, 338], E: [66, 490], W: [46, 620], n: 'izq' }, { S: [320, 338], E: [350, 490], W: [369, 620], n: 'der' }];
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), ang = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
function armGeo(i) {
  const d = AR[i], a = i ? C.aR : C.aL, b = i ? C.bR : C.bL, lift = i ? C.shR : C.shL, ku = i ? C.kuR : C.kuL, kf = i ? C.kfR : C.kfL;
  const s = [d.S[0], d.S[1] + lift], e = [s[0] + len(d.S, d.E) * ku * Math.cos(rad(a)), s[1] + len(d.S, d.E) * ku * Math.sin(rad(a))];
  const w = [e[0] + len(d.E, d.W) * kf * Math.cos(rad(b)), e[1] + len(d.E, d.W) * kf * Math.sin(rad(b))];
  let def = C.preset[i];
  if (S.man['brazo_' + d.n] !== undefined || S.man['codo_' + d.n] !== undefined)   // hand-moved arm: in front when the hand crosses the body
    def = Object.assign({}, def, { front: w[0] > 105 && w[0] < 311 && w[1] > 180 && w[1] < 640, back: 0, dir: undefined, cycle: undefined, hand: def.hand === 'ninguna' ? 'natural' : def.hand });
  return { d, s, e, w, a, b, ku, kf, da: a - ang(d.S, d.E), db: b - ang(d.E, d.W), def };
}
/* limbs: the original art while they are near rest, clean drawn shapes once they bend */
function capsule(a, b, ra, rb) {
  const th = Math.atan2(b[1] - a[1], b[0] - a[0]), d = len(a, b) || 1, off = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / d)));
  g.moveTo(a[0] + ra * Math.cos(th + off), a[1] + ra * Math.sin(th + off));
  g.arc(a[0], a[1], ra, th + off, th - off); g.arc(b[0], b[1], rb, th - off, th + off); g.closePath();
}
function tube(parts, fill) {
  for (const p of parts) { g.beginPath(); capsule(...p); stroke(g, 14); }
  for (const p of parts) { g.beginPath(); capsule(...p); g.fillStyle = fill; g.fill(); }
}
const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const turn = (x, to) => Math.abs(((x - to) % 360 + 540) % 360 - 180);
const bent = G => (G.def.front || turn(G.da, 0) > 14 || turn(G.db, 0) > 14 || Math.abs(G.ku - 1) > .05 || Math.abs(G.kf - 1) > .05)
  && !CUSTOM['brazo_' + G.d.n] && !CUSTOM['antebrazo_' + G.d.n];
function sleeve(G, front) {
  const s0 = G.s, s1 = along(G.s, G.e, .64), th = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]), nx = -Math.sin(th), ny = Math.cos(th);
  const at = (p, w) => [p[0] + nx * w, p[1] + ny * w];
  g.beginPath(); g.moveTo(...at(s0, 31)); g.lineTo(...at(s1, 35)); g.lineTo(...at(s1, -35)); g.lineTo(...at(s0, -31));
  if (!front) { g.arc(s0[0], s0[1], 31, th - Math.PI / 2, th + Math.PI / 2, true); g.closePath(); g.fillStyle = A.col.shirt; g.fill(); stroke(g, 8); }
  else {
    const q = along(s0, s1, .28);   // the torso already draws the shoulder, so start the sleeve lower
    g.beginPath(); g.moveTo(...at(q, 32)); g.lineTo(...at(s1, 35)); g.lineTo(...at(s1, -35)); g.lineTo(...at(q, -32)); g.closePath(); g.fillStyle = A.col.shirt; g.fill();
    g.beginPath(); g.moveTo(...at(q, 32)); g.lineTo(...at(s1, 35)); g.lineTo(...at(s1, -35)); g.lineTo(...at(q, -32)); stroke(g, 8);
  }
  const t0 = along(G.s, G.e, .52);
  g.beginPath(); g.moveTo(...at(t0, 34)); g.lineTo(...at(s1, 35)); g.lineTo(...at(s1, -35)); g.lineTo(...at(t0, -34)); g.closePath(); g.fillStyle = A.col.trim; g.fill(); stroke(g, 5);
}
function limb(G, front) { tube([[front ? along(G.s, G.e, .5) : G.s, G.e, 24, 23], [G.e, G.w, 23, 16]], A.col.arm); sleeve(G, front); }
function upperArt(G) {
  ball(G.s[0], G.s[1], 19, A.col.shirt); ball(G.e[0], G.e[1], 23, A.col.arm);
  around(G.s[0], G.s[1], G.d.S[0], G.d.S[1], G.da, () => part('brazo_' + G.d.n));
}
const foreArt = G => around(G.e[0], G.e[1], G.d.E[0], G.d.E[1], G.db, () => part('antebrazo_' + G.d.n));
function hand(G, i) {
  let h = i ? S.handR : S.handL;
  if (h === 'auto') { h = G.def.hand; if (G.def.cycle) h = G.def.cycle[Math.floor(now / .7) % G.def.cycle.length]; }
  if (h === 'ninguna') return;
  if (h === 'natural') { around(G.w[0], G.w[1], G.d.W[0], G.d.W[1], G.db, () => part('mano_' + G.d.n)); return; }
  const H = A.hands[h], to = G.def.dir === undefined ? G.b : (i ? 180 - G.def.dir : G.def.dir);
  g.save(); g.translate(G.w[0] - 9 * Math.cos(rad(G.b)), G.w[1] - 9 * Math.sin(rad(G.b)));
  g.rotate(rad(to - (i ? 180 - H.ang : H.ang))); g.scale(i ? -H.s : H.s, H.s); g.drawImage(IMG.hands[h], -H.ax, -H.ay, H.w, H.h); g.restore();
}
/* three layers: behind the whole body, behind the torso, over everything */
function armBack(G, i) { if (!G.def.back) return; if (bent(G)) { hand(G, i); limb(G, false); } else { upperArt(G); foreArt(G); hand(G, i); } }
function armUnder(G) { if (G.def.back || G.def.front) return; if (bent(G)) limb(G, false); else upperArt(G); }
function armOver(G, i) {
  if (G.def.back) return;
  if (G.def.front) { if (bent(G)) limb(G, true); else { upperArt(G); foreArt(G); } } else if (!bent(G)) foreArt(G);
  hand(G, i);
}
function legGeometry(i) {
  const n=i?'der':'izq',m=x=>i?415-x:x;
  const H=[m(158),620],K=[m(134),850],An=[m(111),1062];
  const h=[H[0]+C.bx,H[1]+C.by+C.hop],target=[An[0],An[1]-(i?C.liftR:C.liftL)+C.hop];
  if(S.legs==='paso_lateral')target[0]+=C.bx*.7;
  const l1=len(H,K),l2=len(K,An),manualHip=S.man['pierna_'+n],manualKnee=S.man['rodilla_'+n];
  let k,foot,t1,t2,bend,baseA,baseB;
  if(manualHip!==undefined||manualKnee!==undefined){
    baseA=Math.atan2(K[1]-h[1],K[0]-h[0]);baseB=Math.atan2(target[1]-K[1],target[0]-K[0]);
    const hipDelta=rad(manualHip||0),kneeDelta=rad(manualKnee||0);
    t1=baseA+hipDelta;t2=baseB+hipDelta+kneeDelta;
    k=[h[0]+l1*Math.cos(t1),h[1]+l1*Math.sin(t1)];
    foot=[k[0]+l2*Math.cos(t2),k[1]+l2*Math.sin(t2)];bend=Math.abs(t2-t1);
  }else{
    const D=Math.max(Math.abs(l1-l2)+1,Math.min(l1+l2-.01,len(h,target)));
    const base=Math.atan2(target[1]-h[1],target[0]-h[0]);
    bend=Math.acos(Math.max(-1,Math.min(1,(l1*l1+D*D-l2*l2)/(2*l1*D))));
    t1=base+(i?-1:1)*bend;k=[h[0]+l1*Math.cos(t1),h[1]+l1*Math.sin(t1)];
    foot=[h[0]+D*Math.cos(base),h[1]+D*Math.sin(base)];t2=Math.atan2(foot[1]-k[1],foot[0]-k[0]);
    baseA=Math.atan2(K[1]-h[1],K[0]-h[0]);baseB=Math.atan2(target[1]-K[1],target[0]-K[0]);
  }
  return {n,H,K,An,h,k,foot,t1,t2,bend,l1,l2,baseA,baseB};
}
function legGeo(i){return legGeometry(i);}
function leg(i) {
  const {n,H,K,An,h,k,foot,t1,t2,bend}=legGeometry(i);
  const shoeAt=()=>{g.save();g.translate(foot[0]-An[0],foot[1]-An[1]);part('zapato_'+n);g.restore();};
  if(bend>.13&&!CUSTOM['muslo_'+n]&&!CUSTOM['pierna_'+n]){
    tube([[h,k,50,45],[k,along(k,foot,.84),45,46]],A.col.pants);
    line(g,4,INK,[...along(k,foot,.7),...along(k,foot,.86)]);shoeAt();return;
  }
  around(h[0],h[1],H[0],H[1],deg(t1)-ang(H,K),()=>part('muslo_'+n));
  shoeAt();around(k[0],k[1],K[0],K[1],deg(t2)-ang(K,An),()=>part('pierna_'+n));
}
function face() {
  const ex = EXPR[S.expr];
  const blink = now > blinkAt && now < blinkAt + .16 ? Math.abs(now - blinkAt - .08) / .08 : 1;
  const f = { closed: ex.closed, happy: ex.happy, wink: ex.wink, pupil: ex.pupil, open: C.open * blink * ((S.man.parpado === undefined ? 100 : S.man.parpado) / 100), lid: C.lid, lx: C.lx, ly: C.ly };
  g.save(); g.translate(C.hx * .35, 0);
  if (ex.blush) { g.fillStyle = 'rgba(165,30,25,.34)'; for (const x of [163, 253]) { g.beginPath(); g.ellipse(x, 178, 20, 10, 0, 0, 7); g.fill(); for (let k = -9; k <= 9; k += 9) line(g, 2, 'rgba(120,20,20,.55)', [x + k + 3, 173, x + k - 3, 183]); } }
  drawEye(g, 172, -1, f); drawEye(g, 243, 1, f);
  drawBrow(g, -1, [C.blh, C.bli, C.bla]); drawBrow(g, 1, [C.brh, C.bri, C.bra]);
  g.save(); g.translate(208, 204); drawMouth(g, mouthNow || ex.mouth); g.restore();
  if (ex.tear) for (const x of [160, 255]) drop(g, x, 168 + (now * 60 + x) % 45, 6);
  if (ex.sweat) drop(g, 268, 100 + Math.sin(now * 3) * 4, 9);
  g.restore();
}
function rig() {
  const breath = 1 + Math.sin(now * 2) * .006, G = [armGeo(0), armGeo(1)];
  const upperBody = fn => { g.save(); g.translate(C.bx + 208, C.by + C.hop + 600); g.rotate(rad(C.lean)); g.scale(C.sx, C.sy * breath); g.translate(-208, -600); fn(); g.restore(); };
  upperBody(() => G.forEach(armBack));
  leg(0); leg(1);
  g.save(); g.translate(C.bx, C.by + C.hop); part('cadera'); g.restore();
  upperBody(() => {
    G.forEach(armUnder);
    part('torso');
    g.save(); g.translate(208 + C.hx, 255 + C.hy); g.rotate(rad(C.hr)); g.translate(-208, -255); part('cabeza'); face(); g.restore();
    G.forEach(armOver);
  });
}
function still(img, w, h, flip, bob) { g.save(); g.translate(208, 1158 + bob); g.scale(flip, 1); g.drawImage(img, -w / 2, -h, w, h); g.restore(); }
function background(W, H, s, cy) {
  const ground = H / 2 + (1150 - cy) * s;
  if (S.bg === 'imagen' && bgImage) { const k = Math.max(W / bgImage.width, H / bgImage.height); g.drawImage(bgImage, (W - bgImage.width * k) / 2, (H - bgImage.height * k) / 2, bgImage.width * k, bgImage.height * k); return; }
  g.fillStyle = BGS[S.bg]; g.fillRect(0, 0, W, H);
  if (S.bg !== 'papel' && S.bg !== 'noche') return;
  g.fillStyle = S.bg === 'papel' ? '#e6cba6' : '#1b1022'; g.fillRect(0, ground, W, Math.max(0, H - ground));
  g.strokeStyle = S.bg === 'papel' ? 'rgba(140,55,25,.55)' : 'rgba(230,150,90,.45)'; g.lineWidth = 3;
  for (let x = 14; x < W; x += 44) { g.beginPath(); g.moveTo(x, 38); g.lineTo(x, 14); g.lineTo(x + 28, 14); g.lineTo(x + 28, 31); g.lineTo(x + 11, 31); g.lineTo(x + 11, 23); g.lineTo(x + 19, 23); g.stroke(); }
}
function draw() {
  const W = cv.width, H = cv.height;
  g.setTransform(1, 0, 0, 1, 0, 0); background(W, H, C.s, C.cy);
  window.__sceneAssets?.drawBackground?.(g, W, H);
  g.translate(W / 2, H / 2); g.scale(C.s, C.s); g.translate(-C.cx, -C.cy);
  g.translate(S.x, 0);
  const moving = /_a_la_/.test(S.legs),characterVisible=window.__sceneAssets?.characterVisible?.() !== false;
  if (characterVisible && S.bg !== 'verde') { g.fillStyle = 'rgba(60,25,10,.2)'; g.beginPath(); g.ellipse(208 + (S.view === 'frente' && !S.pose ? C.bx : 0), 1155, 185 * (1 + (C.hop || 0) / 700), 17, 0, 0, 7); g.fill(); }
  let view = VIEWS[S.view], pose = S.pose, flip = 1, bob = 0;
  if (moving) {
    const run = S.legs.startsWith('correr'); flip = S.legs.endsWith('derecha') ? 1 : -1;
    const cyc = run ? ['correr_1', 'correr_2', 'correr_3', 'caminar'] : ['caminar', null];
    pose = cyc[Math.floor((now - legsAt) * (run ? 9 : 4)) % cyc.length]; view = pose ? null : ['perfil', flip];
    bob = -Math.abs(Math.sin((now - legsAt) * (run ? 14 : 8))) * (run ? 30 : 12);
  }
  if (oneShot && oneShot.name === 'giro_completo') { const seq = Object.keys(VIEWS); view = VIEWS[seq[Math.floor((now - oneShot.at) / ONESHOTS.giro_completo * 6) % 6]]; pose = null; }
  if (characterVisible) {
    if (pose) { const p = A.poses[pose]; still(IMG.poses[pose], p.w * 2.04, p.h * 2.04, flip, bob + Math.sin(now * 2) * 3); }
    else if (view) { const v = A.views[view[0]]; still(IMG.views[view[0]], v.w, v.h, view[1], bob + Math.sin(now * 2) * 3); }
    else rig();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  window.__sceneAssets?.drawForeground?.(g, W, H);
}
let last = performance.now();
function frame(t) { const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; now += dt; playScript(); step(dt); draw(); hud(); requestAnimationFrame(frame); }
function hud() { const t = mouthNow ? `${letterNow.trim() ? 'Letra «' + letterNow + '» → ' : ''}boca ${nice(mouthNow)}` : `${nice(S.expr)} · ${nice(S.pose || (S.view === 'frente' ? S.arms : S.view))}`; if ($('#hud').textContent !== t) $('#hud').textContent = t; }

/* ---------- script ---------- */
let script = null;
function startScript() {
  const lines = $('#script').value.split('\n').map(l => l.match(/^\s*(\d+(?:[.,]\d+)?)\s+(.+)$/)).filter(Boolean).map(m => ({ t: parseFloat(m[1].replace(',', '.')), cmd: m[2].trim() })).sort((a, b) => a.t - b.t);
  if (!lines.length) { note('El guion está vacío. Cada línea lleva: segundo y acción.'); return false; }
  run('reiniciar', true); S.shot = 'entero'; script = { lines, at: now, k: 0 }; return true;
}
function playScript() {
  if (!script) return;
  const el = now - script.at;
  while (script.k < script.lines.length && script.lines[script.k].t <= el) { const c = script.lines[script.k++].cmd; if (!run(c, true)) note('No reconozco esta acción: ' + c); }
  if (script.k >= script.lines.length && !speech && !oneShot && el > script.lines[script.lines.length - 1].t + 1.5) { script = null; $('#play').textContent = '▶ Reproducir guion'; if (recorder && recorder.auto) stopRec(); }
}

/* ---------- video and picture ---------- */
let recorder = null, clip = null;
function note(t) { $('#note').textContent = t; }
function startRec(auto) {
  if (!cv.captureStream || !window.MediaRecorder) { note('Este navegador no puede grabar video. Ábrelo en Chrome, Edge o Safari actualizado.'); return false; }
  const stream = cv.captureStream(30); if (acDest && audio) stream.addTrack(acDest.stream.getAudioTracks()[0].clone());
  const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  const chunks = [], r = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 6e6 } : {});
  r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  r.onstop = () => {
    const mime = r.mimeType || type || 'video/webm'; clip = { blob: new Blob(chunks, { type: mime }), ext: mime.includes('mp4') ? 'mp4' : 'webm' };
    const v = $('#preview'); if (v.src) URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(clip.blob); $('#result').hidden = false; note('Video listo. Míralo abajo y guárdalo.');
  };
  r.auto = auto; r.start(200); recorder = r; recording = !auto; recStart = performance.now();
  $('#rec').textContent = '■ Parar grabación'; $('#rec').classList.add('on'); note(auto ? 'Grabando el guion…' : 'Grabando. Cada botón que toques queda en el video y en el guion.');
  return true;
}
function stopRec() { if (!recorder) return; recorder.stop(); recorder = null; recording = false; $('#rec').textContent = '● Grabar en vivo'; $('#rec').classList.remove('on'); }
async function saveFile(name, blob) {
  if (window.claude) {
    const dl = await window.claude.use('downloads');
    if (!dl) { note('Desde esta vista no se puede descargar. Abre la página en el navegador con tu cuenta.'); return; }
    try { await dl.save({ filename: name, data: blob }); note('Guardado: ' + name); } catch (e) { note(e.code === 'declined' ? 'Descarga cancelada.' : 'No se pudo guardar (' + e.code + ').'); }
  } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
}

/* ---------- own pieces ---------- */
async function useFile(name, blob) {
  const base = name.split('/').pop().replace(/\.(png|webp|jpe?g)$/i, '').toLowerCase();
  const url = URL.createObjectURL(blob);
  try {
    if (window.crypto && crypto.subtle) {
      const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-1', await blob.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('');
      if (A.orig.includes(hex)) { URL.revokeObjectURL(url); return 'same'; }
    }
    const set = async (obj, key) => { CUSTOM_FILES.set(base,{name,blob,type:blob.type||'application/octet-stream'}); CUSTOM_URLS.add(url); obj[key] = await load(url); return 1; };
    if (A.rig[base]) { await set(IMG.rig, base); CUSTOM[base] = true; return 1; }
    if (base.startsWith('mano_') && A.hands[base.slice(5)]) return await set(IMG.hands, base.slice(5));
    if (base.startsWith('boca_') && MOUTH_NAMES.some(m => m.toLowerCase() === base.slice(5))) { await set(IMG.mouths, base.slice(5)); return 1; }
    if (base.startsWith('vista_') && A.views[base.slice(6)]) return await set(IMG.views, base.slice(6));
    if (base === 'fondo') { bgImage = await load(url); S.bg = 'imagen'; CUSTOM_FILES.set(base,{name,blob,type:blob.type||'application/octet-stream'}); CUSTOM_URLS.add(url); return 1; }
    URL.revokeObjectURL(url); return 0;
  } catch (e) { URL.revokeObjectURL(url); return 0; }
}
function resetCustomFiles(){
  for(const key of Object.keys(CUSTOM))delete CUSTOM[key];
  for(const group of Object.keys(BASE_IMG))Object.assign(IMG[group],BASE_IMG[group]);
  CUSTOM_FILES.clear();for(const url of CUSTOM_URLS)URL.revokeObjectURL(url);CUSTOM_URLS.clear();bgImage=null;
}
async function ensureJSZip() {
  if (window.JSZip) return window.JSZip;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error('No se pudo cargar el lector ZIP.'));
    document.head.append(script);
  });
  if (!window.JSZip) throw new Error('La biblioteca ZIP no está disponible.');
  return window.JSZip;
}
async function useFiles(list,persist=true) {
  const targetScene=window.__sceneAssets?.activeSceneId?.();
  let n = 0, same = 0;
  const count = r => { if (r === 'same') same++; else n += r; };
  for (const f of list) {
    if (/\.zip$/i.test(f.name)) {
      let Zip;
      try { Zip = await ensureJSZip(); }
      catch (e) { note('No pude abrir el ZIP: ' + e.message + ' Puedes subir los PNG sueltos.'); continue; }
      const z = await Zip.loadAsync(f);
      for (const e of Object.values(z.files)) if (!e.dir && /\.(png|webp|jpe?g)$/i.test(e.name) && !e.name.includes('__MACOSX')) count(await useFile(e.name, await e.async('blob')));
    } else count(await useFile(f.name, f));
  }
  if(persist)await window.__sceneAssets?.saveCustomFiles?.([...CUSTOM_FILES.values()],targetScene);
  note(n ? n + ' piezas reemplazadas. guardadas en esta escena.' : same ? 'Esas piezas ya están cargadas. No necesitas subirlas.' : 'Ningún archivo tenía un nombre que reconozca, por ejemplo boca_A.png o torso.png.');
}

/* ---------- controls ---------- */
const GROUPS = [
  ['cara', 'g-expr', 'expresion', Object.keys(EXPR)],
  ['brazos', 'g-arms', 'brazos', Object.keys(ARMS)],
  ['manos', 'g-handL', 'mano_izq', ['auto', 'natural', 'ninguna'].concat(Object.keys(A.hands))],
  ['manos', 'g-handR', 'mano_der', ['auto', 'natural', 'ninguna'].concat(Object.keys(A.hands))],
  ['cuerpo', 'g-head', 'cabeza', Object.keys(HEADS)], ['cuerpo', 'g-sh', 'hombros', Object.keys(SHOULDERS)],
  ['cuerpo', 'g-torso', 'torso', Object.keys(TORSOS)], ['cuerpo', 'g-legs', 'piernas', Object.keys(LEGS)],
  ['cuerpo', 'g-one', 'accion', Object.keys(ONESHOTS)],
  ['giros', 'g-view', 'giro', Object.keys(VIEWS)], ['giros', 'g-pose', 'pose', Object.keys(A.poses)]
];
const LABEL = { senalar: 'señalar', senalarse: 'señalarse', puno: 'puño', menton: 'mentón', atras: 'atrás', guinando: 'guiñando', esceptico: 'escéptico', sarcastico: 'sarcástico', ironico: 'irónico', timido: 'tímido', pequena: 'pequeña' };
const label = v => nice(v).replace(/[a-z]+/g, w => LABEL[w] || w);
const STATEKEY = { expresion: 'expr', brazos: 'arms', mano_izq: 'handL', mano_der: 'handR', cabeza: 'head', hombros: 'sh', torso: 'torso', piernas: 'legs', giro: 'view', pose: 'pose', plano: 'shot', fondo: 'bg' };
function mark() { for (const j in MANUAL) { const el = $('#j-' + j); if (el && document.activeElement !== el) el.value = S.man[j] === undefined ? MANUAL[j][2] : S.man[j]; } document.querySelectorAll('button[data-cmd]').forEach(b => { const [k, v] = b.dataset.cmd.split(' '); if (STATEKEY[k]) b.setAttribute('aria-pressed', String(S[STATEKEY[k]] === v)); }); }
function button(text, cmd) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset.cmd = cmd; return b; }
const LETTERS = [['A', 'a', 'A'], ['B', 'ba', 'M_B_P'], ['C', 'ca, co, cu', 'K_G_J'], ['C', 'ce, ci', 'S'], ['CH', 'cha', 'CH_LL_Y'], ['D', 'da', 'L_T_D_N'], ['E', 'e', 'E'], ['F', 'fa', 'F_V'],
  ['G', 'ga, ge', 'K_G_J'], ['H', 'muda', 'reposo'], ['I', 'i', 'I'], ['J', 'ja', 'K_G_J'], ['K', 'ka', 'K_G_J'], ['L', 'la', 'L_T_D_N'], ['LL', 'lla', 'CH_LL_Y'], ['M', 'ma', 'M_B_P'], ['N', 'na', 'L_T_D_N'], ['Ñ', 'ña', 'Ñ'],
  ['O', 'o', 'O'], ['P', 'pa', 'M_B_P'], ['Q', 'que, qui', 'K_G_J'], ['R', 'ra', 'R'], ['RR', 'rra', 'R'], ['S', 'sa', 'S'], ['T', 'ta', 'L_T_D_N'], ['U', 'u', 'U'], ['V', 'va (suena como b)', 'M_B_P'], ['W', 'wa', 'U'],
  ['X', 'k + s', 'S'], ['Y', 'ya', 'CH_LL_Y'], ['Y', 'y (suena i)', 'I'], ['Z', 'za', 'S']];
function mouthCard(c2, name, w, h) { c2.fillStyle = A.skin; c2.fillRect(0, 0, w, h); c2.save(); c2.translate(w / 2, h / 2 - 3); c2.scale(w / 80, w / 80); drawMouth(c2, name); c2.restore(); }
function buildLetters() {
  const box = $('#letters'); box.textContent = '';
  LETTERS.forEach(([L, hint, m]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card';
    const c = document.createElement('canvas'); c.width = 120; c.height = 84; mouthCard(c.getContext('2d'), m, 120, 84);
    const s = document.createElement('strong'); s.textContent = L; const sm = document.createElement('small'); sm.textContent = hint;
    b.append(c, s, sm);
    b.onclick = () => { run('giro frente'); run('plano primer_plano'); speech = { text: L, au: null, at: now, total: .7, segs: [{ m, d: .7, from: 0, i: 0, len: L.length, t: L.toLowerCase() }] }; };
    box.append(b);
  });
}
function init() {
  GROUPS.forEach(([, id, k, list]) => { const box = $('#' + id); list.forEach(v => box.append(button(label(v), k + ' ' + v))); });
  [['g-shot', 'plano', Object.keys(SHOTS)], ['g-bg', 'fondo', Object.keys(BGS)]].forEach(([id, k, list]) => list.forEach(v => $('#' + id).append(button(label(v), k + ' ' + v))));
  document.body.addEventListener('click', e => { const b = e.target.closest('button[data-cmd]'); if (b) run(b.dataset.cmd); });
  const tabs = [...document.querySelectorAll('[role=tab]')];
  tabs.forEach(t => t.onclick = () => { tabs.forEach(x => x.setAttribute('aria-selected', String(x === t))); document.querySelectorAll('[role=tabpanel]').forEach(p => p.hidden = p.id !== 'p-' + t.dataset.tab); });
  $('#say').onclick = () => { const t = $('#text').value.trim(); if (t) run('decir ' + t.replace(/\n/g, ' ')); else if (audio) say('', true); else note('Escribe lo que va a decir.'); };
  $('#stop').onclick = () => { speech = null; mouthNow = null; script = null; stopAudio(); autoArm = null; $('#play').textContent = '▶ Reproducir guion'; };
  $('#audio').onchange = e => { if (e.target.files[0]) loadAudio(e.target.files[0]); };
  $('#auto').onchange = e => { S.auto = e.target.checked; };
  $('#reset').onclick = () => { $('#stop').onclick(); run('reiniciar'); };
  $('#play').onclick = () => { if (script) { $('#stop').onclick(); return; } if (startScript()) $('#play').textContent = '■ Detener guion'; };
  $('#rec').onclick = () => { if (recorder) stopRec(); else startRec(false); };
  $('#recScript').onclick = () => { if (recorder) return; if (startRec(true)) { if (startScript()) $('#play').textContent = '■ Detener guion'; else stopRec(); } };
  $('#clear').onclick = () => { $('#script').value = ''; };
  $('#save').onclick = () => { if (clip) saveFile('nada_personal.' + clip.ext, clip.blob); };
  $('#png').onclick = () => cv.toBlob(b => saveFile('nada_personal_cuadro.png', b), 'image/png');
  $('#format').onchange = e => { const [w, h] = e.target.value.split('x').map(Number); cv.width = w; cv.height = h; cv.classList.toggle('tall', h > w); const c = shotCam(); Object.assign(C, c); };
  $('#files').onchange = e => useFiles([...e.target.files]);
  for (const [j, [lo, hi, v, text, box]] of Object.entries(MANUAL)) {
    const l = document.createElement('label'), span = document.createElement('span'), r = document.createElement('input');
    l.className = 'joint'; span.textContent = text; r.type = 'range'; r.min = lo; r.max = hi; r.value = v; r.id = 'j-' + j;
    r.oninput = () => run('mover ' + j + ' ' + r.value, true); r.onchange = () => run('mover ' + j + ' ' + r.value);
    l.append(span, r); $('#' + box).append(l);
  }
  C.preset = ARMS.reposo;
  buildLetters(); mark();
}
(async () => {
  const jobs = [];
  for (const k of ['rig', 'views', 'hands', 'poses']) for (const n in A[k]) jobs.push(load(A[k][n].src).then(i => { IMG[k][n] = i; }));
  await Promise.all(jobs);
  for(const group of Object.keys(BASE_IMG))Object.assign(BASE_IMG[group],IMG[group]);
  init(); $('#loading').hidden = true; requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
  window.__anim = { run, S, C, say, visemes, mouthCard, armGeo, MOUTH_NAMES, LETTERS, EXPR, ARMS, HEADS, TORSOS, legGeo, useFiles, resetCustomFiles, customPartsCount: () => CUSTOM_FILES.size, audioDuration: () => audio?.buf?.duration || 0, loadAudio, clearAudio: () => { stopAudio(); audio = null; speech = null; $('#useAudio').checked = false; }, ready: true, setNow: v => { now = v; }, refresh: mark, redraw: draw };
})();
