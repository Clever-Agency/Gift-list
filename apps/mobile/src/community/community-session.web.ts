import { createPeopleSession } from "./people-session";

// В браузере сохраняются действия с карточками людей из поиска.
export { createPeopleSession as createCommunitySession };
export type CommunitySession = ReturnType<typeof createPeopleSession>;
