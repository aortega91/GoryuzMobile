import { apiPost } from '@api/client';
import { AutoAssignment } from '../types';

export interface AutoAssignDayInput {
  date: string; // YYYY-MM-DD
  weather: { type: string; min: number; max: number } | null;
}

/**
 * zena `POST /api/gemini/auto-assign`: proposes one saved outfit per day and
 * schedules nothing. Charged up front (5 gems × day); refunded on 5xx / 409.
 */
export async function proposeAutoAssign(input: {
  motive?: string;
  days: AutoAssignDayInput[];
}): Promise<AutoAssignment[]> {
  const res = await apiPost<{ assignments: AutoAssignment[] }>('/gemini/auto-assign', input);
  return res.assignments ?? [];
}
