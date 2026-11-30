import type { Meta, StoryObj } from "@storybook/react";
import { SessionErrorScreen } from "./session-error-screen";

/**
 * What a guarded route shows when the session read failed for a reason that is not
 * `UNAUTHENTICATED` — no network, a timeout or a broken answer. The region is a
 * live `alert`, because it replaces the page the user expected to see; the retry
 * belongs to the caller.
 *
 * CLE-161: while this state is on screen the app frame around it draws no
 * navigation — no side menu and no bottom bar (see `apps/mobile/src/navigation/app-frame.tsx`),
 * so the message and «Повторить» stand alone in the page centre. A successful
 * retry brings the usual frame back.
 */
const meta = {
  title: "App/SessionErrorScreen",
  component: SessionErrorScreen,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen", screenFrame: true },
  args: { onRetry: noop },
} satisfies Meta<typeof SessionErrorScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

/** The wide page column a list route uses. */
export const Wide: Story = {
  tags: ["!dev"],
};

/** The form column: a form reads best narrow. */
export const Form: Story = {
  args: { size: "form" },
};

/** The form column at 360 px: the message and the button keep the gutter. */
export const FormNarrow: Story = {
  tags: ["!dev"],
  args: { size: "form" },
  globals: { viewport: { value: "w360" } },
};

/** A route-specific test id, as the guarded routes pass it. */
export const CustomTestId: Story = {
  tags: ["!dev"],
  args: { testID: "profile-session-error" },
};
