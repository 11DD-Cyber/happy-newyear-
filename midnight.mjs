export function newYearMidnight(now, requestedZone) {
  let formatter;
  try {
    formatter = localParts(typeof requestedZone === 'string' ? requestedZone : 'UTC');
  } catch {
    formatter = localParts('UTC');
  }
  const timeZone = formatter.resolvedOptions().timeZone;
  function partsAt(timestamp) {
    return Object.fromEntries(formatter.formatToParts(timestamp).map(part => [part.type, Number(part.value)]));
  }

  const targetAsUtc = Date.UTC(partsAt(now).year + 1, 0, 1);
  let midnight = targetAsUtc;
  // Convert the room host's local midnight to a single timestamp for both devices.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { year, month, day, hour, minute, second } = partsAt(midnight);
    const localAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    const adjustment = targetAsUtc - localAsUtc;
    if (adjustment === 0) break;
    midnight += adjustment;
  }
  return { midnight, timeZone };
}

function localParts(timeZone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
  });
}
