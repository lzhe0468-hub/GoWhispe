import StatueWorker from './statue.worker.js?worker&inline';
import { statues } from './Sculpture.js';

// Statues from a worker. Where workers are not allowed they are cut on the page.
let worker;
const waiting = new Map();
export function carve(name, done) {
  const here = () => { for (const [n, f] of waiting) f(statues[n]()); waiting.clear(); };
  waiting.set(name, done);
  try {
    if (!worker) { worker = new StatueWorker(); worker.onmessage = ({ data }) => { waiting.get(data.name)?.(data.g); waiting.delete(data.name); }; worker.onerror = () => { worker = { postMessage() { throw 0; } }; here(); }; }
    worker.postMessage(name);
  } catch { here(); }
}
