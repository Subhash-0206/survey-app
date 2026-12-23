import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Stack } from '@mui/material';
import { keys, useApiMutation, useSurvey } from '../../hooks/useSurveys';
import * as api from '../../api/surveys';
import SurveyHeader from '../../components/common/SurveyHeader';
import { ConfirmDialog, EmptyState, ErrorState, PageLoader } from '../../components/common/Common';
import SortableQuestionList from '../../components/survey-builder/SortableQuestionList';
import QuestionEditor from '../../components/survey-builder/QuestionEditor';
import QuestionTypePicker from '../../components/survey-builder/QuestionTypePicker';
import SectionsPanel from '../../components/survey-builder/SectionsPanel';
import { newQuestionPayload } from '../../utils/questionTypes';

export default function BuilderPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data: survey, isLoading, error, refetch } = useSurvey(id);
  const [expandedId, setExpandedId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [sectionToDelete, setSectionToDelete] = useState(null);
  const refresh = [keys.survey(id), keys.surveys];

  const add = useApiMutation((payload) => api.addQuestion(id, payload), { invalidate: refresh, onSuccess: (q) => setExpandedId(q.id) });
  const save = useApiMutation(({ qid, payload }) => api.updateQuestion(id, qid, payload), { invalidate: refresh, success: 'Question saved' });
  const remove = useApiMutation((qid) => api.deleteQuestion(id, qid), {
    invalidate: refresh, success: 'Question deleted', onSuccess: () => { setToDelete(null); setExpandedId(null); },
  });
  const reorder = useApiMutation((ids) => api.reorderQuestions(id, ids), { onSuccess: () => {}, invalidate: [] });
  const addSection = useApiMutation((title) => api.addSection(id, { title }), { invalidate: refresh });
  const saveSection = useApiMutation(({ sid, title }) => api.updateSection(id, sid, { title }), { invalidate: refresh });
  const removeSection = useApiMutation((sid) => api.deleteSection(id, sid), {
    invalidate: refresh, success: 'Section deleted', onSuccess: () => setSectionToDelete(null),
  });

  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const locked = survey.status === 'CLOSED' || survey.status === 'ARCHIVED';
  const hasResponses = survey.responseCount > 0;

  const onReorder = (ids) => {
    const byId = new Map(survey.questions.map((q) => [q.id, q]));
    // Optimistic: show the new order immediately, roll back if the server refuses.
    qc.setQueryData(keys.survey(id), { ...survey, questions: ids.map((qid, i) => ({ ...byId.get(qid), orderIndex: i })) });
    reorder.mutate(ids, { onError: () => qc.invalidateQueries({ queryKey: keys.survey(id) }) });
  };

  return (
    <>
      <SurveyHeader survey={survey} active="edit" />
      {locked && (
        <Alert severity="info" sx={{ mb: 2 }}>
          This survey is {survey.status.toLowerCase()}, so its questions can no longer be changed.
          {survey.status === 'CLOSED' && ' Reopen it to make changes.'}
        </Alert>
      )}
      {survey.status === 'PUBLISHED' && hasResponses && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This survey already has {survey.responseCount} {survey.responseCount === 1 ? 'response' : 'responses'}. You can reword
          questions and add optional questions, but questions, options and question types that have answers cannot be removed or changed.
        </Alert>
      )}

      <SectionsPanel sections={survey.sections} readOnly={locked} onAdd={(title) => addSection.mutate(title)}
        onSave={(sid, title) => saveSection.mutate({ sid, title })} onDelete={setSectionToDelete} />

      {survey.questions.length === 0 ? (
        <EmptyState title="No questions yet">Add your first question to get started.</EmptyState>
      ) : (
        <SortableQuestionList
          questions={survey.questions} sections={survey.sections} expandedId={expandedId} disabled={locked}
          onToggle={(qid) => setExpandedId((cur) => (cur === qid ? null : qid))} onReorder={onReorder}
          renderEditor={(q) => (
            <QuestionEditor
              key={`${q.id}-${q.text}-${q.options.map((o) => o.id).join()}`} question={q} sections={survey.sections}
              hasResponses={hasResponses} readOnly={locked} saving={save.isPending}
              onSave={(payload) => save.mutate({ qid: q.id, payload })} onDelete={() => setToDelete(q)} onClose={() => setExpandedId(null)}
            />
          )}
        />
      )}

      <Stack direction="row" sx={{ mt: 3 }}>
        <QuestionTypePicker disabled={locked} loading={add.isPending} onPick={(type) => add.mutate(newQuestionPayload(type))} />
      </Stack>
      <Box sx={{ height: 40 }} />

      <ConfirmDialog open={!!toDelete} title="Delete this question?" confirmLabel="Delete" destructive loading={remove.isPending}
        onClose={() => setToDelete(null)} onConfirm={() => remove.mutate(toDelete.id)}>
        {hasResponses ? 'Questions cannot be deleted once a survey has responses.' : `“${toDelete?.text}” will be removed from the survey.`}
      </ConfirmDialog>
      <ConfirmDialog open={!!sectionToDelete} title="Delete this section?" confirmLabel="Delete" destructive loading={removeSection.isPending}
        onClose={() => setSectionToDelete(null)} onConfirm={() => removeSection.mutate(sectionToDelete.id)}>
        “{sectionToDelete?.title}” will be removed. Its questions stay in the survey without a section.
      </ConfirmDialog>
    </>
  );
}
