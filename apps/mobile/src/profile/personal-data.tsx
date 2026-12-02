import {
  ABOUT_MAX,
  BIRTH_YEAR_MIN,
  COUNTRY_CODES,
  DISPLAY_NAME_MAX,
  NICK_MAX,
  latestBirthYear,
  nickIssue,
  normalizeInternationalPhone,
  type Gender,
  type Me,
  type ProfileFields,
  type ProfileUpdateBody,
  type ProfileVisibility,
} from "@gift-list/contracts";
import {
  Avatar,
  BirthdayPicker,
  Button,
  Choice,
  ChoiceList,
  focusField,
  Heading,
  Text,
  XStack,
  YStack,
  type BirthdayValue,
} from "@gift-list/ui";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { useLocale, useTranslations } from "use-intl";
import { fetchMyPhone, updateMyPhone } from "@/api/contacts";
import { getMyProfile, updateMyProfile, updateName, updateNick } from "@/api/me";
import { EmailChangeSection } from "@/profile/email-change";
import { useAuth } from "@/session/auth-context";
import { formIssue, mutationErrorMessage, nickErrorText, nickFieldText } from "@/session/form-issue";
import { formatDayMonth, monthOptions } from "@/ui/date-options";
import { OptionField, type PickerOption } from "@/ui/option-field";
import { TextField } from "@/ui/text-field";

/** One toast at a time; a saved notice is neutral, a failed save is destructive. */
type ToastNote = (message: string, tone: "info" | "error") => void;

/** The second read of the personal data: the profile fields on top of the session. */
export type ProfileFieldsStatus = "loading" | "ready" | "error";

/**
 * The read of «О себе» for the owner (CLE-129, T8.3, D-58, AD-29): the session
 * answer carries no profile fields, so the screen asks `GET /api/v1/me/profile`.
 * The read lives in the hook, not in a screen, because «Личные данные»
 * `/settings/personal` shows the same block; the old `/profile` is a redirect
 * there (Story 6.9, CLE-152/П4.6).
 *
 * A dead session runs the caller's expiry path; a network or parse failure only
 * says «not loaded» and offers a retry. `accept` hands the saved answer back, so
 * the form keeps what the server normalized.
 */
export function useMyProfileFields(onExpired: () => Promise<void>) {
  const auth = useAuth();
  const [fields, setFields] = useState<ProfileFields | null>(null);
  const [status, setStatus] = useState<ProfileFieldsStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  // The latest expiry path of the read: the read itself must not restart when the
  // session object changes (a saved name rewrites it).
  const expiry = useRef(onExpired);

  useEffect(function keepProfileExpiry() {
    expiry.current = onExpired;
  });

  useEffect(
    function loadProfileFields() {
      if (auth.state.status !== "ready") return;
      let cancelled = false;
      void getMyProfile().then(function applyProfileRead(result) {
        if (cancelled) return;
        if (result.ok) {
          setFields(result.data);
          setStatus("ready");
          return;
        }
        setStatus("error");
        if (
          !("invalid" in result) &&
          !("network" in result) &&
          result.code === "UNAUTHENTICATED"
        ) {
          void expiry.current();
        }
      });
      return function stopProfileRead() {
        cancelled = true;
      };
    },
    [auth.state.status, attempt],
  );

  function retry() {
    setStatus("loading");
    setAttempt((value) => value + 1);
  }

  function accept(next: ProfileFields) {
    setFields(next);
  }

  return { status, fields, retry, accept };
}

/**
 * The identity half of «Личные данные»: the avatar and the read-only entrance,
 * then the name and the nick, each with its own save. The two forms stay separate
 * on purpose: a failed nick (taken, invalid) must not undo a name that the server
 * has already stored, and the screen keeps the one action it can retry.
 *
 * The name uses the registration rule (written as given, 1–50 code points, the
 * cap from `DISPLAY_NAME_MAX`). The nick keeps the 3–24 `[a-z0-9_]` rule of
 * AD-13 with its inline reasons, preview and focus behaviour. The email is the
 * third form (T9.2): read-only until «Изменить», and the letter only promises the
 * link — the account keeps the old address until that link is opened.
 */
