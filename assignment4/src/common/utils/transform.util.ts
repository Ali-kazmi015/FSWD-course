// Helper to trim human-readable strings before validation.
// Never use this on password fields.
export function trimValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

// Converts only strict whole-number strings (like "10") into numbers.
// Leaves decimals/malformed strings ("1.5", "12abc", "") untouched so @IsInt() rejects them.
export function parseStrictInt(value: unknown): unknown {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^-?\d+$/.test(trimmed)) {
      return Number(trimmed);
    }
  }
  return value;
}
