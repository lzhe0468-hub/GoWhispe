// Draws the paint of T away from the page, so that choosing one never stops the game.
import { drawPaint } from './CocoonArt.js';
onmessage = ({ data: { name, ticket } }) => {
  const [paint, finish] = drawPaint(name, (w, h) => new OffscreenCanvas(w, h)).map(c => c.transferToImageBitmap());
  postMessage({ ticket, paint, finish }, [paint, finish]);
};
