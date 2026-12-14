import { useInfiniteQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

export const AUDIT_STATUSES = [
  'PENDING', 'SUCCESS', 'BUDGET_EXCEEDED', 'BUDGET_NOT_CONFIGURED', 'MODEL_TIMEOUT', 'MODEL_ERROR', 'TEAM_ACCESS_DENIED',
] as const;

export type AuditStatus = typeof AUDIT_STATUSES[number];

// One line of the audit trail. It never holds the content of a request, only what was decided and what it cost.
export type AuditEntry = {
  id          : string;
  // Null when the request was for a team the user does not belong to.
  teamId      : string | null;
  teamName    : string | null;
  userId      : string;
  userName    : string;
  status      : AuditStatus;
  taskType    : string;
  model       : string | null;
  complexity  : number | null;
  inputLength : number;
  costCents   : number;
  createdAt   : string;
  completedAt : string | null;
};

export type AuditPage = { items: AuditEntry[]; nextCursor: string | null };

export type AuditFilters = { teamId?: string; status?: AuditStatus };

export const AUDIT_KEY = ['audit'] as const;

// The trail, newest first, a page at a time: "load more" asks for the page after the cursor of the last one.
export function useAuditLogs(filters: AuditFilters) {
  return useInfiniteQuery({
    queryKey         : [...AUDIT_KEY, filters],
    initialPageParam : undefined as string | undefined,
    queryFn          : ({ pageParam }) => apiRequest<AuditPage>('/audit-logs', {
      query: { limit: 25, cursor: pageParam, teamId: filters.teamId, status: filters.status },
    }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}