export function PersonalDetails({
  user,
  onToast,
  onExpired,
}: {
  user: Me;
  onToast: ToastNote;
  onExpired: () => Promise<void>;
}) {
  const t = useTranslations("app");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const auth = useAuth();
  const nameInput = useRef<TextInputInstance | null>(null);
  const nickInput = useRef<TextInputInstance | null>(null);

  // Name (CLE-129): the trimmed value is what the server stores.
  const [name, setName] = useState(user.name);
  const [nameSettled, setNameSettled] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameUnchanged, setNameUnchanged] = useState(false);
  const [namePending, setNamePending] = useState(false);
  const nameInFlight = useRef(false);

  // Nick (Story 3.1, moved here from «Настройки» in CLE-129).
  const [nick, setNick] = useState(user.nick);
  const [nickSettled, setNickSettled] = useState(false);
  const [nickError, setNickError] = useState<string | null>(null);
  const [nickUnchanged, setNickUnchanged] = useState(false);
  const [nickPending, setNickPending] = useState(false);
  const nickInFlight = useRef(false);

  const trimmedName = name.trim();
  const liveNick = nickIssue(nick);
  const nickValid = liveNick === null;

  const nameIssue = trimmedName.length === 0
    ? profile("nameRequired")
    : Array.from(trimmedName).length > DISPLAY_NAME_MAX
      ? profile("nameTooLong", { max: DISPLAY_NAME_MAX })
      : undefined;
  const nameHint = nameUnchanged ? profile("nameUnchanged") : undefined;
  const nameMessage = nameError ?? (nameSettled ? nameIssue : undefined);

  const nickHint = nickUnchanged
    ? profile("nickUnchanged")
    : nickValid
      ? t("form.nickPreview", { nick: nick.toLowerCase() })
      : undefined;
  const nickMessage = nickError ?? nickFieldText(liveNick, nickSettled, t);

  function focusName() {
    focusField(nameInput.current);
  }

  function changeName(value: string) {
    setName(value);
    setNameError(null);
    setNameUnchanged(false);
  }

  function settleName() {
    setNameSettled(true);
  }

  function saveName() {
    if (nameInFlight.current) return;
    if (nameIssue !== undefined) {
      // The reason sits under the field, like the nick one; length waits for this press.
      setNameSettled(true);
      setNameError(null);
      setNameUnchanged(false);
      focusName();
      return;
    }
    if (trimmedName === user.name.trim()) {
      setNameError(null);
      setNameUnchanged(true);
      focusName();
      return;
    }
    void submitName();
  }

  async function submitName() {
    if (nameInFlight.current) return;
    nameInFlight.current = true;
    setNamePending(true);
    setNameError(null);
    setNameUnchanged(false);

    const result = await updateName(trimmedName);

    nameInFlight.current = false;
    setNamePending(false);

    if (result.ok) {
      setName(result.data.name);
      auth.updateUser(result.data);
      onToast(profile("nameSaved"), "info");
      return;
    }
    if ("network" in result) {
      onToast(t("form.network"), "error");
      return;
    }
    if ("invalid" in result) {
      onToast(common("errors.generic"), "error");
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    const issue = formIssue(result, t, common, "register");
    if (issue.field === "name") {
      setNameSettled(true);
      setNameError(issue.text);
      focusName();
      return;
    }
    if (issue.field) {
      setNameError(issue.text);
      focusName();
      return;
    }
    onToast(issue.text, "error");
  }

  function focusNick() {
    // UI5: the invalid nick is focused and scrolled to the middle of the screen.
    focusField(nickInput.current);
  }

  function changeNick(value: string) {
    setNick(value);
    setNickError(null);
    setNickUnchanged(false);
  }

  function settleNick() {
    setNickSettled(true);
  }

  function saveNick() {
    if (nickInFlight.current) return;
    if (!nickValid) {
      // The reason sits under the field, like on register; length waits for this press.
      setNickSettled(true);
      setNickError(null);
      setNickUnchanged(false);
      focusNick();
      return;
    }
    if (nick.trim().toLowerCase() === user.nick.trim().toLowerCase()) {
      setNickError(null);
      setNickUnchanged(true);
      focusNick();
      return;
    }
    void submitNick();
  }

  async function submitNick() {
    if (nickInFlight.current) return;
    nickInFlight.current = true;
    setNickPending(true);
    setNickError(null);
    setNickUnchanged(false);

    const result = await updateNick(nick);

    nickInFlight.current = false;
    setNickPending(false);

    if (result.ok) {
      // The saved nick is what the server normalized it to, not what was typed.
      setNick(result.data.nick);
      auth.updateUser(result.data);
      onToast(profile("nickSaved"), "info");
      return;
    }
    if ("network" in result) {
      onToast(t("form.network"), "error");
      return;
    }
    if ("invalid" in result) {
      onToast(common("errors.generic"), "error");
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    const issue = formIssue(result, t, common, "register");
    if (issue.reason === "NICK_TAKEN") {
      setNickError(issue.text);
      focusNick();
      return;
    }
    if (issue.field === "nick") {
      // A server-side nick validation names the reason of the value, not the rules.
      setNickSettled(true);
      setNickError(nickErrorText(nick, t, common("errors.code.VALIDATION")));
      focusNick();
      return;
    }
    if (issue.field) {
      setNickError(issue.text);
      focusNick();
      return;
    }
    onToast(issue.text, "error");
  }

  return (
    <YStack gap="$section-gap">
      {/* The name is written right below the avatar, so the circle is decorative
          for the screen reader and the person is named once. */}
      <YStack alignItems="center" gap="$2">
        <Avatar name={user.name} size="lg" decorative testID="profile-avatar" />
        <Text kind="heading" textAlign="center" testID="profile-name">
          {user.name}
        </Text>
        <Text kind="caption" tone="muted">
          {t("form.nickPreview", { nick: user.nick })}
        </Text>
        <EmailChangeSection email={user.email} onToast={onToast} onExpired={onExpired} />
      </YStack>
      <YStack gap="$grid-gap">
        <TextField
          label={t("form.name")}
          value={name}
          onChangeText={changeName}
          required
          error={nameMessage}
          hint={nameHint}
          inputRef={nameInput}
          input={{
            autoComplete: "name",
            textContentType: "name",
            editable: !namePending,
            maxLength: DISPLAY_NAME_MAX,
            onBlur: settleName,
            onSubmitEditing: saveName,
          }}
        />
        <Button
          label={profile("save")}
          ariaLabel={profile("saveName")}
          onPress={saveName}
          busy={namePending}
        />
      </YStack>
      <YStack gap="$grid-gap">
        <TextField
          label={t("form.nick")}
          value={nick}
          onChangeText={changeNick}
          required
          error={nickMessage}
          hint={nickHint}
          inputRef={nickInput}
          input={{
            autoCapitalize: "none",
            autoComplete: "nickname",
            autoCorrect: false,
            editable: !nickPending,
            maxLength: NICK_MAX,
            textContentType: "nickname",
            onBlur: settleNick,
            onSubmitEditing: saveNick,
          }}
        />
        <Button
          label={profile("save")}
          ariaLabel={profile("saveNick")}
          onPress={saveNick}
          busy={nickPending}
        />
      </YStack>
      <PhoneSection key={user.id} onToast={onToast} onExpired={onExpired} />
    </YStack>
  );
}

PersonalDetails.displayName = "PersonalDetails";

function PhoneSection({ onToast, onExpired }: { onToast: ToastNote; onExpired: () => Promise<void> }) {
  const app = useTranslations("app");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const inputRef = useRef<TextInputInstance | null>(null);
  const pending = useRef(false);
  const activeOwner = useRef(false);
  const expiry = useRef(onExpired);
  const [status, setStatus] = useState<ProfileFieldsStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  // Смена владельца размонтирует форму по ключу до обработки поздних ответов.
  useLayoutEffect(function keepActiveOwner() {
    activeOwner.current = true;
    return function releaseOwner() { activeOwner.current = false; };
  }, []);

  useEffect(function keepExpiry() {
    expiry.current = onExpired;
  });

  useEffect(function loadPhone() {
    let active = true;
    void fetchMyPhone().then(function applyPhone(result) {
      if (!active || !activeOwner.current) return;
      if (result.ok) {
        setValue(result.data.phoneE164 ?? "");
        setStatus("ready");
        return;
      }
      setStatus("error");
      if ("code" in result && result.code === "UNAUTHENTICATED") void expiry.current();
    });
    return function cancelLoad() {
      active = false;
    };
  }, [attempt]);

  function retryPhone() {
    setStatus("loading");
    setAttempt((previous) => previous + 1);
  }

  function changePhone(next: string) {
    setValue(next);
    setError(undefined);
  }

  async function savePhone() {
    if (pending.current) return;
    const empty = value.trim() === "";
    const phone = empty ? null : normalizeInternationalPhone(value);
    if (!empty && phone === null) {
      setError(profile("phoneInvalid"));
      focusField(inputRef.current);
      return;
    }

    pending.current = true;
    setSaving(true);
    setError(undefined);
    const result = await updateMyPhone(phone);
    if (!activeOwner.current) return;
    pending.current = false;
    setSaving(false);
    if (result.ok) {
      setValue(result.data.phoneE164 ?? "");
      onToast(profile(result.data.phoneE164 === null ? "phoneRemoved" : "phoneSaved"), "info");
      return;
    }
    if ("code" in result && result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    if ("code" in result && (result.code === "CONFLICT" || result.field === "phoneE164")) {
      setError(profile(result.code === "CONFLICT" ? "phoneUnavailable" : "phoneInvalid"));
      focusField(inputRef.current);
      return;
    }
    const message = "network" in result
      ? app("form.network")
      : "invalid" in result
        ? common("errors.generic")
        : result.code === "RATE_LIMITED"
          ? profile("phoneRateLimited")
          : mutationErrorMessage(result, common);
    onToast(message, "error");
  }

  if (status === "loading") {
    return <Text kind="caption" tone="muted">{profile("phoneLoading")}</Text>;
  }
  if (status === "error") {
    return (
      <YStack gap="$grid-gap">
        <Text kind="caption" tone="destructive" role="alert">{profile("phoneLoadError")}</Text>
        <Button variant="outline" label={profile("retryPhone")} onPress={retryPhone} />
      </YStack>
    );
  }

  return (
    <YStack gap="$grid-gap">
      <TextField
        label={profile("phone")}
        value={value}
        onChangeText={changePhone}
        hint={profile("phoneHint")}
        error={error}
        inputRef={inputRef}
        input={{
          autoComplete: "tel",
          textContentType: "telephoneNumber",
          keyboardType: "phone-pad",
          readOnly: saving,
          maxLength: 40,
          onSubmitEditing: savePhone,
        }}
      />
      <Button
        label={profile("save")}
        ariaLabel={profile("savePhone")}
        onPress={savePhone}
        busy={saving}
      />
    </YStack>
  );
}

PhoneSection.displayName = "PhoneSection";

/**
 * Country names come from the built-in `Intl.DisplayNames` (D-64.3), sorted by
 * the name a person actually reads; the stored value stays the ISO code.
 */
function countryOptions(locale: string): PickerOption[] {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([locale], { type: "region" });
  } catch {
    names = null;
  }
  const collator = new Intl.Collator(locale);
  return COUNTRY_CODES.map(function makeCountry(code) {
    return { value: code, label: names?.of(code) ?? code };
  }).sort(function compareNames(left, right) {
    return collator.compare(left.label, right.label);
  });
}

type AboutErrors = {
  birthday?: string;
  birthYear?: string;
  gender?: string;
  country?: string;
  about?: string;
};

/** The stored pair as the picker value; a half pair is treated as empty. */
function birthdayValueOf(fields: ProfileFields): BirthdayValue | null {
  if (fields.birthDay === null || fields.birthMonth === null) return null;
  return { day: fields.birthDay, month: fields.birthMonth };
}

/** The loading and failure frames of «О себе»; the form itself loads its own values. */
export function AboutSection({
  status,
  fields,
  onRetry,
  onSaved,
  onToast,
  onExpired,
}: {
  status: ProfileFieldsStatus;
  fields: ProfileFields | null;
  onRetry: () => void;
  onSaved: (fields: ProfileFields) => void;
  onToast: ToastNote;
  onExpired: () => Promise<void>;
}) {
  const profile = useTranslations("app.profile");

  return (
    <YStack gap="$grid-gap">
      <Heading level={2}>{profile("aboutYou")}</Heading>
      {status === "loading" ? (
        <Text kind="caption" tone="muted">
          {profile("fieldsLoading")}
        </Text>
      ) : null}
      {status === "error" ? (
        <YStack gap="$grid-gap">
          <Text kind="caption" tone="destructive" role="alert">
            {profile("fieldsLoadError")}
          </Text>
          <Button variant="outline" label={profile("retry")} onPress={onRetry} />
        </YStack>
      ) : null}
      {status === "ready" && fields ? (
        <AboutFields
          fields={fields}
          onSaved={onSaved}
          onToast={onToast}
          onExpired={onExpired}
        />
      ) : null}
    </YStack>
  );
}

AboutSection.displayName = "AboutSection";

/**
 * «О себе» (CLE-129/T8.3, D-58, AD-29; CLE-154/D-74): the birthday without the
 * year (`BirthdayPicker`), the separate optional year of birth, the gender, the
 * country, «Обо мне» and the three-level «Кто видит мои данные». The block has
 * its own save (the name and the nick keep theirs): one failed field must not
 * undo another saved value. The birthday always travels as a pair, because the
 * server stores a day only together with its month; the year is cleared on its
 * own. The visibility travels as `profileVisibility` only: the optional legacy
 * boolean is what an older build still sends, and the server mirrors the new
 * level into it.
 */
function AboutFields({
  fields,
  onSaved,
  onToast,
  onExpired,
}: {
  fields: ProfileFields;
  onSaved: (fields: ProfileFields) => void;
  onToast: ToastNote;
  onExpired: () => Promise<void>;
}) {
  const t = useTranslations("app");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const locale = useLocale();
  const aboutInput = useRef<TextInputInstance | null>(null);
  const savingRef = useRef(false);

  const [birthday, setBirthday] = useState<BirthdayValue | null>(function readBirthday() {
    return birthdayValueOf(fields);
  });
  const [birthYear, setBirthYear] = useState<number | null>(fields.birthYear);
  const [gender, setGender] = useState<Gender | null>(fields.gender);
  const [country, setCountry] = useState<string | null>(fields.country);
  const [about, setAbout] = useState(fields.about ?? "");
  const [visibility, setVisibility] = useState<ProfileVisibility>(fields.profileVisibility);
  const [errors, setErrors] = useState<AboutErrors>({});
  const [saving, setSaving] = useState(false);

  const months = useMemo(function readMonths() {
    return monthOptions(locale).map(function monthName(option) {
      return option.label;
    });
  }, [locale]);
  // «29 февраля»: the saved pair as a phrase, the month declined like a date.
  const formatBirthday = useMemo(
    function readBirthdayFormat() {
      return function formatBirthdayValue(value: BirthdayValue) {
        return formatDayMonth(locale, value.day, value.month);
      };
    },
    [locale],
  );
  const years = useMemo(function readYears() {
    const latest = latestBirthYear();
    return Array.from({ length: latest - BIRTH_YEAR_MIN + 1 }, function makeYear(_, index) {
      const year = latest - index;
      return { value: String(year), label: String(year) };
    });
  }, []);
  const countries = useMemo(
    function readCountries() {
      return countryOptions(locale);
    },
    [locale],
  );

  const aboutCount = Array.from(about).length;

  function clearError(field: keyof AboutErrors) {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function applyProfile(next: ProfileFields) {
    setBirthday(birthdayValueOf(next));
    setBirthYear(next.birthYear);
    setGender(next.gender);
    setCountry(next.country);
    setAbout(next.about ?? "");
    setVisibility(next.profileVisibility);
    setErrors({});
  }

  function focusAbout() {
    focusField(aboutInput.current);
  }

  function changeBirthday(next: BirthdayValue | null) {
    clearError("birthday");
    setBirthday(next);
  }

  function changeBirthYear(next: string | null) {
    clearError("birthYear");
    setBirthYear(next === null ? null : Number(next));
  }

  function changeGender(next: Gender | null) {
    clearError("gender");
    setGender(next);
  }

  function changeCountry(next: string | null) {
    clearError("country");
    setCountry(next);
  }

  function changeAbout(next: string) {
    clearError("about");
    setAbout(next);
  }

  function changeVisible(next: ProfileVisibility) {
    setVisibility(next);
  }

  function saveFields() {
    if (savingRef.current) return;

    const next: AboutErrors = {};
    if (aboutCount > ABOUT_MAX) {
      next.about = profile("aboutTooLong", { max: ABOUT_MAX });
    }
    setErrors(next);
    if (next.about !== undefined) {
      focusAbout();
      return;
    }
    void submitFields();
  }

  async function submitFields() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);

    const body: ProfileUpdateBody = {
      birthDay: birthday === null ? null : birthday.day,
      birthMonth: birthday === null ? null : birthday.month,
      birthYear,
      gender,
      country,
      about: about.trim() === "" ? null : about.trim(),
      profileVisibility: visibility,
    };
    const result = await updateMyProfile(body);

    savingRef.current = false;
    setSaving(false);

    if (result.ok) {
      applyProfile(result.data);
      onSaved(result.data);
      onToast(profile("fieldsSaved"), "info");
      return;
    }
    if ("network" in result) {
      onToast(t("form.network"), "error");
      return;
    }
    if ("invalid" in result) {
      onToast(common("errors.generic"), "error");
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    if (result.field === "birthYear") {
      setErrors({ birthYear: profile("birthYearInvalid") });
      return;
    }
    if (result.field === "birthDay" || result.field === "birthMonth") {
      setErrors({ birthday: profile("birthdayInvalid") });
      return;
    }
    if (result.field === "gender") {
      setErrors({ gender: profile("genderInvalid") });
      return;
    }
    if (result.field === "country") {
      setErrors({ country: profile("countryInvalid") });
      return;
    }
    if (result.field === "about") {
      setErrors({
        about:
          aboutCount > ABOUT_MAX
            ? profile("aboutTooLong", { max: ABOUT_MAX })
            : mutationErrorMessage(result, common),
      });
      focusAbout();
      return;
    }
    onToast(mutationErrorMessage(result, common), "error");
  }

  function chooseMale() {
    changeGender("MALE");
  }

  function chooseFemale() {
    changeGender("FEMALE");
  }

  function chooseNoGender() {
    changeGender(null);
  }

  function chooseNobody() {
    changeVisible("NOBODY");
  }

  function chooseFriends() {
    changeVisible("FRIENDS");
  }

  function chooseEveryone() {
    changeVisible("EVERYONE");
  }

  return (
    <YStack gap="$grid-gap">
      <BirthdayPicker
        label={profile("birthday")}
        value={birthday}
        onChange={changeBirthday}
        months={months}
        emptyLabel={profile("birthdayEmpty")}
        monthLabel={profile("birthMonth")}
        dayLabel={profile("birthDay")}
        monthFirstLabel={profile("birthdayMonthFirst")}
        doneLabel={profile("birthdayDone")}
        clearLabel={profile("birthdayClear")}
        closeLabel={t("toast.close")}
        formatValue={formatBirthday}
        error={errors.birthday}
        testID="profile-birthday"
      />
      {/* OptionField заполняет ширину ряда и сохраняет высоту поля в прокрутке. */}
      <XStack>
        <OptionField
          label={profile("birthYear")}
          value={birthYear === null ? null : String(birthYear)}
          emptyLabel={profile("birthYearNone")}
          options={years}
          onChange={changeBirthYear}
          hint={profile("birthYearHint")}
          error={errors.birthYear}
          search={{
            label: profile("birthYearSearch"),
            placeholder: profile("birthYearSearchPlaceholder"),
            clearLabel: profile("birthYearSearchClear"),
            empty: profile("birthYearSearchEmpty"),
          }}
          testID="profile-birth-year"
        />
      </XStack>
      <ChoiceList
        label={profile("gender")}
        heading={profile("gender")}
        variant="chip"
        error={errors.gender}
      >
        <Choice
          variant="chip"
          label={profile("genderMale")}
          selected={gender === "MALE"}
          onPress={chooseMale}
        />
        <Choice
          variant="chip"
          label={profile("genderFemale")}
          selected={gender === "FEMALE"}
          onPress={chooseFemale}
        />
        <Choice
          variant="chip"
          label={profile("genderNone")}
          selected={gender === null}
          onPress={chooseNoGender}
        />
      </ChoiceList>
      <XStack>
        <OptionField
          label={profile("country")}
          value={country}
          emptyLabel={profile("countryNone")}
          options={countries}
          onChange={changeCountry}
          error={errors.country}
          search={{
            label: profile("countrySearch"),
            placeholder: profile("countrySearchPlaceholder"),
            clearLabel: profile("countrySearchClear"),
            empty: profile("countryEmpty"),
          }}
          testID="profile-country"
        />
      </XStack>
      <TextField
        label={profile("about")}
        value={about}
        onChangeText={changeAbout}
        error={errors.about}
        hint={profile("aboutCounter", { count: aboutCount, max: ABOUT_MAX })}
        multiline
        rows={5}
        inputRef={aboutInput}
        input={{ placeholder: profile("aboutPlaceholder") }}
      />
      <ChoiceList
        label={profile("visibilityTitle")}
        heading={profile("visibilityTitle")}
        variant="row"
        description={profile("visibilityHint")}
      >
        <Choice
          variant="row"
          label={profile("visibilityNobody")}
          selected={visibility === "NOBODY"}
          onPress={chooseNobody}
        />
        <Choice
          variant="row"
          label={profile("visibilityFriends")}
          selected={visibility === "FRIENDS"}
          onPress={chooseFriends}
        />
        <Choice
          variant="row"
          label={profile("visibilityEveryone")}
          selected={visibility === "EVERYONE"}
          onPress={chooseEveryone}
        />
      </ChoiceList>
      <Button
        label={profile("save")}
        ariaLabel={profile("saveFields")}
        onPress={saveFields}
        busy={saving}
      />
    </YStack>
  );
}

AboutFields.displayName = "AboutFields";
