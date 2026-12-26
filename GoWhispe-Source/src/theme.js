// One palette per circuit. The home page track and the race HUD read the same two colours.
export const themes = {
  coaster: { main: '#19e5ff', second: '#ffb43c' },   // desk at night: cyan and amber
  apex_gp: { main: '#9ad2f2', second: '#e2b65c' },   // snow peaks: moonlit ice and gilt
  suzuka_gp: { main: '#ff3fa4', second: '#2ff3ff' }, // rainy Tokyo: neon pink and cyan
  winter: { main: '#ff6a4d', second: '#a9c8f0' },    // Harbin and Moscow under snow: star red and cold blue
  shadow: { main: '#f2c25a', second: '#35d3bd' },    // Gulf dusk: brass and tile turquoise
};
export function applyTheme(id) {
  const { main, second } = themes[id];
  const root = document.documentElement;
  root.dataset.track = id;
  root.style.setProperty('--hud', main);
  root.style.setProperty('--hud2', second);
}
export function mix(hex, t) { // from white to the colour
  const v = [1, 3, 5].map((i) => Math.round(255 + (parseInt(hex.slice(i, i + 2), 16) - 255) * t));
  return `rgb(${v})`;
}
export function alpha(hex, a) {
  return `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))},${a})`;
}
