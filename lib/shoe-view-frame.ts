import frames from "./shoe-view-frames.json" with { type: "json" };

export function shoeFrameStyle(atlas: string, tile: number) {
  const [x, y, width, height] = (frames as Record<string, number[][]>)[atlas]?.[tile]
    ?? [tile % 2 / 2, Math.floor(tile / 2) / 2, .5, .5];
  const scale = .9 / Math.max(width, height);
  return {
    backgroundImage: `url(${atlas})`,
    backgroundSize: `${100 / width}% ${100 / height}%`,
    backgroundPosition: `${x / (1 - width) * 100}% ${y / (1 - height) * 100}%`,
    width: `${width * scale * 100}%`,
    height: `${height * scale * 100}%`,
    aspectRatio: `${width} / ${height}`,
  };
}
