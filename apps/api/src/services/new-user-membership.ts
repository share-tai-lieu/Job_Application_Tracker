import type { PoolClient } from 'pg';

export async function grantNewUserEliteYear(
  client: Pick<PoolClient, 'query'>,
  userId: string,
  enabledValue: string | undefined = process.env.NEW_USER_ELITE_YEAR_ENABLED
): Promise<void> {
  if (enabledValue !== 'true') return;

  await client.query(
    `INSERT INTO user_memberships (user_id, tier, pro_expires_at)
     VALUES ($1, 'elite', CURRENT_TIMESTAMP + INTERVAL '365 days')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
}
