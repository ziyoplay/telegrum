/**
 * Measures `container` and returns a mutation that excludes its items outside the view from layout and paint, keeping
 * their size. That mutation returns another one that brings them back.
 */
export default function skipItemsOutOfView(container: HTMLElement, itemSelector: string) {
  const { top, bottom } = container.getBoundingClientRect();
  const skipped = Array.from(container.querySelectorAll<HTMLElement>(itemSelector), (item) => {
    const rect = item.getBoundingClientRect();
    return { item, height: rect.height, isInView: rect.bottom > top && rect.top < bottom };
  }).filter(({ isInView }) => !isInView);

  return () => {
    skipped.forEach(({ item, height }) => {
      item.style.height = `${height}px`;
      item.style.contentVisibility = 'hidden';
    });

    return () => {
      skipped.forEach(({ item }) => {
        item.style.height = '';
        item.style.contentVisibility = '';
      });
    };
  };
}
