import { Extras } from "./Extras";
import { RoundViews } from "./Round";
import { renderToStaticMarkup } from "react-dom/server";
import { palette } from "./elements";
import { Lobby, Solo } from "./Lobby";
export const tokens = Object.entries(palette)
  .map(([k, v]) => "--" + k + ":" + v)
  .join(";");
export const screens = [
  ...Lobby,
  ...RoundViews.slice(0, -1),
  Solo,
  RoundViews.at(-1),
  Extras[1],
  Extras[2],
  Extras[0],
  Extras[3],
  Extras[4],
  Extras[6],
  Extras[5],
]
  .map(x => renderToStaticMarkup(x).replace(/<link[^>]*>/g, ""))
  .join("");
