// Auto-capitalize each word for display & data entry consistency (e.g., "rojin roy" -> "Rojin Roy").
export const toTitleCase = (value) => {
  if (!value || typeof value !== "string") return value;
  return value
    .trimStart()
    .replace(/\b([a-z])/g, (match) => match.toUpperCase());
};
