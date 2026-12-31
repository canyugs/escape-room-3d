// Works out the sounds away from the page, so that the picture does not stop while a new one is made
import { renderSound } from './sounds.js';
import { renderLoop } from './loops.js';
onmessage = ({ data: [name, rate, seed, loop] }) => { const x = (loop ? renderLoop : renderSound)(name, rate, seed); postMessage(x, [x.buffer]); };
