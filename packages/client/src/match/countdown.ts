export const secondsLeft = (
  endsAt: number | null,
  now: number,
): number | null =>
  endsAt === null ? null : Math.ceil(Math.max(0, endsAt - now) / 1000);
