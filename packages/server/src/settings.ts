export const setting = (
  value: string | undefined,
  fallback: number,
): number => {
  const parsed = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid setting: ${value}`);
  }
  return parsed;
};
