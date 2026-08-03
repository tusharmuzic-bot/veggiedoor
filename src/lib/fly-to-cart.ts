// Small custom-event helper so any product-card / product-page "Add" button
// can trigger a fly-to-basket animation without prop drilling.
export type FlyToCartDetail = {
  from: { x: number; y: number; w: number; h: number };
  image: string;
};

export const FLY_EVENT = "veggiedoor:fly-to-cart";

export function flyToCart(el: HTMLElement | null, image: string) {
  if (typeof window === "undefined" || !el) return;
  const r = el.getBoundingClientRect();
  const detail: FlyToCartDetail = {
    from: { x: r.left, y: r.top, w: r.width, h: r.height },
    image,
  };
  window.dispatchEvent(new CustomEvent<FlyToCartDetail>(FLY_EVENT, { detail }));
}
