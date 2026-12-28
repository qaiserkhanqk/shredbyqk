// Articulated joint drawings beyond the knee (QK's laboratory brief §11, 18 Dec 2026; QK: "build ... joints other than
// the knee"): hip, ankle, shoulder, elbow, wrist, lower back and neck, each a side view moved by a slider. Educational
// only: drawn from the angle the person chooses, never from their camera, never a healing percentage or a finding.
//
// Ranges drawn: typical adult active range, American Academy of Orthopaedic Surgeons values as tabulated in Norkin CC,
// White DJ. Measurement of Joint Motion: A Guide to Goniometry, 5th ed. F.A. Davis, 2016 (appendix of normative values).
// People differ widely; these are the ends of the slider, not targets. Shoulder: the shoulder blade turns about 1°
// for every 2° at the ball and socket (scapulohumeral rhythm, Inman VT et al. J Bone Joint Surg 1944;26:1-30). Spine
// and neck: the movement is shared evenly across the drawn segments [J] (real sharing differs by level).
// Shapes are illustrative [J]. Colours: js/twin/tokens.js TISSUE. Physiotherapist review is still advised (asset registry).
import { TISSUE } from './tokens.js';
import { kneeSvg, KNEE_MAX, KNEE_LEGEND, KNEE_NOTE } from './knee.js';

const col = k => TISSUE[k].color;
const f = n => (+n).toFixed(1);
const rot = (a, [x, y]) => `rotate(${f(a)} ${x} ${y})`;
const NOTE = joint => `Educational drawing of a typical ${joint}, moved by the slider, not by your camera. It does not show your ${joint}, measure healing or replace your physio's assessment.`;

