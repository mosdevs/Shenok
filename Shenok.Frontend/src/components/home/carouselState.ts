export function carouselOffset(index: number, count: number, width: number): number {
  return Math.max(0, count - 1 - index) * width;
}
export function carouselIndex(offset: number, count: number, width: number): number {
  if (count < 1 || width <= 0) return 0;
  return Math.max(0, Math.min(count - 1, count - 1 - Math.round(offset / width)));
}
