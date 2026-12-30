export function observeIntersection(element: Element, onIntersect: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) onIntersect();
  });
  observer.observe(element);
  return () => observer.disconnect();
}
