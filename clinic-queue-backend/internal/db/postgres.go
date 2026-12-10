package db

import (
"context"
"encoding/json"
"fmt"

"github.com/jackc/pgx/v5"
"github.com/jackc/pgx/v5/pgxpool"
)

func NewPool(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
pool, err := pgxpool.New(ctx, databaseURL)
if err != nil {
return nil, fmt.Errorf("unable to create connection pool: %w", err)
}

if err := pool.Ping(ctx); err != nil {
return nil, fmt.Errorf("unable to ping database: %w", err)
}

return pool, nil
}

func WithAuditedTx(
ctx context.Context,
pool *pgxpool.Pool,
actorType string,
actorID string,
auditPayload map[string]any,
fn func(tx pgx.Tx) error,
) error {
tx, err := pool.Begin(ctx)
if err != nil {
return fmt.Errorf("begin tx: %w", err)
}
defer func() {
_ = tx.Rollback(ctx)
}()

if _, err := tx.Exec(ctx, "SELECT set_config('app.actor_type', $1, true)", actorType); err != nil {
return fmt.Errorf("set actor_type: %w", err)
}

if actorID != "" {
if _, err := tx.Exec(ctx, "SELECT set_config('app.actor_id', $1, true)", actorID); err != nil {
return fmt.Errorf("set actor_id: %w", err)
}
}

if len(auditPayload) > 0 {
rawJSON, err := json.Marshal(auditPayload)
if err != nil {
return fmt.Errorf("marshal audit_payload: %w", err)
}
if _, err := tx.Exec(ctx, "SELECT set_config('app.audit_payload', $1, true)", string(rawJSON)); err != nil {
return fmt.Errorf("set audit_payload: %w", err)
}
}

if err := fn(tx); err != nil {
return err
}

if err := tx.Commit(ctx); err != nil {
return fmt.Errorf("commit tx: %w", err)
}

return nil
}
