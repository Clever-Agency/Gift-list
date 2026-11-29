// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { BottomSheet } from "./bottom-sheet";
import { Dialog } from "./dialog";
import { ringInset } from "./ring-inset";
import { TextField } from "./text-field";
import { createMount, settle } from "./test-utils";

const mounted = createMount();

function noop() {}

/**
 * The nearest ancestor that clips its content, the way the browser reports it:
 * the first one whose `overflow` is not `visible`. happy-dom leaves the shorthand
 * empty and fills the axes, hence the three properties. The walk stops at
 * `<body>`: the page itself always hides its overflow, and that is not a layer.
 */
function clippingAncestor(field: Element): HTMLElement | null {
  let node = field.parentElement;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    const clips = [style.overflow, style.overflowX, style.overflowY].some(function isClipping(value) {
      return value !== "" && value !== "visible";
    });
    if (clips) return node;
    node = node.parentElement;
  }
  return null;
}

/** The smallest of the four paddings in px; an unset side counts as 0. */
function smallestPadding(node: HTMLElement): number {
  const style = getComputedStyle(node);
  return Math.min(
    ...[style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(
      function toPixels(value) {
        return Number.parseFloat(value) || 0;
      },
    ),
  );
}

/**
 * D-84 / `docs/ui-rules.md` §1: the focus ring is drawn 2 px wide at a 2 px
 * offset, so it reaches 4 px outside the field. Every layer that clips
 * (`overflow: hidden/auto`) keeps that inset around the field, otherwise the
 * first and the last field of a scrolling window lose the outer half of the ring.
 * happy-dom has no layout, so the test reads the CSS the components generated.
 */
describe("Кольцо фокуса в окнах", () => {
  it("окно-детали: прокрутка не обрезает кольцо поля", async () => {
    const { render } = mounted();
    await render(
      <Dialog open layout="detail" title="Плед из шерсти" onClose={noop} testID="detail">
        <TextField label="Название" value="" onChangeText={noop} />
      </Dialog>,
    );
    await settle();

    const field = document.querySelector("input") as HTMLElement;
    expect(field).not.toBeNull();
    const clipper = clippingAncestor(field);
    expect(clipper).not.toBeNull();
    expect(smallestPadding(clipper as HTMLElement)).toBeGreaterThanOrEqual(ringInset);
  });

  it("окно-детали: поле в самом низу прокрутки тоже с отступом", async () => {
    const { render } = mounted();
    await render(
      <Dialog open layout="detail" title="Настройки" onClose={noop} testID="detail">
        <TextField label="Ссылка" value="" onChangeText={noop} />
      </Dialog>,
    );
    await settle();

    // The inset belongs to the one scroll area of the layer, so the last field
    // and the first field of the body share it (no per-screen padding).
    const scroll = document.querySelector("[data-testid='detail-scroll']") as HTMLElement;
    const field = document.querySelector("input") as HTMLElement;
    expect(clippingAncestor(field)).toBe(scroll);
    expect(smallestPadding(scroll)).toBeGreaterThanOrEqual(ringInset);
  });

  it("шторка: поле не попадает в обрезающий контейнер без отступа", async () => {
    const { render } = mounted();
    await render(
      <BottomSheet open title="Дата брони" onClose={noop} testID="sheet">
        <TextField label="Дата" value="" onChangeText={noop} />
      </BottomSheet>,
    );
    await settle(300);

    const field = document.querySelector("input") as HTMLElement;
    expect(field).not.toBeNull();
    const clipper = clippingAncestor(field);
    // The sheet body paints no clipping box; should one appear later, it must
    // keep the same inset.
    if (clipper) expect(smallestPadding(clipper)).toBeGreaterThanOrEqual(ringInset);
  });
});
