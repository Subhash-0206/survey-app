import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/surveys';
import { useNotify } from '../context/NotifyContext';
import { errorMessage } from '../api/client';

export const keys = {
  surveys: ['surveys'],
  survey: (id) => ['survey', String(id)],
  templates: ['templates'],
  categories: ['categories'],
};

export const useSurveys = (params) =>
  useQuery({ queryKey: [...keys.surveys, params], queryFn: () => api.listSurveys(params), placeholderData: keepPreviousData });

export const useSurvey = (id) =>
  useQuery({ queryKey: keys.survey(id), queryFn: () => api.getSurvey(id), enabled: !!id });

export const useCategories = () =>
  useQuery({ queryKey: keys.categories, queryFn: api.listCategories, staleTime: 5 * 60 * 1000 });

export const useTemplates = () => useQuery({ queryKey: keys.templates, queryFn: api.listTemplates });

/**
 * Mutation that toasts errors, and optionally a success message, and refreshes cached data.
 * `invalidate` is a list of query keys (or a function of the result returning such a list).
 */
export function useApiMutation(mutationFn, { invalidate = [], success, onSuccess } = {}) {
  const qc = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn,
    onSuccess: (result, vars) => {
      const list = typeof invalidate === 'function' ? invalidate(result, vars) : invalidate;
      list.forEach((key) => qc.invalidateQueries({ queryKey: key }));
      if (success) notify(typeof success === 'function' ? success(result, vars) : success);
      onSuccess?.(result, vars);
    },
    onError: (err) => notify(errorMessage(err), 'error'),
  });
}

export const useCreateSurvey = (opts) => useApiMutation(api.createSurvey, { invalidate: [keys.surveys], ...opts });

export const useUpdateSurvey = (id, opts) =>
  useApiMutation((body) => api.updateSurvey(id, body), {
    invalidate: [keys.surveys, keys.survey(id)],
    ...opts,
  });

export const useDeleteSurvey = (opts) =>
  useApiMutation(api.deleteSurvey, { invalidate: [keys.surveys], success: 'Survey deleted', ...opts });

export const useDuplicateSurvey = (opts) =>
  useApiMutation(api.duplicateSurvey, { invalidate: [keys.surveys], success: 'Survey duplicated', ...opts });

export const useSurveyAction = (id, opts) =>
  useApiMutation((action) => api.surveyAction(id, action), {
    invalidate: [keys.surveys, keys.survey(id)],
    ...opts,
  });

export const useSaveAsTemplate = (opts) =>
  useApiMutation(api.saveAsTemplate, {
    invalidate: [keys.templates],
    success: 'Saved to your templates',
    ...opts,
  });

export const useUseTemplate = (opts) => useApiMutation(api.useTemplate, { invalidate: [keys.surveys], ...opts });

export const useDeleteTemplate = (opts) =>
  useApiMutation(api.deleteTemplate, { invalidate: [keys.templates], success: 'Template deleted', ...opts });
