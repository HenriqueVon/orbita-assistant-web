import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';
import { AUDIT_KEY } from './audit';

export type TaskType = 'classify' | 'summarize' | 'draft' | 'review-code';

export type ModelId = 'orbita-lite' | 'orbita-pro';

// The input limit of the API: a request does not carry a whole repository.
export const MAX_INPUT_LENGTH = 20000;

export type AiRequestBody = { teamId: string; taskType: TaskType; input: string };

export type Budget = {
  limitCents     : number;
  usedCents      : number;
  remainingCents : number;
  // True from 80% of the limit.
  warning        : boolean;
};

// How many values the Gateway masked before the model. Only counts: the values never come back.
export type MaskedCounts = {
  cpf   : number;
  email : number;
};

// What the Gateway answers: the model it picked, why, and the simulated cost. `output` is the simulated answer.
export type AiRequestResult = {
  teamId     : string;
  taskType   : TaskType;
  model      : ModelId;
  complexity : number;
  reason     : string;
  costCents  : number;
  output     : string;
  masked     : MaskedCounts;
  budget     : Budget;
};

// The budget of one team of the user. A team without a budget has a null limit: its requests are blocked.
export type TeamBudget = {
  teamId         : string;
  teamName       : string;
  limitCents     : number | null;
  usedCents      : number;
  remainingCents : number | null;
  warning        : boolean;
};

const BUDGETS_KEY = ['ai', 'budgets'] as const;

export const aiApi = {
  create  : (body: AiRequestBody) => apiRequest<AiRequestResult>('/ai/requests', { method: 'POST', body }),
  budgets : () => apiRequest<{ items: TeamBudget[] }>('/ai/budgets'),
};

// The budgets of the teams of the user, so the balance shows before the first request.
export function useTeamBudgets() {
  return useQuery({ queryKey: BUDGETS_KEY, queryFn: aiApi.budgets, select: (data) => data.items });
}

// A request spends the budget (or is blocked and leaves a line on the audit trail), so both are read again afterwards,
// whatever the answer was.
export function useCreateAiRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn : aiApi.create,
    onSettled  : () => Promise.all([
      queryClient.invalidateQueries({ queryKey: BUDGETS_KEY }),
      queryClient.invalidateQueries({ queryKey: AUDIT_KEY }),
    ]),
  });
}
