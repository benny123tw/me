export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`#${id} is missing`);
  return node as T;
}

export function restartAnimation(node: HTMLElement, className: string) {
  node.classList.remove(className);
  // Flush layout so the browser sees the class removal before restarting the animation.
  node.getBoundingClientRect();
  node.classList.add(className);
}
