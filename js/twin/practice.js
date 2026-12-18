// Six-cue attention practice (QK My Body kit, js/twin/practice.mjs, 18 Dec 2026), folded into Mind (the Brain
// screen) so the drill exists once. Accuracy practice only: phone and headphone delay is not a thinking score, and
// nothing here is a brain age, a diagnosis or a claim that practice changes how you think.
// Shred changes: .js; the card builds its own markup (mountPractice); cues are written in words as well as arrows so
// a screen reader says "Left" or "Right"; the round is never saved; Start is the only way in (no autoplay); the sound is
// one quiet 0.3 s tone (gain 0.045 [J]) and stops at once on Stop, on leaving the screen or when the app goes to the
// background; stereo is optional and the arrows are the default.
export function practice(root) {
  let sound, answer = null, total = 0, hits = 0, timeout, mode = 'visual';
  const el = id => root.querySelector('#twp-' + id); // prefixed: the card sits in the app's own document
  function status(text) { el('cue').textContent = text; }
  function reset() {
    clearTimeout(timeout); answer = null; total = hits = 0;
    if (sound) { sound.close().catch(() => {}); sound = null; }
    el('result').textContent = ''; el('go').disabled = false; el('stop').hidden = true;
    status('Ready for six cues');
  }
  function cue() {
    answer = Math.random() < 0.5 ? 'Left' : 'Right';
    if (mode === 'visual') status(answer === 'Left' ? '← Left' : 'Right →');
    else {
      status('Listen');
      const osc = sound.createOscillator(), gain = sound.createGain(), pan = sound.createStereoPanner(), t = sound.currentTime;
      pan.pan.value = answer === 'Left' ? -1 : 1;
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.045, t + 0.02); gain.gain.linearRampToValueAtTime(0, t + 0.32);
      osc.connect(gain).connect(pan).connect(sound.destination); osc.start(t); osc.stop(t + 0.33);
    }
  }
  el('mode').onchange = reset;
  el('stop').onclick = reset;
  el('go').onclick = async () => {
    reset(); mode = el('mode').value; el('go').disabled = true; el('stop').hidden = false;
    if (mode === 'audio') {
      try {
        const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext, a = sound = new Ctx();
        await a.resume();
        if (sound !== a) return;
        if (!a.createStereoPanner || a.state !== 'running') throw Error();
      } catch { reset(); status('Stereo sound is not available here. Choose arrows.'); return; }
    }
    cue();
  };
  for (const name of ['Left', 'Right']) el(name).onclick = () => {
    if (answer === null) return;
    const correct = answer === name;
    hits += Number(correct); total++; answer = null;
    el('result').textContent = hits + ' correct out of ' + total;
    status(correct ? 'Correct' : 'Not that one');
    if (total < 6) timeout = setTimeout(cue, 600);
    else { status('Round complete'); el('go').disabled = false; el('stop').hidden = true; if (sound) { sound.close().catch(() => {}); sound = null; } }
  };
  const pause = () => { if (document.hidden) reset(); };
  document.addEventListener('visibilitychange', pause);
  return () => { reset(); document.removeEventListener('visibilitychange', pause); };
}

/** The Mind card. Returns dispose. */
export function mountPractice(container) {
  if (!container || container.querySelector('[data-twin-practice]')) return () => {};
  const card = document.createElement('div');
  card.className = 'card stack'; card.dataset.twinPractice = '1';
  card.innerHTML = `<span class="eyebrow">Practice</span><h2 class="display h2" style="margin:0">Six-cue attention practice</h2>
  <p class="muted small" style="margin:0">Tap the side you see, or hear with stereo headphones at a comfortable volume. Six cues, then it stops. Nothing is saved, and it is practice, not a test.</p>
  <div class="btn-row"><select id="twp-mode" aria-label="Cue type" style="min-height:44px"><option value="visual">Arrows</option><option value="audio">Stereo sound</option></select><button type="button" class="ghost" id="twp-go">Start</button><button type="button" class="ghost" id="twp-stop" hidden>Stop</button></div>
  <b id="twp-cue" role="status" aria-live="polite">Ready for six cues</b>
  <div class="btn-row"><button type="button" class="ghost" id="twp-Left">← Left</button><button type="button" class="ghost" id="twp-Right">Right →</button></div><output id="twp-result" class="muted small"></output>`;
  container.append(card);
  const off = practice(card);
  return () => { off(); card.remove(); };
}
