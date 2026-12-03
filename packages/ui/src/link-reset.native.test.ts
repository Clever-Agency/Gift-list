import { describe, expect, it } from "vitest";
import { linkReset as webReset } from "./link-reset";
import { linkReset as nativeReset } from "./link-reset.native";

/**
 * `docs/ui-rules.md` → Ссылки и кнопки, п. 25: a link-button must not look like a
 * browser link. The reset is a platform pair, because the two halves need different
 * values: `color: "inherit"` is a CSS value and must not reach React Native.
 */
describe("linkReset: сброс браузерной ссылки у кнопки", () => {
  it("web: подчёркивание и цвет :link/:visited/:active снимаются", () => {
    expect(webReset).toEqual({ textDecorationLine: "none", color: "inherit" });
  });

  it("phone: в стиль View ничего не добавляется — там нет подчёркивания и нет inherit", () => {
    expect(nativeReset).toEqual({});
  });
});
