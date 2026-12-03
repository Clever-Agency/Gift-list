import { View, styled } from "@tamagui/core";
import { Text } from "./text";
import { spacing } from "./tokens";

const Chip = styled(View, {
  name: "GLRelationshipChip",
  alignSelf: "flex-start",
  justifyContent: "center",
  // v8: chips are rounded rectangles (8), not pills; only avatars, the switch and
  // the slider thumb are round (`DESIGN.md` → Shapes).
  borderRadius: "$md",
  // `DESIGN.md` → Мелкие элементы: отношение — нейтральный чип, фон `muted`.
  paddingHorizontal: spacing["icon-inline"] / 2,
  backgroundColor: "$muted",
  variants: {
    // `DESIGN.md` → PersonRow: the «Ожидает ответа» chip of the outgoing request
    // stands where the row's buttons stand, so it is as tall as a button
    // (`$control-height`); the other relations keep the small pill height.
    size: {
      default: { minHeight: "$pill-height" },
      control: { minHeight: "$control-height" },
    },
  },
  defaultVariants: { size: "default" },
});

export type RelationshipChipSize = "default" | "control";

export type RelationshipChipProps = {
  /** «Друзья», «Ожидает ответа», «Зовёт в друзья», «Это вы». */
  label: string;
  /**
   * `DESIGN.md` → Мелкие элементы: у «Зовёт в друзья» текст `primary` 600,
   * потому что приглашение ждёт ответа; остальные отношения — `muted-foreground`.
   */
  emphasis?: boolean;
  /**
   * `control` makes the chip as tall as a button (`$control-height`, 48 px): the
   * «Ожидает ответа» chip of an outgoing request stands in the row's button slot.
   */
  size?: RelationshipChipSize;
  testID?: string;
};

/** A static relation chip of a profile or a person row. Not a button. */
export function RelationshipChip({
  label,
  emphasis = false,
  size = "default",
  testID,
}: RelationshipChipProps) {
  return (
    <Chip testID={testID} size={size}>
      <Text
        kind="caption"
        tone={emphasis ? "primary" : "muted"}
        fontWeight={emphasis ? "600" : undefined}
      >
        {label}
      </Text>
    </Chip>
  );
}

RelationshipChip.displayName = "RelationshipChip";
