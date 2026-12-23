import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Box, Card, Chip, Collapse, IconButton, Stack, Typography } from '@mui/material';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { QUESTION_TYPES, typeLabel } from '../../utils/questionTypes';

function QuestionCard({ question, index, sectionTitle, expanded, onToggle, disabled, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: question.id, disabled });
  const Icon = QUESTION_TYPES[question.type]?.icon;
  return (
    <Card
      ref={setNodeRef}
      sx={{
        transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1,
        borderColor: expanded ? 'primary.main' : undefined, position: 'relative', zIndex: isDragging ? 2 : 'auto',
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1} sx={{ p: 1.5 }}>
        <IconButton {...attributes} {...listeners} disabled={disabled} aria-label={`Reorder question ${index + 1}. Press space to pick up, arrow keys to move.`}
          sx={{ cursor: disabled ? 'default' : 'grab', touchAction: 'none' }}>
          <DragIndicatorIcon />
        </IconButton>
        <Box onClick={onToggle} sx={{ flex: 1, cursor: 'pointer', minWidth: 0 }} role="button" tabIndex={0}
          aria-expanded={expanded} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onToggle())}>
          <Typography noWrap sx={{ fontWeight: 600 }}>
            {index + 1}. {question.text}{question.required && <span aria-label="required" style={{ color: '#d32f2f' }}> *</span>}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
            <Chip size="small" icon={Icon ? <Icon /> : undefined} label={typeLabel(question.type)} />
            {sectionTitle && <Chip size="small" variant="outlined" label={sectionTitle} />}
          </Stack>
        </Box>
        <IconButton onClick={onToggle} aria-label={expanded ? 'Collapse question' : 'Edit question'}
          sx={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>
          <ExpandMoreIcon />
        </IconButton>
      </Stack>
      <Collapse in={expanded} unmountOnExit>
        <Box sx={{ px: 2, pb: 2 }}>{children}</Box>
      </Collapse>
    </Card>
  );
}

/** Drag-and-drop (and keyboard) sortable list. `renderEditor(question)` supplies the expanded content. */
export default function SortableQuestionList({ questions, sections, expandedId, onToggle, onReorder, disabled, renderEditor }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const sectionTitle = (id) => sections.find((s) => s.id === id)?.title;

  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = questions.findIndex((q) => q.id === active.id);
    const to = questions.findIndex((q) => q.id === over.id);
    onReorder(arrayMove(questions, from, to).map((q) => q.id));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={questions.map((q) => q.id)} strategy={verticalListSortingStrategy}>
        <Stack spacing={1.5}>
          {questions.map((q, i) => (
            <QuestionCard key={q.id} question={q} index={i} sectionTitle={sectionTitle(q.sectionId)} disabled={disabled}
              expanded={expandedId === q.id} onToggle={() => onToggle(q.id)}>
              {renderEditor(q)}
            </QuestionCard>
          ))}
        </Stack>
      </SortableContext>
    </DndContext>
  );
}
