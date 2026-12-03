export type LoadingCardsProps = {
  /** The live-region name, e.g. «Загружаем вишлист». */
  label: string;
  /** A stable hook for tests; every loading state of the app has one. */
  testID?: string;
  /** The width of each skeleton; the caller owns the page grid. */
  width?: number | string;
  /** How many skeleton cards the loading state shows. */
  count?: number;
};
