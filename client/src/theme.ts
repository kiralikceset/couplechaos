/** Çilek ve Limon. CSS, canvas effects and native startup use these same values. */
export const palette = {
  strawberry: "#FF3D7F",
  berry: "#E0245E",
  ink: "#2A0E3D",
  lemon: "#FFE14D",
  blush: "#F4C0D1",
  powder: "#FFF0F5",
  success: "#1B7F4B",
  white: "#FFFFFF",
  board: "#0A0A0A",
  "google-blue": "#4285F4",
  "google-green": "#34A853",
  "google-yellow": "#FBBC05",
  "google-red": "#EA4335",
};

export function applyPalette(root: HTMLElement) {
  for (const [name, value] of Object.entries(palette)) {
    root.style.setProperty("--" + name, value);
  }
}

// Canvas strokes are sent to the other player as literal colours, never CSS names.
const blue = "#60A5FA", green = "#4ADE80", violet = "#8B5CF6", red = "#F87171";
export const pens = [palette.white, palette.strawberry, palette.lemon, green, blue, violet];
export const sharedPens = [palette.strawberry, blue, palette.white, palette.lemon, green, violet, red];
