import { Button, Dialog, Switch, YStack } from "@gift-list/ui";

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
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      onClosed={onClosed}
      testID={testID}
      actions={<Button variant="ghost" label={closeLabel} onPress={onClose} />}
    >
      <YStack gap="$2">
        {actions.map(function renderItem(item) {
          if (item.kind === "switch") {
            return (
              <Switch
                key={item.key}
                label={item.label}
                checked={item.checked}
                disabled={item.disabled}
                onChange={item.onChange}
                testID={testID ? `${testID}-${item.key}` : undefined}
              />
            );
          }

          function choose() {
            if (item.kind === "switch") return;
            onSelect(item);
          }

          return (
            <Button
              key={item.key}
              label={item.label}
              variant={item.destructive ? "destructive" : "primary"}
              fullWidth
              disabled={item.disabled}
              onPress={choose}
              testID={testID ? `${testID}-${item.key}` : undefined}
            />
          );
        })}
      </YStack>
    </Dialog>
  );
}

GiftCardMenu.displayName = "GiftCardMenu";
