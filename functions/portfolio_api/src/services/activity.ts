import { TABLES } from '../config/constants';
import type { ActivityLogRecord } from '../types';
import type { DataStoreDriver } from './datastore';

export async function recordActivity(
  ds: DataStoreDriver,
  entry: Omit<ActivityLogRecord, 'ROWID' | 'occurred_at'>
): Promise<void> {
  try {
    await ds.insert(TABLES.ACTIVITY_LOGS, {
      actor_email: entry.actor_email,
      action: entry.action,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id,
      summary: entry.summary,
      occurred_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('[activity log warning]', err);
  }
}
