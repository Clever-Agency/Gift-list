// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { TagChip, TagChipList } from "./tag-chip";
import {
  createMount,
  declarationsFor,
  errorMessages,
  nativeOnlyAttributes,
  stateOf,
  stateValues,
} from "./test-utils";

const mounted = createMount();

function noop() {}

async function click(node: Element) {
  await act(async () => {
    node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

describe("TagChip: фиксированный тег", () => {
  it("это checkbox с подписью сервера и состоянием выбора", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(<TagChip label="мечта" selected onPress={onPress} />);
    const chip = container.querySelector('[role="checkbox"]') as HTMLElement;

    expect(chip).not.toBeNull();
    expect(chip.getAttribute("aria-label")).toBe("мечта");
    expect(chip.getAttribute("aria-checked")).toBe("true");
    expect(chip.textContent).toContain("мечта");

    await click(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("невыбранный чип сообщает aria-checked=false", async () => {
    const { container, render } = mounted();
    await render(<TagChip label="нужно сейчас" selected={false} onPress={vi.fn()} />);
    const chip = container.querySelector('[role="checkbox"]') as HTMLElement;

    expect(chip.getAttribute("aria-checked")).toBe("false");
  });

  it("Enter и пробел переключают фиксированный тег", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(<TagChip label="мечта" onPress={onPress} />);
    const chip = container.querySelector('[role="checkbox"]') as HTMLElement;

    await act(async () => {
      chip.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      chip.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    });

    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("ошибка конкретного тега связана с его чекбоксом, а не с соседним", async () => {
    const error = { id: "tags-error", message: "Проверьте теги" };
    const { container, render } = mounted();
    await render(<TagChip label="мечта" selected onPress={vi.fn()} error={error} />);
    const chip = container.querySelector('[role="checkbox"]') as HTMLElement;

    expect(chip.getAttribute("aria-invalid")).toBe("true");
    expect(chip.getAttribute("aria-describedby")).toBe("tags-error");
  });

  it("без ошибки у чекбокса нет aria-invalid и aria-describedby", async () => {
    const { container, render } = mounted();
    await render(<TagChip label="мечта" selected onPress={vi.fn()} />);
    const chip = container.querySelector('[role="checkbox"]') as HTMLElement;

    expect(chip.getAttribute("aria-invalid")).toBeNull();
    expect(chip.getAttribute("aria-describedby")).toBeNull();
  });
});

describe("TagChip: свой тег", () => {
  it("чип с крестиком: подпись и доступное имя «Убрать тег»", async () => {
    const onRemove = vi.fn();
    const { container, render } = mounted();
    await render(
      <TagChip
        label="своё"
        removeLabel="Убрать тег своё"
        onRemove={onRemove}
      />,
    );

    expect(container.querySelector('[role="checkbox"]')).toBeNull();
    const remove = container.querySelector('[role="button"]') as HTMLElement;
    expect(remove.getAttribute("aria-label")).toBe("Убрать тег своё");
    expect(container.textContent).toContain("своё");

    await click(remove);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("ошибка своего тега связана с кнопкой удаления — единственным управлением чипа", async () => {
    const error = { id: "tags-error", message: "Проверьте теги" };
    const { container, render } = mounted();
    await render(
      <TagChip label="своё" removeLabel="Убрать тег своё" onRemove={vi.fn()} error={error} />,
    );

    const remove = container.querySelector('[role="button"]') as HTMLElement;
    expect(remove.getAttribute("aria-invalid")).toBe("true");
    expect(remove.getAttribute("aria-describedby")).toBe("tags-error");
  });

  it("крестик — иконка Close 16 px в зоне 44×44, цвет muted → foreground на hover и press (D-84)", async () => {
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="custom"
        label="своё"
        removeLabel="Убрать тег своё"
        onRemove={vi.fn()}
        testID="custom"
      />,
    );

    const remove = container.querySelector('[aria-label="Убрать тег своё"]') as HTMLElement;
    // The typed «×» is gone: the cross is an icon, and the svg keeps itself out
    // of the accessible name (the button's `aria-label` names the action).
    expect(remove.textContent).toBe("");
    const icon = remove.querySelector("svg") as SVGElement;
    expect(icon).not.toBeNull();
    expect(icon.getAttribute("width")).toBe("16");
    expect(icon.getAttribute("height")).toBe("16");
    expect(icon.getAttribute("stroke")).toBe("currentColor");
    expect(icon.getAttribute("aria-hidden")).toBe("true");

    // The 44 px touch target stays; the ink is muted at rest and darkens.
    expect(stateValues(remove, "base", "min-height")).toContain("var(--t-size-touch-target)");
    expect(stateValues(remove, "base", "min-width")).toContain("var(--t-size-touch-target)");
    expect(stateValues(remove, "base", "color")).toContain("var(--muted-foreground)");
    expect(stateValues(remove, "hover", "color")).toContain("var(--foreground)");
    expect(stateValues(remove, "press", "color")).toContain("var(--foreground)");
    expect(declarationsFor(remove, "color").map((one) => stateOf(one))).toEqual(
      expect.arrayContaining(["base", "hover", "press"]),
    );
  });
});

describe("TagChip: свой тег с акцентом (UI4)", () => {
  it("чип со звездой и акцентной рамкой отличается от фиксированного", async () => {
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="custom"
        label="своё"
        removeLabel="Убрать тег своё"
        onRemove={vi.fn()}
        testID="custom"
      />,
    );

    const chip = container.querySelector('[data-testid="custom"]') as HTMLElement;
    expect(chip.getAttribute("role")).toBe("group");
    expect(chip.getAttribute("aria-label")).toBe("своё");
    const star = chip.querySelector('[data-testid="custom-star"]') as SVGElement;
    expect(star).not.toBeNull();
    // The star takes its stroke from the theme accent text, not a hardcoded color.
    expect(star.getAttribute("stroke")).toBe("var(--accent-foreground)");
    expect(getComputedStyle(chip).borderColor).toBe("#BAB4E0");
  });

  it("добавленный свой тег редактируется нажатием на подпись, крестик по-прежнему удаляет", async () => {
    const onPress = vi.fn();
    const onRemove = vi.fn();
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="custom"
        label="своё"
        editLabel="Редактировать тег своё"
        onPress={onPress}
        removeLabel="Убрать тег своё"
        onRemove={onRemove}
        error={{ id: "tags-error", message: "Проверьте теги" }}
        testID="custom"
      />,
    );

    const edit = container.querySelector(
      '[aria-label="Редактировать тег своё"]',
    ) as HTMLElement;
    expect(edit).not.toBeNull();
    expect(edit.textContent).toBe("своё");
    // Both controls of the chip carry the error, not only the cross.
    expect(edit.getAttribute("aria-invalid")).toBe("true");
    expect(edit.getAttribute("aria-describedby")).toBe("tags-error");

    await click(edit);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();

    const remove = container.querySelector('[aria-label="Убрать тег своё"]') as HTMLElement;
    await click(remove);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("длинный свой тег не выходит за ширину полосы", async () => {
    const { container, render } = mounted();
    await render(
      <TagChip variant="custom" label={"я".repeat(30)} testID="long" />,
    );

    const chip = container.querySelector('[data-testid="long"]') as HTMLElement;
    expect(getComputedStyle(chip).maxWidth).toBe("100%");
  });

  it("триггер «Свой тег» — кнопка с aria-expanded, aria-controls и звездой", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="custom"
        role="button"
        label="Свой тег"
        expanded={false}
        controls="custom-editor"
        onPress={onPress}
        testID="trigger"
      />,
    );

    const trigger = container.querySelector('[data-testid="trigger"]') as HTMLElement;
    expect(trigger.getAttribute("role")).toBe("button");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-controls")).toBe("custom-editor");
    // A button is not a checkbox: no checked state.
    expect(trigger.getAttribute("aria-checked")).toBeNull();
    expect(trigger.querySelector('[data-testid="trigger-star"]')).not.toBeNull();

    await click(trigger);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

});

/**
 * `DESIGN.md` → Tag picker: «Ошибка тега … видна на самом чипе: рамка
 * `{colors.destructive}` 1 px; текст ошибки рендерит экран рядом с рядом
 * чипов, `aria-invalid` и `accessibilityHint` — в дополнение к видимой рамке,
 * не вместо неё». The frame is checked through the computed style of the root,
 * which is what a browser paints; happy-dom has no layout, so neither the
 * 1 px stroke nor the colours are rasterised.
 */
describe("TagChip: видимая ошибка", () => {
  const error = { id: "tags-error", message: "Проверьте теги" };
  const DESTRUCTIVE = "#C4473D";
  const BORDER = "#DAD6CE";
  const ACCENT = "#BAB4E0";
  const ACCENT_FILL = "#EDEBF4";

  it("фиксированный чип с ошибкой: рамка destructive, ширина прежняя — 1 px", async () => {
    const { container, render } = mounted();
    await render(<TagChip label="мечта" onPress={vi.fn()} error={error} testID="chip" />);
    const chip = container.querySelector('[data-testid="chip"]') as HTMLElement;
    const style = getComputedStyle(chip);

    expect(style.borderTopColor).toBe(DESTRUCTIVE);
    expect(style.borderRightColor).toBe(DESTRUCTIVE);
    expect(style.borderBottomColor).toBe(DESTRUCTIVE);
    expect(style.borderLeftColor).toBe(DESTRUCTIVE);
    expect(style.borderTopWidth).toBe("1px");
  });

  it("без ошибки — обычная рамка $border", async () => {
    const { container, render } = mounted();
    await render(<TagChip label="мечта" onPress={vi.fn()} testID="chip" />);
    const chip = container.querySelector('[data-testid="chip"]') as HTMLElement;

    expect(getComputedStyle(chip).borderTopColor).toBe(BORDER);
    expect(getComputedStyle(chip).borderTopWidth).toBe("1px");
  });

  it("выбранный чип с ошибкой: destructive поверх заливки muted, а не border-strong", async () => {
    const { container, render } = mounted();
    await render(<TagChip label="мечта" selected onPress={vi.fn()} error={error} testID="chip" />);
    const chip = container.querySelector('[data-testid="chip"]') as HTMLElement;
    const style = getComputedStyle(chip);

    expect(style.borderTopColor).toBe(DESTRUCTIVE);
    expect(style.backgroundColor).toBe(ACCENT_FILL);
    expect(chip.getAttribute("aria-checked")).toBe("true");
    expect(chip.getAttribute("aria-invalid")).toBe("true");
  });

  it("свой тег с ошибкой: accent уступает destructive, ширина и заливка surface те же", async () => {
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="custom"
        label="своё"
        removeLabel="Убрать тег своё"
        onRemove={vi.fn()}
        error={error}
        testID="custom"
      />,
    );
    const chip = container.querySelector('[data-testid="custom"]') as HTMLElement;
    const style = getComputedStyle(chip);

    expect(style.borderTopColor).toBe(DESTRUCTIVE);
    expect(style.borderTopWidth).toBe("1px");
    expect(style.backgroundColor).toBe("#FFFEFB");
  });

  it("свой тег без ошибки по-прежнему с акцентной рамкой", async () => {
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="custom"
        label="своё"
        removeLabel="Убрать тег своё"
        onRemove={vi.fn()}
        testID="custom"
      />,
    );
    const chip = container.querySelector('[data-testid="custom"]') as HTMLElement;

    expect(getComputedStyle(chip).borderTopColor).toBe(ACCENT);
  });

  it("триггер «Свой тег» с ошибкой тоже получает рамку", async () => {
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="custom"
        role="button"
        label="Свой тег"
        expanded={false}
        controls="custom-editor"
        onPress={vi.fn()}
        error={error}
        testID="trigger"
      />,
    );
    const trigger = container.querySelector('[data-testid="trigger"]') as HTMLElement;

    expect(getComputedStyle(trigger).borderTopColor).toBe(DESTRUCTIVE);
    expect(getComputedStyle(trigger).borderTopWidth).toBe("1px");
    expect(trigger.getAttribute("aria-invalid")).toBe("true");
  });

  it("карточка статична: error не меняет её рамку", async () => {
    const { container, render } = mounted();
    await render(<TagChip variant="card" label="мечта" error={error} testID="tag" />);
    const chip = container.querySelector('[data-testid="tag"]') as HTMLElement;

    expect(getComputedStyle(chip).borderTopColor).toBe(BORDER);
  });
});

describe("TagChip: карточка", () => {
  it("статичный чип: текст без checkbox и кнопки", async () => {
    const { container, render } = mounted();
    await render(<TagChip variant="card" label="мечта" testID="tag" />);

    const chip = container.querySelector('[data-testid="tag"]') as HTMLElement;
    expect(chip).not.toBeNull();
    expect(chip.textContent).toBe("мечта");
    expect(container.querySelector('[role="checkbox"]')).toBeNull();
    expect(container.querySelector('[role="button"]')).toBeNull();
    expect(chip.getAttribute("tabindex")).toBeNull();
  });

  /**
   * CLE-150: tags stand on the photo, so the chip has a translucent `$surface`
   * plate under the label — a layer of its own, not an opacity on the chip, which
   * would dim the text too.
   */
  it("подложка полупрозрачная и не перехватывает нажатия", async () => {
    const { container, render } = mounted();
    await render(<TagChip variant="card" label="мечта" testID="tag" />);

    const plate = container.querySelector('[data-testid="tag-plate"]') as HTMLElement;
    expect(plate).not.toBeNull();
    expect(plate.getAttribute("aria-hidden")).not.toBeNull();
    const style = getComputedStyle(plate);
    expect(style.position).toBe("absolute");
    expect(style.opacity).toBe("0.9");
    expect(style.pointerEvents).toBe("none");
    expect(getComputedStyle(plate.parentElement!).position).toBe("relative");
    expect(getComputedStyle(plate.nextElementSibling!).zIndex).toBe("1");
  });

  it("длинный свой текст обрезается многоточием в одну строку", async () => {
    const label = "очень длинный собственный тег";
    const { container, render } = mounted();
    await render(<TagChip variant="card" label={label} testID="tag" />);

    const chip = container.querySelector('[data-testid="tag"]') as HTMLElement;
    expect(chip.textContent).toBe(label);
    expect(getComputedStyle(chip).maxWidth).toBe("100%");
    const text = chip.querySelector("span") as HTMLElement;
    const style = getComputedStyle(text);
    expect(style.textOverflow).toBe("ellipsis");
    expect(style.whiteSpace).toBe("nowrap");
    expect(style.overflow).toBe("hidden");
  });

  it("доступное имя заменяет видимый текст, когда он неполон", async () => {
    const { container, render } = mounted();
    await render(
      <TagChip
        variant="card"
        label="+2"
        accessibilityLabel="Ещё теги (2): своё, ещё одно"
        testID="tag"
      />,
    );

    const chip = container.querySelector('[data-testid="tag"]') as HTMLElement;
    expect(chip.textContent).toBe("+2");
    expect(chip.getAttribute("aria-label")).toBe("Ещё теги (2): своё, ещё одно");
  });
});

function plusHidden(hidden: number): string {
  return `+${hidden}`;
}

function hiddenSummary(hidden: number, labels: readonly string[]): string {
  return `Ещё теги (${hidden}): ${labels.join(", ")}`;
}

describe("TagChipList", () => {
  it("три тега: первый тег и «+2» — две «места» карточки", async () => {
    const { container, render } = mounted();
    await render(
      <TagChipList
        labels={["мечта", "нужно сейчас", "когда-нибудь", "своё", "ещё одно"]}
        moreLabel={plusHidden}
        moreAccessibilityLabel={hiddenSummary}
        testID="tags"
      />,
    );

    const row = container.querySelector('[data-testid="tags"]') as HTMLElement;
    expect(row).not.toBeNull();
    expect(row.childElementCount).toBe(2);
    // CLE-150: a card keeps the row on one line, so the tags never spill onto a
    // second line over the photo.
    expect(getComputedStyle(row).flexWrap).toBe("nowrap");
    expect(container.querySelector('[data-testid="tags-0"]')?.textContent).toBe("мечта");
    expect(container.querySelector('[data-testid="tags-1"]')).toBeNull();
    const more = container.querySelector('[data-testid="tags-more"]') as HTMLElement;
    expect(more.textContent).toBe("+4");
    expect(more.getAttribute("aria-label")).toBe(
      "Ещё теги (4): нужно сейчас, когда-нибудь, своё, ещё одно",
    );
    // The visible chip shrinks and cuts its label; the «+N» chip keeps its size.
    const first = container.querySelector('[data-testid="tags-0"]') as HTMLElement;
    expect(getComputedStyle(first).flexShrink).toBe("1");
    expect(getComputedStyle(first).minWidth).toBe("0px");
    expect(getComputedStyle(more).flexShrink).toBe("0");
    expect(container.querySelectorAll('[role="checkbox"]')).toHaveLength(0);
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
  });

  /** `DESIGN.md` → WishCard: one tag is one chip, two tags are two chips. */
  it("граница: два тега без «+N»", async () => {
    const { container, render } = mounted();
    await render(
      <TagChipList
        labels={["мечта", "нужно сейчас"]}
        moreLabel={plusHidden}
        testID="two"
      />,
    );

    const row = container.querySelector('[data-testid="two"]') as HTMLElement;
    expect(row).not.toBeNull();
    expect(row.childElementCount).toBe(2);
    expect(container.querySelector('[data-testid="two-0"]')?.textContent).toBe("мечта");
    expect(container.querySelector('[data-testid="two-1"]')?.textContent).toBe("нужно сейчас");
    expect(container.querySelector('[data-testid="two-more"]')).toBeNull();
  });

  it("граница: третий тег сворачивается в «+2» с доступным именем", async () => {
    const { container, render } = mounted();
    await render(
      <TagChipList
        labels={["мечта", "нужно сейчас", "когда-нибудь"]}
        moreLabel={plusHidden}
        moreAccessibilityLabel={hiddenSummary}
        testID="three"
      />,
    );

    const row = container.querySelector('[data-testid="three"]') as HTMLElement;
    expect(row.childElementCount).toBe(2);
    expect(container.querySelector('[data-testid="three-0"]')?.textContent).toBe("мечта");
    expect(container.querySelector('[data-testid="three-1"]')).toBeNull();
    const more = container.querySelector('[data-testid="three-more"]') as HTMLElement;
    expect(more.textContent).toBe("+2");
    expect(more.getAttribute("aria-label")).toBe("Ещё теги (2): нужно сейчас, когда-нибудь");
    expect(row.textContent).not.toContain("нужно сейчас");
  });

  it("один тег — один чип без «+N»", async () => {
    const { container, render } = mounted();
    await render(<TagChipList labels={["мечта"]} moreLabel={plusHidden} testID="tags" />);

    expect(container.textContent).toBe("мечта");
    expect(container.querySelector('[data-testid="tags-more"]')).toBeNull();
  });

  /** The wish page: every tag, no «+N» (`DESIGN.md` → WishCard, CLE-150). */
  it("slots=\"all\" показывает все теги развёрнуто", async () => {
    const { container, render } = mounted();
    await render(
      <TagChipList
        labels={["мечта", "нужно сейчас", "когда-нибудь", "своё"]}
        slots="all"
        moreLabel={plusHidden}
        testID="tags"
      />,
    );

    const row = container.querySelector('[data-testid="tags"]') as HTMLElement;
    expect(row.childElementCount).toBe(4);
    expect(container.querySelector('[data-testid="tags-3"]')?.textContent).toBe("своё");
    expect(container.querySelector('[data-testid="tags-more"]')).toBeNull();
    // The wish page may wrap and keeps every chip at its natural width.
    expect(getComputedStyle(row).flexWrap).toBe("wrap");
    const first = container.querySelector('[data-testid="tags-0"]') as HTMLElement;
    expect(getComputedStyle(first).flexShrink).toBe("0");
  });

  /**
   * CLE-150 (п. 1 ревью): two long tags on a card stay in one line — both visible
   * chips shrink, and the ellipsis of the label does the rest. The «+N» chip is not
   * squeezed (the five-tag test above), or the count would become unreadable first.
   */
  it("числовой slots: две длинные подписи сжимаются в одной строке", async () => {
    const first = "пледы и покрывала на";
    const second = "настольные книги про";
    expect(first).toHaveLength(20);
    expect(second).toHaveLength(20);
    const { container, render } = mounted();
    await render(<TagChipList labels={[first, second]} moreLabel={plusHidden} testID="long" />);

    const row = container.querySelector('[data-testid="long"]') as HTMLElement;
    expect(getComputedStyle(row).flexWrap).toBe("nowrap");
    expect(row.childElementCount).toBe(2);
    for (const id of ["long-0", "long-1"]) {
      const chip = container.querySelector(`[data-testid="${id}"]`) as HTMLElement;
      expect(getComputedStyle(chip).flexShrink).toBe("1");
      expect(getComputedStyle(chip).minWidth).toBe("0px");
      expect(
        getComputedStyle(chip.querySelector("span") as HTMLElement).textOverflow,
      ).toBe("ellipsis");
    }
    expect(container.querySelector('[data-testid="long-more"]')).toBeNull();
  });

  it("пустой список не рисует ряд", async () => {
    const { container, render } = mounted();
    await render(<TagChipList labels={[]} moreLabel={plusHidden} testID="tags" />);

    expect(container.querySelector('[data-testid="tags"]')).toBeNull();
    expect(container.textContent).toBe("");
  });
});

describe("TagChip: на вебе нет нативных a11y-пропсов", () => {
  it("ошибка тега остаётся в aria-describedby, accessibility* в DOM не попадают", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(noop);
    try {
      const error = { id: "tags-error", message: "Проверьте теги" };
      const { container, render } = mounted();
      await render(
        <>
          <TagChip label="мечта" selected onPress={vi.fn()} error={error} />
          <TagChip
            variant="custom"
            label="своё"
            editLabel="Редактировать тег своё"
            onPress={vi.fn()}
            removeLabel="Убрать тег своё"
            onRemove={vi.fn()}
            error={error}
          />
          <TagChip variant="card" label="мечта" accessibilityLabel="Тег мечта" />
        </>,
      );

      expect(nativeOnlyAttributes(container)).toEqual([]);
      expect(errorMessages(errors)).not.toContain("does not recognize");

      const checkbox = container.querySelector('[role="checkbox"]') as HTMLElement;
      expect(checkbox.getAttribute("aria-describedby")).toBe("tags-error");
      for (const label of ["Редактировать тег своё", "Убрать тег своё"]) {
        const control = container.querySelector(`[aria-label="${label}"]`) as HTMLElement;
        expect(control.getAttribute("aria-invalid")).toBe("true");
        expect(control.getAttribute("aria-describedby")).toBe("tags-error");
      }
      // Имя статичного чипа по-прежнему приходит из aria-label, а не из нативного пропса.
      expect(container.querySelector('[role="note"]')?.getAttribute("aria-label")).toBe("Тег мечта");
    } finally {
      errors.mockRestore();
    }
  });
});

/**
 * CLE-129: a fixed tag is a control, so an unselected chip fills `$muted` on hover
 * and changes it with the `quick` preset. A selected chip stays the accent state,
 * which the muted fill would paint over.
 */
describe("TagChip: hover и плавность", () => {
  it("невыбранный чип заливается muted на hover, переход 160 мс", async () => {
    const { container, render } = mounted();
    await render(<TagChip label="мечта" onPress={vi.fn()} />);
    const chip = container.querySelector('[role="checkbox"]') as HTMLElement;

    expect(stateValues(chip, "hover", "background-color")).toEqual(["var(--muted)"]);
    expect(chip.style.transition).toContain("160ms");
  });

  it("выбранный чип сохраняет свою заливку: muted hover не появляется", async () => {
    const { container, render } = mounted();
    await render(<TagChip label="мечта" selected onPress={vi.fn()} />);
    const chip = container.querySelector('[role="checkbox"]') as HTMLElement;

    expect(stateValues(chip, "base", "background-color")).toEqual(["var(--accent)"]);
    expect(stateValues(chip, "hover", "background-color")).toEqual([]);
    // The frame still answers the pointer.
    expect(stateValues(chip, "hover", "border-color")).toEqual(["var(--foreground)"]);
  });
});
