// Private campaign journal. Only the first matching occurrence publishes a post.
export function emitSocial(s, c, key, when = s.clock.isoNow) {
  const start = Date.parse(s.cases[0].start);
  const triggered_at_hour =
    ((typeof when === "number" ? when : Date.parse(when)) - start) / 3600000;
  if (!Number.isFinite(triggered_at_hour)) return;
  c.socialEvents ??= {};
  if (Object.hasOwn(c.socialEvents, key)) {
    // A single advance can cross several thresholds in an unsorted scenario.
    if (key === "on_escalation")
      c.socialEvents[key].triggered_at_hour = Math.min(
        c.socialEvents[key].triggered_at_hour,
        triggered_at_hour,
      );
    return;
  }
  s.socialSerial = (s.socialSerial ?? 0) + 1;
  c.socialEvents[key] = {
    triggered_at_hour,
    serial: s.socialSerial,
    seed: c.selectedSeedId ?? null,
  };
}
export function actionSocial(s, c, code, slot) {
  emitSocial(s, c, "on_action:" + code);
  if (slot) {
    emitSocial(s, c, "on_action:" + slot);
    emitSocial(s, c, "on_action:" + code + "/" + slot);
  }
}
export function outcome(c) {
  const grade = c.result?.grade;
  if (grade === "STRONG_INDICTMENT") return "strong";
  if (grade === "WEAK_CASE_PUSHBACK" || c.socialEvents?.["on_close:weak"])
    return "weak";
  return "dismissed";
}