/** Each joint: words, range (min..max degrees, AAOS), where the slider starts, and draw(deg) → SVG body. */
export const JOINTS = Object.freeze({
  hip: { name: 'hip', title: 'How a hip moves', move: ['extension', 'flexion'], min: -30, max: 120, start: 30,
    legend: [['bone', 'Pelvis and thigh bone (femur)'], ['cartilage', 'Joint cartilage and labrum (rim of the socket)'], ['ligament', 'Joint capsule'], ['tendon', 'Hip flexor tendon (iliopsoas)']],
    draw: d => { const c = [150, 120];
      return `<path d="M60 40 Q120 10 190 40 L200 110 Q180 150 150 150 Q118 150 100 110 Z" fill="${col('bone')}"/>
      <path d="M124 120 A26 26 0 0 1 176 120" fill="none" stroke="${col('cartilage')}" stroke-width="5"/>
      <path d="M118 118 A32 32 0 0 1 182 118" fill="none" stroke="${col('ligament')}" stroke-width="2.5" opacity=".9"/>
      <g transform="${rot(-d, c)}"><circle cx="150" cy="120" r="22" fill="${col('bone')}"/><path d="M140 136 L134 280 L162 280 L168 136 Z" fill="${col('bone')}"/>
      <circle cx="138" cy="160" r="6" fill="${col('bone')}"/></g>
      <path d="M170 50 Q200 110 ${f(150 + 18 * Math.sin((-d + 200) * Math.PI / 180))} ${f(120 - 40 * Math.cos((d) * Math.PI / 180) + 36)}" fill="none" stroke="${col('tendon')}" stroke-width="4" stroke-linecap="round" opacity=".9"/>`; } },
  ankle: { name: 'ankle', title: 'How an ankle moves', move: ['toes up (dorsiflexion)', 'toes down (plantarflexion)'], min: -20, max: 50, start: 0,
    legend: [['bone', 'Shin bones (tibia, fibula), ankle bone (talus) and foot'], ['cartilage', 'Joint cartilage'], ['tendon', 'Achilles tendon'], ['ligament', 'Ankle ligaments']],
    draw: d => { const c = [150, 170];
      return `<path d="M134 10 L166 10 L170 150 Q150 160 130 150 Z" fill="${col('bone')}"/><path d="M124 30 L132 30 L134 160 L124 160 Z" fill="${col('bone')}" opacity=".85"/>
      <path d="M130 156 A22 22 0 0 0 170 156" fill="none" stroke="${col('cartilage')}" stroke-width="4"/>
      <g transform="${rot(d, c)}"><circle cx="150" cy="170" r="17" fill="${col('bone')}"/>
      <path d="M118 178 Q110 200 122 206 L250 214 Q262 210 256 198 L170 182 Z" fill="${col('bone')}"/>
      <line x1="132" y1="170" x2="146" y2="196" stroke="${col('ligament')}" stroke-width="3" stroke-linecap="round"/>
      <line x1="112" y1="196" x2="112" y2="196" stroke="none"/></g>
      <path d="M118 40 Q100 120 ${f(150 + 36 * Math.cos((180 + d) * Math.PI / 180 + 0.25))} ${f(170 + 36 * Math.sin((180 + d) * Math.PI / 180 + 0.25))}" fill="none" stroke="${col('tendon')}" stroke-width="5" stroke-linecap="round"/>`; } },
  shoulder: { name: 'shoulder', title: 'How a shoulder lifts', move: ['', 'raising the arm forward (flexion)'], min: 0, max: 180, start: 60,
    legend: [['bone', 'Shoulder blade (scapula), collarbone and upper arm bone (humerus)'], ['cartilage', 'Socket cartilage and labrum'], ['tendon', 'Rotator cuff tendon (supraspinatus)'], ['ligament', 'Joint capsule']],
    draw: d => { const scap = d / 3, gh = d - scap, c = [150, 110];
      return `<g transform="${rot(-scap, [150, 150])}"><path d="M110 60 L170 80 L160 200 L120 150 Z" fill="${col('bone')}" opacity=".9"/>
      <path d="M140 70 Q170 60 195 72" fill="none" stroke="${col('bone')}" stroke-width="10" stroke-linecap="round"/>
      <path d="M140 98 A16 16 0 0 1 140 122" fill="none" stroke="${col('cartilage')}" stroke-width="5"/>
      <g transform="${rot(-gh, c)}"><circle cx="150" cy="110" r="18" fill="${col('bone')}"/><path d="M140 120 L136 270 L160 270 L164 120 Z" fill="${col('bone')}"/>
      <path d="M150 92 Q165 80 172 70" fill="none" stroke="${col('tendon')}" stroke-width="4" stroke-linecap="round"/></g>
      <path d="M132 96 A24 24 0 0 0 132 126" fill="none" stroke="${col('ligament')}" stroke-width="2.5"/></g>`; } },
  elbow: { name: 'elbow', title: 'How an elbow bends', move: ['', 'bending (flexion)'], min: 0, max: 150, start: 45,
    legend: [['bone', 'Upper arm bone (humerus) and forearm bones (ulna, radius)'], ['cartilage', 'Joint cartilage'], ['tendon', 'Biceps tendon'], ['ligament', 'Collateral ligament']],
    draw: d => { const c = [150, 150], t = (-d) * Math.PI / 180, ins = [150 + 30 * Math.sin(-t) * 1, 150 + 30 * Math.cos(t)];
      return `<path d="M138 10 L162 10 L168 136 Q150 146 132 136 Z" fill="${col('bone')}"/>
      <circle cx="150" cy="150" r="16" fill="${col('bone')}"/><path d="M135 156 A16 16 0 0 0 165 156" fill="none" stroke="${col('cartilage')}" stroke-width="4"/>
      <g transform="${rot(-d, c)}"><path d="M136 162 L140 290 L158 290 L164 162 Q150 172 136 162 Z" fill="${col('bone')}"/><path d="M128 150 Q132 172 140 172" fill="${col('bone')}"/>
      <line x1="140" y1="150" x2="146" y2="176" stroke="${col('ligament')}" stroke-width="3"/></g>
      <path d="M166 30 Q186 100 ${f(ins[0] + 14)} ${f(ins[1])}" fill="none" stroke="${col('tendon')}" stroke-width="4.5" stroke-linecap="round"/>`; } },
  wrist: { name: 'wrist', title: 'How a wrist bends', move: ['bending back (extension)', 'bending forward (flexion)'], min: -70, max: 80, start: 0,
    legend: [['bone', 'Forearm bones, wrist bones (carpals) and hand'], ['cartilage', 'Joint cartilage and disc'], ['tendon', 'Wrist flexor tendons'], ['ligament', 'Wrist ligaments']],
    draw: d => { const c = [150, 140];
      return `<path d="M134 0 L166 0 L168 126 L132 126 Z" fill="${col('bone')}"/><path d="M132 128 L168 128" stroke="${col('cartilage')}" stroke-width="4"/>
      <g transform="${rot(-d, c)}"><path d="M134 134 Q150 128 166 134 L168 160 L132 160 Z" fill="${col('bone')}"/>
      <path d="M132 166 L136 250 L164 250 L170 166 Z" fill="${col('bone')}"/><line x1="136" y1="138" x2="136" y2="160" stroke="${col('ligament')}" stroke-width="3"/>
      <path d="M170 160 L172 240" stroke="${col('tendon')}" stroke-width="4" stroke-linecap="round"/></g>
      <path d="M170 20 L170 126" stroke="${col('tendon')}" stroke-width="4" stroke-linecap="round"/>`; } },
  back: { name: 'lower back', title: 'How the lower back bends', move: ['arching back (extension)', 'bending forward (flexion)'], min: -25, max: 80, start: 20,
    legend: [['bone', 'Vertebrae of the lower back and pelvis'], ['cartilage', 'Discs between the vertebrae'], ['ligament', 'Ligaments along the spine'], ['nerve', 'Spinal nerves leaving the spine']],
    draw: d => spine(d, 5, 36, 30, 'pelvis') },
  neck: { name: 'neck', title: 'How the neck bends', move: ['looking up (extension)', 'chin to chest (flexion)'], min: -45, max: 45, start: 0,
    legend: [['bone', 'Vertebrae of the neck and the skull base'], ['cartilage', 'Discs between the vertebrae'], ['ligament', 'Ligaments along the spine'], ['nerve', 'Spinal nerves leaving the spine']],
    draw: d => spine(d, 7, 26, 22, 'skull') },
});

