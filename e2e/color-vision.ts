// Color math for checks that ask whether two chart colours can be told apart by a reader with a
// colour vision deficiency.
//
// The deficiency is simulated with the matrices of Machado, Oliveira and Fernandes (2009), "A
// Physiologically-based Model for Simulation of Color Vision Deficiency", at severity 1.0
// (dichromacy: protanopia, deuteranopia and tritanopia), applied to linear sRGB and clipped to 0..1.
// The distance between the two simulated colours is the Euclidean distance in OKLab, times 100: under
// 5 two marks read as one colour, 10 reads as a different colour. Inputs are sRGB bytes [r, g, b] as
// a canvas gives them.

export type Rgb = number[];
export type Vision = "typical" | "protanopia" | "deuteranopia" | "tritanopia";

/** Every vision a palette check runs under. */
export const VISIONS: Vision[] = ["typical", "protanopia", "deuteranopia", "tritanopia"];

const MACHADO: Record<Exclude<Vision, "typical">, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const toLinear = (byte: number) => {
  const v = byte / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** Linear sRGB channels of a colour, as a reader with the vision sees it. */
export function simulate(rgb: Rgb, vision: Vision): [number, number, number] {
  const lin = rgb.slice(0, 3).map(toLinear) as [number, number, number];
  if (vision === "typical") return lin;
  const m = MACHADO[vision];
  return m.map((row) => Math.min(1, Math.max(0, row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]))) as [number, number, number];
}

/** OKLab of linear sRGB channels. */
export function oklab([r, g, b]: [number, number, number]): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab distance times 100 between two colours as a reader with the vision sees them. */
export function distance(a: Rgb, b: Rgb, vision: Vision = "typical"): number {
  const [x, y] = [oklab(simulate(a, vision)), oklab(simulate(b, vision))];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100;
}
