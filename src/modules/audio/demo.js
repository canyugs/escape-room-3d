import { createAudio, SOUND_NAMES, LOOP_NAMES } from './index.js';
const audio = createAudio(), $ = id => document.getElementById(id);
const where = () => $('positional').checked ? [Number($('pan').value), 1.6, -1] : undefined;
$('muted').onchange = e => audio.setMuted(e.target.checked);
$('volume').oninput = e => audio.setVolume(e.target.value);
function button(parent, name, onclick) {
  const b = document.createElement('button');
  b.textContent = b.dataset.name = name;
  b.onclick = async () => { await audio.unlock(); onclick(b); };
  $(parent).append(b);
}
for (const name of SOUND_NAMES) button('one', name, () => audio.play(name, { position: where() }));
const running = new Map();
for (const name of LOOP_NAMES) button('loops', name, b => {
  if (running.has(name)) { running.get(name).stop(); running.delete(name); } else running.set(name, audio.loop(name, { position: where() }));
  b.setAttribute('aria-pressed', running.has(name));
});
