import { CanvasTexture, SRGBColorSpace } from "three";
import { bakePlanetCanvas } from "./planet-canvas";

export function planetTexture(body: number, size: number, aniso: number) {
  const canvas = bakePlanetCanvas(body, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = aniso;
  return texture;
}
