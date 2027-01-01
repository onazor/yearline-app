// the package has no types of its own, so here are the parts that the story uses
declare module "gifenc" {
  type Palette = number[][];
  export function GIFEncoder(): { writeFrame(dots: Uint8Array, width: number, height: number, options: { palette: Palette; delay: number; transparent: boolean; transparentIndex: number; dispose: number; repeat: number }): void; finish(): void; bytes(): Uint8Array };
  export function quantize(data: Uint8ClampedArray, colors: number): Palette;
  export function applyPalette(data: Uint8ClampedArray, palette: Palette): Uint8Array;
}
