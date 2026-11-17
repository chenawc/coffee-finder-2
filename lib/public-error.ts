export const PUBLIC_ERRORS = {
  cityUnavailable: "city not available",
  dailyLimit: "u hit ur limit for the day",
  lostAnswers: "we lost ur answers. wanna start over?",
  noBags: "no bags popped up nearby. try another city?",
  serviceDown:
    "the recommendation service is down. come back later?",
  generic: "the bunny got lost. try again?",
} as const;

export function toPublicError(cause: unknown) {
  const message =
    cause instanceof Error ? cause.message : String(cause ?? "");
  const firstLine = message.split("\n")[0]?.trim() ?? "";

  if (firstLine === PUBLIC_ERRORS.cityUnavailable) {
    return PUBLIC_ERRORS.cityUnavailable;
  }
  if (
    firstLine === PUBLIC_ERRORS.dailyLimit ||
    /limit for the day/i.test(firstLine)
  ) {
    return PUBLIC_ERRORS.dailyLimit;
  }
  if (/no bags popped up/i.test(firstLine)) {
    return PUBLIC_ERRORS.noBags;
  }
  if (/lost ur answers/i.test(firstLine)) {
    return PUBLIC_ERRORS.lostAnswers;
  }
  if (
    firstLine === PUBLIC_ERRORS.serviceDown ||
    /recommendation service is down/i.test(firstLine) ||
    /\[gemini |gemini returned no bag picks|quota|rate.?limit|resource.?exhausted/i.test(
      firstLine,
    )
  ) {
    return PUBLIC_ERRORS.serviceDown;
  }

  return PUBLIC_ERRORS.generic;
}
