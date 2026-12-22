import { useLayoutEffect, useRef } from 'react';

const TIMING: KeyframeAnimationOptions = {
  duration: 400,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
};

interface ItemSnapshot {
  // The position is relative to the grid, so a page scroll does not change it.
  left: number;
  top: number;
  width: number;
  height: number;
  opacity: number;
}

function measure(item: Element, grid: DOMRect): ItemSnapshot {
  const { left, top, width, height } = item.getBoundingClientRect();
  return {
    left: left - grid.left,
    top: top - grid.top,
    width,
    height,
    opacity: Number(getComputedStyle(item).opacity),
  };
}

function getItems(grid: HTMLElement) {
  return Array.from(grid.children) as HTMLElement[];
}

function clearExitStyles(item: HTMLElement) {
  for (const property of ['display', 'position', 'left', 'top', 'width']) {
    item.style.removeProperty(property);
  }
}

/**
 * Animates the children of a grid when a filter changes.
 * The grid must keep all its items mounted, and set `hidden` on each item
 * that the filter removes.
 * Call `captureLayout` immediately before the filter state changes.
 */
export function useFilterAnimation<T extends HTMLElement>(filter: string) {
  const gridRef = useRef<T>(null);
  const previousRef = useRef<{
    height: number;
    items: Map<Element, ItemSnapshot>;
  } | null>(null);

  function captureLayout() {
    const grid = gridRef.current;
    if (!grid) {
      return;
    }

    const gridRect = grid.getBoundingClientRect();
    previousRef.current = {
      height: gridRect.height,
      // An item that still fades out has a size, so this includes it.
      // A quick second filter change then continues from the current position.
      items: new Map(
        getItems(grid)
          .filter((item) => item.getClientRects().length > 0)
          .map((item) => [item, measure(item, gridRect)]),
      ),
    };
  }

  useLayoutEffect(() => {
    const grid = gridRef.current;
    const previous = previousRef.current;
    previousRef.current = null;
    if (!grid || !previous) {
      return;
    }

    // Stop the earlier animations, so the measurements show the final layout.
    const items = getItems(grid);
    for (const element of [grid, ...items]) {
      element.getAnimations().forEach((animation) => animation.cancel());
    }
    items.forEach(clearExitStyles);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const gridRect = grid.getBoundingClientRect();
    const layout = items.map((item) => ({
      item,
      from: previous.items.get(item),
      to: item.hidden ? null : measure(item, gridRect),
    }));

    grid.animate(
      [{ height: `${previous.height}px` }, { height: `${gridRect.height}px` }],
      TIMING,
    );

    for (const { item, from, to } of layout) {
      if (from && to) {
        const x = from.left + from.width / 2 - (to.left + to.width / 2);
        const y = from.top + from.height / 2 - (to.top + to.height / 2);
        const scale = from.width / to.width;
        item.animate(
          [
            {
              transform: `translate(${x}px, ${y}px) scale(${scale})`,
              opacity: from.opacity,
            },
            { transform: 'none', opacity: 1 },
          ],
          TIMING,
        );
      } else if (to) {
        item.animate(
          [
            { transform: 'scale(0.6)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          TIMING,
        );
      } else if (from) {
        // Take the item out of the grid flow, so the other items can move
        // into its space while it fades out.
        item.style.display = 'block';
        item.style.position = 'absolute';
        item.style.left = `${from.left}px`;
        item.style.top = `${from.top}px`;
        item.style.width = `${from.width}px`;
        item.animate(
          [
            { transform: 'none', opacity: from.opacity },
            { transform: 'scale(0.6)', opacity: 0 },
          ],
          { ...TIMING, duration: 250, fill: 'forwards' },
        ).onfinish = (event) => {
          clearExitStyles(item);
          (event.target as Animation).cancel();
        };
      }
    }
  }, [filter]);

  return { gridRef, captureLayout };
}
