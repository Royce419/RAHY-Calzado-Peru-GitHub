import entries from "./generated-shoe-views.json";

type ShoeViews = { atlas: string; principal: string };
const views: Record<string, ShoeViews> = entries;

/** Resolve an exact model/color image; never reuse hidden views across colors. */
export function generatedShoeViews(source: string): ShoeViews | undefined {
  const path = source.split("?")[0];
  return views[path] ?? Object.values(views).find(item => item.principal.split("?")[0] === path);
}
