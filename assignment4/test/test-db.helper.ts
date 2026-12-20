export interface SavedTestEnv {
  dbName: string | undefined;
  jwtSecret: string | undefined;
}

export function applyTestEnv(): SavedTestEnv {
  const saved: SavedTestEnv = {
    dbName: process.env.DB_NAME,
    jwtSecret: process.env.JWT_SECRET,
  };
  process.env.DB_NAME = 'FixFlowDB_test';
  process.env.JWT_SECRET = 'test-jwt-secret-only';
  return saved;
}

export function restoreTestEnv(saved: SavedTestEnv): void {
  if (saved.dbName === undefined) {
    delete process.env.DB_NAME;
  } else {
    process.env.DB_NAME = saved.dbName;
  }

  if (saved.jwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = saved.jwtSecret;
  }
}
