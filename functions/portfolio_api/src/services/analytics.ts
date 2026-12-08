import { TABLES } from '../config/constants';
import type { AnalyticsEventRecord } from '../types';
import type { DataStoreDriver } from './datastore';

export async function recordAnalyticsEvent(
  ds: DataStoreDriver,
  event: Omit<AnalyticsEventRecord, 'ROWID' | 'occurred_at'>
): Promise<void> {
  try {
    await ds.insert(TABLES.ANALYTICS_EVENTS, {
      event_type: event.event_type,
      target_path: event.target_path.slice(0, 250),
      target_slug: event.target_slug.slice(0, 140),
      referrer_source: event.referrer_source.slice(0, 180),
      occurred_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('[analytics warning]', err);
  }
}

export function buildAnalyticsSummary(events: AnalyticsEventRecord[]) {
  const counts = {
    page_views: 0,
    project_views: 0,
    resume_downloads: 0,
    contact_submissions: 0,
  };

  const pageMap = new Map<string, number>();
  const projectMap = new Map<string, number>();
  const resumeMap = new Map<string, number>();
  const referrerMap = new Map<string, number>();
  const dailyMap = new Map<string, number>();

  for (const ev of events) {
    if (ev.event_type === 'page_view') {
      counts.page_views++;
      const pathKey = ev.target_path || '/';
      pageMap.set(pathKey, (pageMap.get(pathKey) ?? 0) + 1);
    } else if (ev.event_type === 'project_view') {
      counts.project_views++;
      if (ev.target_slug) {
        projectMap.set(ev.target_slug, (projectMap.get(ev.target_slug) ?? 0) + 1);
      }
    } else if (ev.event_type === 'resume_download') {
      counts.resume_downloads++;
      if (ev.target_slug) {
        resumeMap.set(ev.target_slug, (resumeMap.get(ev.target_slug) ?? 0) + 1);
      }
    } else if (ev.event_type === 'contact_submit') {
      counts.contact_submissions++;
    }

    const ref = (ev.referrer_source || 'direct').trim() || 'direct';
    referrerMap.set(ref, (referrerMap.get(ref) ?? 0) + 1);

    const day = (ev.occurred_at || '').slice(0, 10);
    if (day) {
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);
    }
  }

  const toSortedArray = (map: Map<string, number>, keyName: string) =>
    Array.from(map.entries())
      .map(([k, count]) => ({ [keyName]: k, count }))
      .sort((a, b) => Number(b.count) - Number(a.count))
      .slice(0, 15);

  return {
    totals: counts,
    popular_pages: toSortedArray(pageMap, 'path'),
    popular_projects: toSortedArray(projectMap, 'slug'),
    popular_resumes: toSortedArray(resumeMap, 'slug'),
    referrers: toSortedArray(referrerMap, 'source'),
    daily_activity: Array.from(dailyMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30),
  };
}