/** Segments stacked upward from a fixed base; each takes an equal share of the movement [J]. Anterior is to the right. */
function spine(deg, n, h, w, end) {
  const share = deg / n; let x = 150, y = end === 'pelvis' ? 250 : 270, a = 0, out = '';
  if (end === 'pelvis') out += `<path d="M100 255 Q150 240 200 255 L190 300 L110 300 Z" fill="${col('bone')}"/>`;
  else out += `<rect x="120" y="272" width="60" height="22" rx="8" fill="${col('bone')}" opacity=".85"/>`;
  const step = (dx, dy) => [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)];
  for (let i = 0; i < n; i++) {
    a += share * Math.PI / 180;
    const disc = step(0, -5), body = step(0, -5 - h / 2);
    out += `<rect x="${f(disc[0] - w / 2)}" y="${f(disc[1] - 3)}" width="${w}" height="6" rx="3" fill="${col('cartilage')}" transform="rotate(${f(a * 180 / Math.PI)} ${f(disc[0])} ${f(disc[1])})"/>`;
    out += `<rect x="${f(body[0] - w / 2)}" y="${f(body[1] - h / 2 + 3)}" width="${w}" height="${h - 6}" rx="5" fill="${col('bone')}" transform="rotate(${f(a * 180 / Math.PI)} ${f(body[0])} ${f(body[1])})"/>`;
    const sp = step(-w / 2 - 12, -5 - h / 2), nv = step(-w / 2 - 2, -6);
    out += `<line x1="${f(body[0] - w / 2)}" y1="${f(body[1])}" x2="${f(sp[0])}" y2="${f(sp[1])}" stroke="${col('bone')}" stroke-width="8" stroke-linecap="round"/>`;
    out += `<circle cx="${f(nv[0])}" cy="${f(nv[1])}" r="2.5" fill="${col('nerve')}"/>`;
    [x, y] = step(0, -h - 5);
  }
  const lig = step(w / 2 + 2, 0);
  out += `<line x1="${f(150 + w / 2 + 2)}" y1="${end === 'pelvis' ? 250 : 270}" x2="${f(lig[0])}" y2="${f(lig[1])}" stroke="${col('ligament')}" stroke-width="2.5" opacity=".8"/>`;
  if (end === 'skull') { const top = step(0, -20); out += `<ellipse cx="${f(top[0] + 10)}" cy="${f(top[1] - 18)}" rx="56" ry="44" fill="${col('bone')}" opacity=".9" transform="rotate(${f(a * 180 / Math.PI)} ${f(top[0])} ${f(top[1])})"/>`; }
  return out;
}

/** Which drawing a rehab area gets. Thigh and shin problems show the nearer big joint [J]. */
export const AREA_JOINT = Object.freeze({ knee: 'knee', hip: 'hip', thigh: 'hip', shin: 'ankle', ankle: 'ankle', foot: 'ankle', shoulder: 'shoulder', elbow: 'elbow', wrist: 'wrist', hand: 'wrist', 'lower back': 'back', back: 'back', neck: 'neck' });
export const jointForArea = area => AREA_JOINT[String(area || '').trim().toLowerCase()] || null;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
/** Slider limits and starting angle for a joint id (knee included). */
export function jointRange(id) {
  if (id === 'knee') return { min: 0, max: KNEE_MAX, start: 30 };
  const j = JOINTS[id]; return j ? { min: j.min, max: j.max, start: j.start } : null;
}
/** Plain words for an angle: "45° bending (flexion)". */
export function angleWords(id, deg) {
  if (id === 'knee') return `${clamp(deg, 0, KNEE_MAX)}° bend`;
  const j = JOINTS[id], d = clamp(deg, j.min, j.max);
  if (d === 0) return 'Neutral (0°)';
  return `${Math.abs(d)}° ${d < 0 ? j.move[0] : j.move[1]}`;
}
/** The SVG for joint `id` at `deg` degrees (the knee uses js/twin/knee.js). */
export function jointSvg(id, deg, { side = '' } = {}) {
  if (id === 'knee') return kneeSvg(deg, { side });
  const j = JOINTS[id]; if (!j) return '';
  const d = clamp(deg, j.min, j.max), sideWord = side === 'L' ? 'Left ' : side === 'R' ? 'Right ' : '';
  const label = `${sideWord}${j.name}, side view, ${angleWords(id, d)}. Educational drawing, not your ${j.name}.`;
  return `<svg viewBox="0 0 300 300" role="img" aria-label="${label}" data-joint="${id}" data-angle="${d}" xmlns="http://www.w3.org/2000/svg"><title>${label}</title>${j.draw(d)}</svg>`;
}
export const jointLegend = id => id === 'knee' ? KNEE_LEGEND : (JOINTS[id]?.legend || []).map(([k, words]) => ({ color: TISSUE[k].color, words }));
export const jointNote = id => id === 'knee' ? KNEE_NOTE : NOTE(JOINTS[id]?.name || 'joint');
export const jointTitle = id => id === 'knee' ? 'How a knee bends' : JOINTS[id]?.title || '';
