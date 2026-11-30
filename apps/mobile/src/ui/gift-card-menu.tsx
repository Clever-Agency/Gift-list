import { Button, Dialog, Pressable, Switch, Text, View, YStack } from "@gift-list/ui";

/**
 * Один пункт-действие меню ⋯ карточки желания. `destructive` — коралловый:
 * «Удалить» закрытое желание (`DESIGN.md` → Colors: destructive только для потери
 * данных). `disabled` оставляет пункт на месте, читает его приглушённо и не
 * нажимает: пока запрос карточки в полёте, меню не обещает пустое нажатие
 * (`docs/ui-rules.md` → правило 3).
 */
export type GiftCardMenuAction = {
  kind?: "action";
  key: string;
  /** Видимый текст и доступное имя пункта. */
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

/**
 * Пункт-переключатель меню ⋯ (`EXPERIENCE.md` → Reservation actions, D-84 п. 15):
 * настройка, которая меняется прямо в меню и не закрывает его — «Показывать
 * другим гостям, что дарю я» в брони. Шапку, подпись и доступность пункта решает
 * экран: компонент только рисует сигнал и отдаёт запрошенное значение.
 */
export type GiftCardMenuSwitch = {
  kind: "switch";
  key: string;
  /** Видимый текст и доступное имя переключателя. */
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
};

export type GiftCardMenuItem = GiftCardMenuAction | GiftCardMenuSwitch;

/**
 * Story 5.3: меню ⋯ карточки владельца. У открытого и забронированного желания в
 * нём «Отметить полученным», у закрытого — «Вернуть в открытые · ещё N мин» (пока
 * окно открыто), «Хочу ещё такой» и «Удалить». Story 5.9 добавляет меню брони:
 * «Купил», «Подарил», «Продлить до…» и переключатель-пункт видимости для других
 * гостей.
 *
 * Меню — тот же слой `Dialog`, что и меню архива (Story 2.6): слой открывает
 * экран, поэтому пункты и их доступность принадлежат ему. Компонент ничего не
 * решает сам и текстов из каталога не берёт — только рисует переданные пункты,
 * поэтому у него нет ни таймеров, ни окна отмены. Пункт-действие закрывает меню
 * через экран (`onSelect`), переключатель-пункт меняет значение на месте и меню
 * оставляет открытым.
 *
 * `DESIGN.md` → OverflowMenu / правило 3: пункты — нейтральные строки меню, а не
 * ряд главных CTA; деструктивный пункт читается коралловым, отделён линией и стоит
 * последним, каким бы ни был порядок массива. Это единственное меню `⋮` карточек
 * (владельца и брони); `OverflowMenu` остаётся меню строк и шапки.
 */
export function GiftCardMenu({
  open,
  title,
  actions,
  closeLabel,
  onClose,
  onClosed,
  onSelect,
  testID,
}: {
  open: boolean;
  /** Название слоя: название желания. */
  title: string;
  actions: readonly GiftCardMenuItem[];
  /** «Закрыть» — единственная кнопка ряда действий слоя. */
  closeLabel: string;
  /** Esc, крестик, скрим и системное «назад»: экран убирает меню. */
  onClose: () => void;
  /** Слой ушёл из дерева: экран возвращает фокус на ⋯ и выполняет выбранный пункт. */
  onClosed?: () => void;
  /**
   * Выбранный пункт-действие. Экран закрывает слой сам и выполняет работу после
   * его ухода, поэтому меню не запускает действие внутри себя.
   */
  onSelect: (action: GiftCardMenuAction) => void;
  testID?: string;
}) {
  // Destructive rows go last whatever order the screen passes, so «Удалить» never
  // stands between safe actions; the first one takes the divider.
  const ordered: GiftCardMenuItem[] = [
    ...actions.filter(function notDestructive(item) {
      return item.kind === "switch" || item.destructive !== true;
    }),
    ...actions.filter(function destructiveItem(item) {
      return item.kind !== "switch" && item.destructive === true;
    }),
  ];
  const firstDestructive = ordered.findIndex(function findDestructive(item) {
    return item.kind !== "switch" && item.destructive === true;
  });

  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      onClosed={onClosed}
      testID={testID}
      actions={<Button variant="ghost" label={closeLabel} onPress={onClose} />}
    >
      <YStack gap="$1">
        {ordered.map(function renderItem(item, index) {
          const destructive = item.kind !== "switch" && item.destructive === true;
          const divider = index === firstDestructive;

          function choose() {
            if (item.kind === "switch") return;
            onSelect(item);
          }

          return (
            <YStack key={item.key} gap="$1">
              {divider ? <View height={1} backgroundColor="$border" marginVertical="$1" /> : null}
              {item.kind === "switch" ? (
                <Switch
                  label={item.label}
                  checked={item.checked}
                  disabled={item.disabled}
                  onChange={item.onChange}
                  testID={testID ? `${testID}-${item.key}` : undefined}
                />
              ) : (
                <Pressable
                  role="button"
                  disabled={item.disabled === true}
                  onPress={choose}
                  minHeight="$touch-target"
                  paddingHorizontal="$3"
                  justifyContent="center"
                  borderRadius="$md"
                  backgroundColor="hover:$muted press:$muted"
                  testID={testID ? `${testID}-${item.key}` : undefined}
                >
                  <Text
                    kind="body"
                    tone={
                      destructive ? "destructive" : item.disabled === true ? "muted" : "default"
                    }
                  >
                    {item.label}
                  </Text>
                </Pressable>
              )}
            </YStack>
          );
        })}
      </YStack>
    </Dialog>
  );
}

GiftCardMenu.displayName = "GiftCardMenu";
