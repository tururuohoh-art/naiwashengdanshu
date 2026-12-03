CREATE TABLE accounts (
  username TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT NOT NULL REFERENCES accounts(username) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE trees (
  username TEXT PRIMARY KEY REFERENCES accounts(username) ON DELETE CASCADE,
  scene TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE REFERENCES accounts(username) ON DELETE CASCADE,
  scene TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE request_limits (
  scope TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  count INTEGER NOT NULL
);
