import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';

import { loadNotifications } from '@features/notifications/notificationsSlice';
import { AppDispatch } from '@utilities/store';
import { fetchIngestJobs, IngestJob, isJobStalled } from '../api/closetIngestApi';

/** How often a job that is still processing is polled (zena: 8s). */
const POLL_INTERVAL_MS = 8000;

/**
 * Bulk garment uploads in flight — port of zena's `useClosetIngest`.
 *
 * The heavy work lives in the worker, so this only polls the job list while
 * something is processing. The user is told by the server's own notification
 * (bell + push): when a job turns ready this just refreshes the bell instead
 * of raising a local notice that would duplicate it.
 */
function useClosetIngest() {
  const dispatch = useDispatch<AppDispatch>();
  const [jobs, setJobs] = useState<IngestJob[]>([]);

  const refreshJobs = useCallback(async () => {
    try {
      setJobs(await fetchIngestJobs());
    } catch {
      // Already logged by the API client; the banners just keep what they had.
    }
  }, []);

  useEffect(() => {
    refreshJobs();
  }, [refreshJobs]);

  const hasProcessing = jobs.some(job => job.status === 'processing');
  useEffect(() => {
    if (!hasProcessing) return undefined;
    const id = setInterval(refreshJobs, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [hasProcessing, refreshJobs]);

  // processing → ready: the worker already wrote the notification server-side.
  const previousStatuses = useRef<Record<string, string>>({});
  useEffect(() => {
    const becameReady = jobs.some(
      job => job.status === 'ready' && previousStatuses.current[job.id] === 'processing',
    );
    previousStatuses.current = Object.fromEntries(jobs.map(job => [job.id, job.status]));
    if (becameReady) dispatch(loadNotifications());
  }, [jobs, dispatch]);

  return useMemo(() => ({
    jobs,
    readyJobs: jobs.filter(job => job.status === 'ready'),
    processingJobs: jobs.filter(job => job.status === 'processing' && !isJobStalled(job)),
    // Jobs that need a decision: nothing could be cut out, or the queue lost
    // them. Shown together because the way out is the same — retry or discard.
    failedJobs: jobs.filter(job => job.status === 'failed' || isJobStalled(job)),
    refreshJobs,
  }), [jobs, refreshJobs]);
}

export default useClosetIngest;
