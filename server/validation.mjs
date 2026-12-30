export function allowedOrigin(origin) {
  return !origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

export function isCoachPayload(data) {
  return Boolean(data && typeof data === "object"
    && typeof data.fenBefore === "string"
    && typeof data.fenAfter === "string"
    && typeof data.moveSan === "string"
    && data.engine && typeof data.engine === "object"
    && data.preferences && typeof data.preferences === "object");
}
