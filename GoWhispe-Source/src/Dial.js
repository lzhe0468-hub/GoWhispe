// The colour dial of the garage: a wheel seen from the side. The tyre is the row of colours, the rim is the wheel that is
// fitted now, in its current colours, and the caliper sits behind the spokes. Turn it until a colour stands at the top.
const SVG = 'http://www.w3.org/2000/svg', IN = 128, OUT = 172, GAP = 1.1;
const point = (r, a) => { const t = (a-90)*Math.PI/180; return `${(r*Math.cos(t)).toFixed(2)} ${(r*Math.sin(t)).toFixed(2)}`; };
const arc = (r0, r1, a, b) => `M${point(r1, a)}A${r1} ${r1} 0 ${b-a > 180 ? 1 : 0} 1 ${point(r1, b)}L${point(r0, b)}A${r0} ${r0} 0 ${b-a > 180 ? 1 : 0} 0 ${point(r0, a)}Z`;

// pick(j) is called while turning, as soon as another colour reaches the top.
export function createDial(host, { pick, label }) {
  host.innerHTML = `<svg viewBox="-190 -196 380 386" role="slider" tabindex="0">
    <path class="mark" d="M0 -176L7 -190H-7Z"/>
    <g class="ring"></g><circle r="122" class="bed"/>
    <path class="caliper" d="${arc(62, 92, 236, 304)}"/>
    <g class="rim"></g></svg>`;
  const svg = host.firstChild, ring = svg.querySelector('.ring'), rim = svg.querySelector('.rim');
  let slots = [], at = 0, turn = 0, spin = 0, drag = null, roll = 0;
  const step = () => 360/slots.length;
  function show() {
    svg.style.setProperty('--turn', turn+'deg');
    [...ring.children].forEach((g, i) => g.classList.toggle('on', slots[i].id === slots[at].id));
    svg.setAttribute('aria-valuenow', at); svg.setAttribute('aria-valuetext', label(slots[at].id));
  }
  function go(i, quiet) {
    const n = slots.length, next = ((i%n)+n)%n;
    // The shorter way round.
    const target = -next*step(); turn = target+360*Math.round((turn-target)/360);
    const moved = next !== at; at = next; show();
    if (moved && !quiet) pick(slots[at].id);
  }
  const angle = e => { const b = svg.getBoundingClientRect(), k = b.width/380; return Math.atan2(e.clientY-b.top-196*k, e.clientX-b.left-190*k)*180/Math.PI; };
  svg.onpointerdown = e => { svg.setPointerCapture(e.pointerId); drag = { last: angle(e), sum: 0, from: e.target.closest('[data-slot-id]') }; };
  svg.onpointermove = e => {
    if (!drag) return;
    const a = angle(e), d = ((a-drag.last+540)%360)-180; drag.last = a; drag.sum += Math.abs(d);
    if (drag.sum < 4) return;
    svg.classList.add('turning'); turn += d;
    const near = ((Math.round(-turn/step())%slots.length)+slots.length)%slots.length;
    if (near !== at) { at = near; pick(slots[at].id); }
    show();
  };
  svg.onlostpointercapture = () => {
    if (!drag) return;
    svg.classList.remove('turning');
    go(drag.sum < 4 ? drag.from ? slots.findIndex(s => String(s.id) === drag.from.dataset.slotId) : at : at);
    drag = null;
  };
  svg.addEventListener('wheel', e => {
    e.preventDefault(); roll += e.deltaY;
    if (Math.abs(roll) >= 60) { go(at+Math.sign(roll)); roll = 0; }
  }, { passive: false });
  return {
    // The garage keeps every key from the game, so it hands the arrows over itself.
    key(e) {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (by && document.activeElement === svg) { e.preventDefault(); go(at+by); }
    },
    // list: [{id, tones: [face, accent, cover?]}]
    colours(list, id, name) {
      slots = list; at = Math.max(0, list.findIndex(s => s.id === id)); turn = -at*step();
      svg.setAttribute('aria-label', name); svg.setAttribute('aria-valuemin', 0); svg.setAttribute('aria-valuemax', list.length-1);
      const half = step()/2-GAP;
      ring.replaceChildren(...list.map(({ id: slot, tones: [face, accent, cover] }, i) => {
        const g = document.createElementNS(SVG, 'g'), a = i*step(); g.dataset.slotId = slot;
        g.style.setProperty('--out', `${(7*Math.sin(a*Math.PI/180)).toFixed(2)}px ${(-7*Math.cos(a*Math.PI/180)).toFixed(2)}px`);
        const title = document.createElementNS(SVG, 'title'); title.textContent = label(slot); g.append(title);
        for (const [r0, r1, fill] of [[IN, OUT, face], ...(cover ? [[IN+14, IN+26, cover]] : []), ...(accent ? [[IN, IN+(cover ? 14 : 11), accent]] : [])]) {
          const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', arc(r0, r1, a-half, a+half)); p.setAttribute('fill', fill); g.append(p);
        }
        return g;
      }));
      show();
    },
    // Redraw the rim. A new wheel rolls in.
    wheel(icon, tones, rolled) {
      rim.innerHTML = icon; const w = rim.firstChild;
      for (const [k, v] of Object.entries({ x: -118, y: -118, width: 236, height: 236 })) w.setAttribute(k, v);
      for (const [k, v] of Object.entries(tones)) svg.style.setProperty('--'+k, v);
      if (rolled) { spin += 120; svg.style.setProperty('--spin', spin+'deg'); }
    },
  };
}
