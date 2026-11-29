// Helper to trim human-readable string fields before validation.
export function trimValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

// Converts only strict integer strings (like "10") to numbers.
// Malformed strings ("1.5", "12abc", "") are left as strings so @IsInt() rejects them.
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
