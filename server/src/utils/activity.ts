const ONLINE_TIMEOUT_MS = 60 * 1000;

export function isUserOnline(
  isOnline: boolean,
  lastActiveAt: Date | null,
) {
  if (!isOnline || !lastActiveAt) {
    return false;
  }

  const lastActiveTime =
    new Date(lastActiveAt).getTime();

  if (Number.isNaN(lastActiveTime)) {
    return false;
  }

  return (
    Date.now() - lastActiveTime <=
    ONLINE_TIMEOUT_MS
  );
}