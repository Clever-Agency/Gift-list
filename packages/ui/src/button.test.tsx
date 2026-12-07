// @vitest-environment happy-dom
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Button } from "./button";
import { Star } from "./icons";
import { GiftListProvider } from "./provider";
import {
  allDeclarations,
  createMount,
  declarationsFor,
  errorMessages,
  nativeOnlyAttributes,
  stateValues,
  testConfig,
} from "./test-utils";

/** «Уменьшить движение»: a real `prefers-reduced-motion` is not evaluated by happy-dom. */
const media = vi.hoisted(() => ({ reduce: false }));
vi.mock("./use-reduce", () => ({ useReduceMotion: () => media.reduce }));

const mounted = createMount();

beforeEach(function resetMotion() {
  media.reduce = false;
});

/** The value `background-color` takes on `element` and the value it takes on hover. */
function background(element: Element): { base?: string; hover?: string } {
  return {
    base: declarationsFor(element, "background-color", false)[0]?.value,
    hover: declarationsFor(element, "background-color", true)[0]?.value,
  };
}

describe("Button", () => {
  it("на вебе это настоящий <button> с подписью как именем", async () => {
    const { container, render } = mounted();
    await render(<Button label="Сохранить" onPress={vi.fn()} />);

    const button = container.querySelector("button");
    expect(button).not.toBeNull();
    expect(button?.getAttribute("aria-label")).toBe("Сохранить");
    expect(button?.textContent).toBe("Сохранить");
    expect(button?.getAttribute("type")).toBe("button");
  });

  it("required: звёздочка справа от подписи, имя не меняется (D-84 п. 16)", async () => {
    const { container, render } = mounted();
    await render(<Button label="Дата брони" onPress={vi.fn()} required />);

    const button = container.querySelector("button") as HTMLButtonElement;
    expect(button.textContent).toBe("Дата брони*");
    const star = button.querySelector("[aria-hidden='true']");
    expect(star?.textContent).toBe("*");
    // The star is decoration: the name is the label, without it.
    expect(button.getAttribute("aria-label")).toBe("Дата брони");
    expect(button.getAttribute("aria-required")).toBeNull();
  });

  it("href: на вебе это настоящая ссылка <a> с подписью и role=link", async () => {
    const { container, render } = mounted();
    await render(<Button label="Принять приглашение" href="/register?next=/invite/tok-1" />);

    const link = container.querySelector("a");
    expect(container.querySelector("button")).toBeNull();
    expect(link?.getAttribute("href")).toBe("/register?next=/invite/tok-1");
    expect(link?.getAttribute("role")).toBe("link");
    expect(link?.getAttribute("aria-label")).toBe("Принять приглашение");
    expect(link?.textContent).toBe("Принять приглашение");
    expect(link?.hasAttribute("disabled")).toBe(false);
  });

  /**
   * `docs/ui-rules.md` → Ссылки и кнопки, п. 25: a link-button must not look like a
   * browser link. The web root is a real `<a>`; without the reset the user agent
   * draws its underline and paints the frame with the `:link` / `:visited` /
   * `:active` colour (red on press), while the label keeps its token colour.
   * `link-reset.ts` (web half) adds the two declarations of the resting class;
   * states inherit them, so no state rule changes either value.
   */
  it("href: у ссылки нет подчёркивания и браузерного цвета :visited/:active (п. 25)", async () => {
    const { container, render } = mounted();
    await render(<Button label="Войти" variant="ghost" href="/login?next=/invite/tok-1" />);

    const link = container.querySelector("a") as HTMLElement;
    expect(stateValues(link, "base", "text-decoration-line")).toEqual(["none"]);
    // `inherit` — the UA `:link/:visited/:active` colour never paints the anchor.
    expect(stateValues(link, "base", "color")).toEqual(["inherit"]);
    // Both are resting values: no pointer or focus state repaints them.
    for (const state of ["hover", "press", "focus"]) {
      expect(stateValues(link, state, "text-decoration-line"), state).toEqual([]);
      expect(stateValues(link, state, "color"), state).toEqual([]);
    }
  });

  it("href у заблокированной кнопки не делается ссылкой", async () => {
    const { container, render } = mounted();
    await render(<Button label="Принять приглашение" href="/register" disabled />);

    expect(container.querySelector("a")).toBeNull();
    const button = container.querySelector("button") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-disabled")).toBe("true");
  });

  it("ariaDescribedBy — это aria-describedby, а hint остаётся подсказкой телефона", async () => {
    const { container, render } = mounted();
    await render(
      <>
        <p id="copy-reason">Список ещё не опубликован</p>
        <Button
          label="Скопировать ссылку"
          ariaDescribedBy="copy-reason"
          hint="Список ещё не опубликован"
          onPress={vi.fn()}
        />
      </>,
    );

    const button = container.querySelector("button") as HTMLElement;
    expect(button.getAttribute("aria-describedby")).toBe("copy-reason");
    // `accessibilityHint` has no DOM equivalent: it must not leak as an attribute.
    expect(nativeOnlyAttributes(container)).toEqual([]);
  });

  it("нажатие вызывает onPress", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(<Button label="Сохранить" onPress={onPress} />);

    await act(async () => {
      container.querySelector("button")?.click();
    });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("disabled не нажимается и сообщается как отключённая", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(<Button label="Сохранить" onPress={onPress} disabled />);

    const button = container.querySelector("button") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    await act(async () => {
      button.click();
    });
    expect(onPress).not.toHaveBeenCalled();
  });

  it("focusableWhenDisabled оставляет кнопку в порядке фокуса, но без нажатия", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(
      <Button label="Отмена" variant="ghost" onPress={onPress} disabled focusableWhenDisabled />,
    );

    const button = container.querySelector("button") as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.tabIndex).toBe(0);
    await act(async () => {
      button.click();
    });
    expect(onPress).not.toHaveBeenCalled();
  });

  it("busy: не берёт второе нажатие и сообщается занятой", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(<Button label="Сохраняем…" onPress={onPress} busy />);

    const button = container.querySelector("button") as HTMLButtonElement;
    expect(button.getAttribute("aria-busy")).toBe("true");
    await act(async () => {
      button.click();
    });
    expect(onPress).not.toHaveBeenCalled();
  });

  it("у каждого варианта есть кнопка с подписью", async () => {
    const { container, render } = mounted();
    for (const variant of [
      "primary",
      "reserve",
      "secondary",
      "outline",
      "ghost",
      "destructive",
    ] as const) {
      await render(<Button label={variant} variant={variant} onPress={vi.fn()} />);
      expect(container.querySelector("button")?.textContent).toBe(variant);
    }
  });

  it("busy остаётся фокусируемой: фокус не уходит на body, нажатие и submit игнорируются", async () => {
    const onPress = vi.fn();
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    const { container, render } = mounted();
    await render(
      <form onSubmit={onSubmit as never}>
        <Button label="Сохранить" type="submit" onPress={onPress} />
      </form>,
    );
    const button = container.querySelector("button") as HTMLButtonElement;
    button.focus();
    expect(document.activeElement).toBe(button);

    await render(
      <form onSubmit={onSubmit as never}>
        <Button label="Сохранить" type="submit" onPress={onPress} busy />
      </form>,
    );
    const busy = container.querySelector("button") as HTMLButtonElement;
    expect(busy.disabled).toBe(false);
    expect(busy.getAttribute("aria-disabled")).toBe("true");
    expect(busy.getAttribute("aria-busy")).toBe("true");
    expect(busy.tabIndex).toBe(0);
    expect(document.activeElement).toBe(busy);

    await act(async () => {
      busy.click();
    });
    expect(onPress).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  /**
   * `DESIGN.md` → Colors, «Hover-затемнение кнопок» (v8): the hover background is the
   * theme value of the variant. The actual hexes are pinned by `tokens.test.ts`
   * (palette ↔ DESIGN.md) and by `theme.test.tsx` (light and dark values).
   */
  const HOVER_VARIANTS = [
    { variant: "primary", token: "primary" },
    // v8: the reserve CTA is the primary one — same navy and same hover.
    { variant: "reserve", token: "primary" },
    { variant: "destructive", token: "destructive" },
  ] as const;

  for (const { variant, token } of HOVER_VARIANTS) {
    it(`${variant}: фон на hover — ${token}-hover, базовый фон прежний`, async function hoverTest() {
      const { container, render } = mounted();
      await render(<Button label="Кнопка" variant={variant} onPress={vi.fn()} />);
      const button = container.querySelector("button") as HTMLElement;

      // Only the hover state changes: the resting background keeps its theme value.
      expect(background(button)).toEqual({
        base: `var(--${token})`,
        hover: `var(--${token}-hover)`,
      });
      // The hover rule is a media-query state, so a touch screen never paints it.
      expect(declarationsFor(button).filter((one) => one.selector.includes(":hover") && !one.hover)).toEqual(
        [],
      );
    });
  }

  it("secondary — фиолетовая заливка, outline держит рамку, ghost — фон", async () => {
    const { container, render } = mounted();

    await render(<Button label="Загадать" variant="secondary" onPress={vi.fn()} />);
    const secondary = container.querySelector("button") as HTMLElement;
    // v8: a translucent violet fill, not a solid one — it reads over the page and over
    // a card (`DESIGN.md` → Colors, secondary).
    expect(background(secondary)).toEqual({
      base: "var(--accent-soft)",
      hover: "var(--accent-soft-hover)",
    });
    expect(declarationsFor(secondary, "border-color").map((one) => one.value)).toContain(
      "var(--accent-border)",
    );

    await render(<Button label="Поделиться" variant="outline" onPress={vi.fn()} />);
    const outline = container.querySelector("button") as HTMLElement;
    expect(background(outline)).toEqual({ base: "transparent", hover: "var(--muted)" });
    expect(declarationsFor(outline, "border-color", true).map((one) => one.value)).toEqual([
      "var(--foreground)",
    ]);

    await render(<Button label="Отмена" variant="ghost" onPress={vi.fn()} />);
    const ghost = container.querySelector("button") as HTMLElement;
    expect(background(ghost)).toEqual({ base: "transparent", hover: "var(--muted)" });
  });

  /**
   * Every variant, the property that reacts to the pointer, and the value the state
   * paints on a live button. `DESIGN.md` → Состояния: hover and press are states of a
   * button you can use; a `disabled` / `busy` one keeps its resting look.
   *
   * happy-dom paints nothing, so the check reads the CSS Tamagui generated into
   * `document.styleSheets`: a blocked button's classes must not carry a single
   * declaration under `:where(:hover)` or `:where(:active)`. A real cursor and the
   * media query `(hover: hover)` are not exercised here.
   */
  const POINTER_VARIANTS = [
    { variant: "primary", property: "background-color", base: "var(--primary)", hover: "var(--primary-hover)" },
    { variant: "reserve", property: "background-color", base: "var(--primary)", hover: "var(--primary-hover)" },
    {
      variant: "destructive",
      property: "background-color",
      base: "var(--destructive)",
      hover: "var(--destructive-hover)",
    },
    {
      variant: "secondary",
      property: "background-color",
      base: "var(--accent-soft)",
      hover: "var(--accent-soft-hover)",
    },
    {
      variant: "outline",
      property: "border-color",
      base: "var(--border-strong)",
      hover: "var(--foreground)",
    },
    { variant: "ghost", property: "background-color", base: "transparent", hover: "var(--muted)" },
  ] as const;

  for (const { variant, property, base, hover } of POINTER_VARIANTS) {
    it(`${variant}: disabled и busy не меняют вид на hover и press`, async function blockedStates() {
      const { container, render } = mounted();
      await render(<Button label="Кнопка" variant={variant} onPress={vi.fn()} />);
      const live = container.querySelector("button") as HTMLElement;
      // The live button keeps the W12.5 behaviour: the state comes from the CSS.
      expect(stateValues(live, "hover", property)).toEqual([hover]);
      expect(stateValues(live, "base", property)).toEqual([base]);

      await render(<Button label="Кнопка" variant={variant} onPress={vi.fn()} disabled />);
      const off = container.querySelector("button") as HTMLElement;
      expect(stateValues(off, "base", property)).toEqual([base]);
      expect(stateValues(off, "hover", "background-color")).toEqual([]);
      expect(stateValues(off, "hover", "border-color")).toEqual([]);
      expect(stateValues(off, "press", "background-color")).toEqual([]);
      expect(stateValues(off, "press", "opacity")).toEqual([]);
      // The dim of `inactive` is the resting value, not overridden by a state.
      expect(stateValues(off, "base", "opacity")).toEqual(["0.4"]);

      await render(<Button label="Кнопка" variant={variant} onPress={vi.fn()} busy />);
      const running = container.querySelector("button") as HTMLElement;
      expect(stateValues(running, "base", property)).toEqual([base]);
      expect(stateValues(running, "hover", "background-color")).toEqual([]);
      expect(stateValues(running, "hover", "border-color")).toEqual([]);
      expect(stateValues(running, "press", "background-color")).toEqual([]);
      expect(stateValues(running, "press", "opacity")).toEqual([]);
      expect(stateValues(running, "base", "opacity")).toEqual(["0.6"]);
    });
  }

  it("живая кнопка реагирует на press: 0.9 у заливок, фон muted у ghost", async () => {
    const { container, render } = mounted();
    await render(<Button label="Кнопка" variant="primary" onPress={vi.fn()} />);
    expect(stateValues(container.querySelector("button") as HTMLElement, "press", "opacity")).toEqual(["0.9"]);

    await render(<Button label="Поделиться" variant="ghost" onPress={vi.fn()} />);
    expect(
      stateValues(container.querySelector("button") as HTMLElement, "press", "background-color"),
    ).toEqual(["var(--muted)"]);
  });

  it("disabled с focusableWhenDisabled тоже не реагирует на hover, но остаётся в Tab-порядке", async () => {
    const { container, render } = mounted();
    await render(<Button label="Кнопка" variant="primary" onPress={vi.fn()} disabled focusableWhenDisabled />);
    const button = container.querySelector("button") as HTMLButtonElement;

    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.tabIndex).toBe(0);
    expect(stateValues(button, "hover", "background-color")).toEqual([]);
    expect(stateValues(button, "press", "opacity")).toEqual([]);
    expect(stateValues(button, "base", "background-color")).toEqual(["var(--primary)"]);
  });

  it("каждый вариант: обычная кнопка нажимается, disabled и busy — нет", async () => {
    const { container, render } = mounted();
    for (const { variant } of POINTER_VARIANTS) {
      const onPress = vi.fn();
      await render(<Button label="Кнопка" variant={variant} onPress={onPress} />);
      await act(async () => {
        (container.querySelector("button") as HTMLButtonElement).click();
      });
      expect(onPress, `${variant}: живая`).toHaveBeenCalledTimes(1);

      const offPress = vi.fn();
      await render(<Button label="Кнопка" variant={variant} onPress={offPress} disabled />);
      await act(async () => {
        (container.querySelector("button") as HTMLButtonElement).click();
      });
      expect(offPress, `${variant}: disabled`).not.toHaveBeenCalled();

      const busyPress = vi.fn();
      await render(<Button label="Кнопка" variant={variant} onPress={busyPress} busy />);
      await act(async () => {
        (container.querySelector("button") as HTMLButtonElement).click();
      });
      expect(busyPress, `${variant}: busy`).not.toHaveBeenCalled();
    }
  });

  /**
   * `t344u`: the spinner is not a row item any more. The frame carries an absolute
   * slot over itself; the spinner is centred in it on both axes, and the slot takes
   * no room, so the label keeps its place and the button its width. At rest the slot
   * is invisible (opacity 0) and empty: nothing is drawn. happy-dom paints no
   * layout, so what is checked is the structure and the CSS the button carries.
   */
  it("busy: спиннер в абсолютном слоте по центру кнопки, у покоя слот пуст и прозрачен", async () => {
    const { container, render } = mounted();

    await render(<Button label="Сохранить" onPress={vi.fn()} />);
    const rest = container.querySelector("button") as HTMLElement;
    const restSlot = rest.lastElementChild as HTMLElement;
    expect(container.querySelector('[data-testid="spinner"]')).toBeNull();
    expect(restSlot.childElementCount).toBe(0);
    expect(stateValues(restSlot, "base", "opacity")).toEqual(["0"]);

    await render(<Button label="Сохранить" onPress={vi.fn()} disabled />);
    expect(container.querySelector('[data-testid="spinner"]')).toBeNull();

    await render(<Button label="Сохранить" onPress={vi.fn()} busy />);
    const button = container.querySelector("button") as HTMLElement;
    const slot = button.lastElementChild as HTMLElement;
    const spinner = container.querySelector('[data-testid="spinner"]') as SVGSVGElement;

    // The slot is measured against the frame and centres the spinner on both axes.
    expect(spinner.parentElement).toBe(slot);
    // Phrasing content only: a `<button>` may not hold a block-level `div`.
    expect(slot.tagName.toLowerCase()).toBe("span");
    expect(stateValues(button, "base", "position")).toEqual(["relative"]);
    expect(stateValues(slot, "base", "position")).toEqual(["absolute"]);
    for (const side of ["top", "right", "bottom", "left"]) {
      expect(stateValues(slot, "base", side), side).toEqual(["0px"]);
    }
    expect(stateValues(slot, "base", "align-items")).toContain("center");
    expect(stateValues(slot, "base", "justify-content")).toContain("center");
    // An invisible slot must not take a press from the button underneath it.
    expect(stateValues(slot, "base", "pointer-events")).toContain("none");
    // The spinner fades in: `layerFade(false)` is the project's `quick` preset.
    expect(slot.style.transition).toContain("160ms");
    expect(stateValues(slot, "base", "opacity")).toEqual(["1"]);
    // The row itself is the frame's own, as before: the label is its only item.
    expect(stateValues(button, "base", "flex-direction")).toContain("row");
    expect(stateValues(button, "base", "align-items")).toContain("center");
    expect(stateValues(button, "base", "justify-content")).toContain("center");
    expect(button.getAttribute("aria-busy")).toBe("true");
  });

  it("busy: у каждого варианта есть спиннер, у disabled-варианта нет", async () => {
    const { container, render } = mounted();
    for (const { variant } of POINTER_VARIANTS) {
      await render(<Button label="Кнопка" variant={variant} onPress={vi.fn()} disabled />);
      expect(container.querySelector('[data-testid="spinner"]'), `${variant}: disabled`).toBeNull();

      await render(<Button label="Кнопка" variant={variant} onPress={vi.fn()} busy />);
      expect(container.querySelector('[data-testid="spinner"]'), `${variant}: busy`).not.toBeNull();
    }
  });

  /** A CSS length from a token custom property of the emitted `:root`, in px. */
  function tokenPx(property: string): number {
    const value = allDeclarations().find(
      (declaration) => declaration.selector.startsWith(":root") && declaration.property === property,
    )?.value;
    return Number.parseFloat(value ?? "");
  }

  /**
   * `t343u`: the busy state does not touch the paddings — they stay the resting
   * ones. The width cannot jump either (`t344u`): the label keeps its place in the
   * row at opacity 0, and the spinner is absolute, so it takes no room. happy-dom
   * paints no layout; the numbers are the tokens the browser gets.
   */
  for (const label of ["ОК", "Сохранить изменения в вишлисте"]) {
    it(`busy: ширина и паддинги как в покое — подпись «${label}»`, async function busyKeepsWidth() {
      const { container, render } = mounted();

      await render(<Button label={label} onPress={vi.fn()} />);
      const rest = container.querySelector("button") as HTMLElement;
      const restLabel = rest.firstElementChild as HTMLElement;
      // At rest the label is the row's only visible item, at full opacity.
      expect(restLabel.textContent).toBe(label);
      expect(stateValues(restLabel, "base", "opacity")).toEqual([]);
      expect(stateValues(rest, "base", "padding-inline")).toEqual(["var(--t-space-card-padding)"]);

      await render(<Button label={label} onPress={vi.fn()} busy />);
      const busy = container.querySelector("button") as HTMLElement;
      const busyLabel = busy.firstElementChild as HTMLElement;
      const slot = busy.lastElementChild as HTMLElement;

      // The same paddings: the 16 → 4 compensation is gone with the row spinner.
      expect(stateValues(busy, "base", "padding-inline")).toEqual(
        stateValues(rest, "base", "padding-inline"),
      );
      expect(stateValues(busy, "base", "padding-inline")).not.toContain("var(--t-space-1)");
      expect(stateValues(busy, "base", "gap")).toEqual([]);

      // The label is still in the row, invisible, holding the width of the button.
      expect(busyLabel.textContent).toBe(label);
      expect(busyLabel.parentElement).toBe(busy);
      expect(stateValues(busyLabel, "base", "opacity")).toEqual(["0"]);
      // The spinner is out of the row, in the absolute slot.
      expect(stateValues(slot, "base", "position")).toEqual(["absolute"]);

      // The real token values, not copies of them.
      expect([tokenPx("--t-space-card-padding"), tokenPx("--t-space-1")]).toEqual([16, 4]);
    });
  }

  it("busy + fullWidth: ширину задаёт родитель, паддинги как в покое", async () => {
    const { container, render } = mounted();

    await render(<Button label="Сохранить" onPress={vi.fn()} fullWidth />);
    const rest = container.querySelector("button") as HTMLElement;
    expect(stateValues(rest, "base", "align-self")).toEqual(["stretch"]);

    await render(<Button label="Сохранить" onPress={vi.fn()} fullWidth busy />);
    const busy = container.querySelector("button") as HTMLElement;
    expect(stateValues(busy, "base", "align-self")).toEqual(["stretch"]);
    expect(stateValues(busy, "base", "padding-inline")).toEqual(
      stateValues(rest, "base", "padding-inline"),
    );
    expect(stateValues(busy, "base", "min-height")).toEqual(
      stateValues(rest, "base", "min-height"),
    );
  });

  it("busy: ghost держит minWidth 44 px, ряд не ломается", async () => {
    const { container, render } = mounted();
    await render(<Button label="Поделиться" variant="ghost" onPress={vi.fn()} busy />);

    const button = container.querySelector("button") as HTMLElement;
    // `minWidth` / `minHeight` are size tokens (`--t-size-…`), not space tokens.
    expect(stateValues(button, "base", "min-width")).toContain("var(--t-size-touch-target)");
    expect(stateValues(button, "base", "min-height")).toContain("var(--t-size-touch-target)");
    // The paddings are the resting ones here too.
    expect(stateValues(button, "base", "padding-inline")).toEqual(["var(--t-space-card-padding)"]);
    const slot = button.lastElementChild as HTMLElement;
    expect(stateValues(slot, "base", "position")).toEqual(["absolute"]);
    expect(container.querySelector('[data-testid="spinner"]')?.parentElement).toBe(slot);
  });

  it("busy: подпись не пропадает из дерева и из имени, спиннер — не второе имя", async () => {
    const { container, render } = mounted();
    await render(<Button label="Сохранить" onPress={vi.fn()} busy />);

    const button = container.querySelector("button") as HTMLButtonElement;
    const label = button.firstElementChild as HTMLElement;
    // One name, from `aria-label`; the hidden content is not a second one.
    expect(button.getAttribute("aria-label")).toBe("Сохранить");
    expect(label.textContent).toBe("Сохранить");
    // Visually hidden, but in the tree and still holding its place.
    expect(stateValues(label, "base", "opacity")).toEqual(["0"]);
    expect(label.getAttribute("aria-hidden")).toBeNull();
    // The drawing is decorative: `aria-hidden`, as before.
    expect(container.querySelector('[data-testid="spinner"]')?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });

  it("busy: с «уменьшить движение» фейд спиннера короче, как у слоёв", async () => {
    const { container, render } = mounted();
    await render(<Button label="Сохранить" onPress={vi.fn()} busy />);
    let slot = (container.querySelector("button") as HTMLElement).lastElementChild as HTMLElement;
    expect(slot.style.transition).toContain("160ms");

    media.reduce = true;
    await render(<Button label="Сохранить" onPress={vi.fn()} busy />);
    slot = (container.querySelector("button") as HTMLElement).lastElementChild as HTMLElement;
    // `layerFade(true)` = `reduceFade`, 100 ms: the same rule the layers follow.
    expect(slot.style.transition).toContain("100ms");
  });

  it("busy: экранный диктор не видит спиннер и не получает native-пропсов", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(function noop() {});
    try {
      const { container, render } = mounted();
      await render(<Button label="Сохранить" onPress={vi.fn()} busy />);

      const spinner = container.querySelector('[data-testid="spinner"]') as SVGSVGElement;
      expect(spinner.getAttribute("aria-hidden")).toBe("true");
      expect(nativeOnlyAttributes(container)).toEqual([]);
      expect(errorMessages(errors)).not.toContain("does not recognize");
    } finally {
      errors.mockRestore();
    }
  });

  it("подпись не меняет цвет: текст остаётся foreground-токеном своего варианта", async () => {
    const { container, render } = mounted();
    const expected = {
      primary: "var(--primary-foreground)",
      reserve: "var(--primary-foreground)",
      secondary: "var(--accent-foreground)",
      outline: "var(--foreground)",
      ghost: "var(--foreground)",
      destructive: "var(--destructive-foreground)",
    } as const;

    for (const [variant, color] of Object.entries(expected)) {
      await render(
        <Button label="Кнопка" variant={variant as keyof typeof expected} onPress={vi.fn()} />,
      );
      const label = Array.from((container.querySelector("button") as HTMLElement).querySelectorAll("*"))
        .flatMap(function declarations(element) {
          return declarationsFor(element, "color", false);
        })
        .map(function value(one) {
          return one.value;
        });
      expect(label, variant).toContain(color);
    }
  });

  /**
   * The icon-only mode (`icon`): `IconButton` is a thin wrapper over it. The label is
   * not drawn — it stays the accessible name — and the look lives in the 44 px box
   * inside a transparent 44 px target, so a text button is not touched.
   */
  describe("только иконка", () => {
    it.each([
      ["light", "#1C1A2E"],
      ["dark", "#F3F1F8"],
    ] as const)("круглая кнопка 32 px сохраняет прозрачную зону нажатия и читаемый спиннер в теме %s", async function roundIconStates(theme, foreground) {
      const { container, render } = mounted();
      const states = [{}, { disabled: true }, { busy: true }];

      for (const state of states) {
        await render(
          <GiftListProvider config={testConfig} theme={theme}>
            <Button label="Принять" icon={<Star size={16} />} iconSize="sm" shape="round" {...state} />
          </GiftListProvider>,
        );

        const button = container.querySelector("button")!;
        const box = container.querySelector('[data-testid="button-icon"]')!;
        expect(stateValues(button, "base", "background-color")).toEqual(["transparent"]);
        expect(stateValues(button, "base", "min-width")).toContain("var(--t-size-touch-target)");
        expect(stateValues(box, "base", "width")).toEqual(["32px"]);
        expect(stateValues(box, "base", "border-radius")).toEqual(["var(--t-radius-full)"]);
        const spinner = container.querySelector<SVGElement>('[data-testid="spinner"]');
        if (state.busy) {
          expect(spinner?.style.color).toBe(foreground);
        } else {
          expect(spinner).toBeNull();
        }
      }
    });

    it("icon: цель 44 × 44 без подписи в разметке, имя из label", async () => {
      const { container, render } = mounted();
      await render(<Button label="Поделиться" icon={<Star size={20} />} onPress={vi.fn()} />);

      const button = container.querySelector("button") as HTMLButtonElement;
      expect(button.getAttribute("aria-label")).toBe("Поделиться");
      expect(button.textContent).toBe("");
      expect(stateValues(button, "base", "min-width")).toContain("var(--t-size-touch-target)");
      expect(stateValues(button, "base", "min-height")).toContain("var(--t-size-touch-target)");
      // Подложку рисует внутренняя плашка, включая кнопки размером 32 × 32.
      expect(stateValues(button, "base", "padding-inline")).toContain("0px");
      expect(stateValues(button, "base", "border-width")).toContain("0px");
      expect(stateValues(button, "base", "background-color")).toContain("transparent");

      const box = container.querySelector('[data-testid="button-icon"]') as HTMLElement;
      expect(box.parentElement).toBe(button);
      // Phrasing content only: a `<button>` may not hold a block-level `div`.
      expect(box.tagName.toLowerCase()).toBe("span");
      expect(stateValues(box, "base", "width")).toEqual(["44px"]);
      expect(stateValues(box, "base", "height")).toEqual(["44px"]);
      expect(stateValues(box, "base", "border-radius")).toEqual(["var(--t-radius-md)"]);
      // The glyph is the picture, not a second name.
      expect(box.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    });

    it("icon: sm и round — коробка 32 px в круге внутри той же цели 44 px", async () => {
      const { container, render } = mounted();
      await render(
        <Button
          label="Принять: Екатерина"
          icon={<Star size={16} />}
          iconSize="sm"
          shape="round"
          variant="primary"
          onPress={vi.fn()}
        />,
      );

      const button = container.querySelector("button") as HTMLElement;
      expect(stateValues(button, "base", "min-width")).toContain("var(--t-size-touch-target)");
      const box = container.querySelector('[data-testid="button-icon"]') as HTMLElement;
      expect(stateValues(box, "base", "width")).toEqual(["32px"]);
      expect(stateValues(box, "base", "height")).toEqual(["32px"]);
      expect(stateValues(box, "base", "border-radius")).toEqual(["var(--t-radius-full)"]);
      expect(stateValues(box, "base", "background-color")).toEqual(["var(--primary)"]);
      expect(stateValues(box, "base", "color")).toEqual(["var(--primary-foreground)"]);
    });

    it("icon outline: рамка $border, hover $muted, нажатие — 90% цели", async () => {
      const { container, render } = mounted();
      await render(
        <Button label="Поделиться" icon={<Star size={20} />} variant="outline" onPress={vi.fn()} />,
      );

      const button = container.querySelector("button") as HTMLElement;
      const box = container.querySelector('[data-testid="button-icon"]') as HTMLElement;
      // The icon frame of v8 is `$border` (not the `$border-strong` of a text outline).
      expect(stateValues(box, "base", "border-color")).toEqual(["var(--border)"]);
      expect(stateValues(box, "hover", "border-color")).toEqual(["var(--foreground)"]);
      expect(stateValues(box, "hover", "background-color")).toEqual(["var(--muted)"]);
      expect(stateValues(button, "press", "opacity")).toEqual(["0.9"]);

      await render(
        <Button label="Поделиться" icon={<Star size={20} />} variant="outline" onPress={vi.fn()} disabled />,
      );
      const off = container.querySelector("button") as HTMLElement;
      expect(stateValues(off, "base", "opacity")).toEqual(["0.4"]);
      expect(stateValues(off, "press", "opacity")).toEqual([]);
    });

    it("icon: нажатие работает, disabled и busy — нет, спиннер в слоте", async () => {
      const onPress = vi.fn();
      const { container, render } = mounted();

      await render(<Button label="Поделиться" icon={<Star size={20} />} onPress={onPress} />);
      await act(async () => {
        (container.querySelector("button") as HTMLButtonElement).click();
      });
      expect(onPress).toHaveBeenCalledTimes(1);

      await render(
        <Button label="Поделиться" icon={<Star size={20} />} onPress={onPress} disabled />,
      );
      await act(async () => {
        (container.querySelector("button") as HTMLButtonElement).click();
      });
      expect(onPress).toHaveBeenCalledTimes(1);

      await render(
        <Button label="Поделиться" icon={<Star size={20} />} onPress={onPress} busy />,
      );
      await act(async () => {
        (container.querySelector("button") as HTMLButtonElement).click();
      });
      expect(onPress).toHaveBeenCalledTimes(1);
      // The box stays in the row at opacity 0, the spinner takes its place.
      const box = container.querySelector('[data-testid="button-icon"]') as HTMLElement;
      expect(stateValues(box, "base", "opacity")).toEqual(["0"]);
      expect(container.querySelector('[data-testid="spinner"]')?.parentElement).toBe(
        (container.querySelector("button") as HTMLElement).lastElementChild,
      );
    });
  });
});
