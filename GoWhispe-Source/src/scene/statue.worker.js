// Cuts the statues of track 05 away from the page.
import { statues } from './Sculpture.js';
onmessage = ({ data: name }) => { const g = statues[name](); postMessage({ name, g }, [g.position.buffer, g.normal.buffer, ...(g.index ? [g.index.buffer] : [])]); };
