package com.surveyapp.survey;

import com.surveyapp.common.BadRequestException;
import com.surveyapp.common.BusinessRuleException;
import com.surveyapp.common.ResourceNotFoundException;
import com.surveyapp.response.ResponseRepository;
import com.surveyapp.survey.SurveyDtos.*;
import com.surveyapp.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class QuestionService {
    private final SurveyService surveyService;
    private final QuestionRepository questions;
    private final SectionRepository sections;
    private final ResponseRepository responses;
    private final SurveyMapper mapper;

    // ---------------------------------------------------------------- questions

    @Transactional
    public QuestionDto add(Long surveyId, User user, QuestionRequest req) {
        Survey s = surveyService.findOwned(surveyId, user);
        assertEditable(s);
        if (s.getStatus() == SurveyStatus.PUBLISHED && req.required() && responses.countBySurveyId(surveyId) > 0) {
            throw new BusinessRuleException(
                "Only optional questions can be added to a published survey that already has responses");
        }
        Question q = new Question();
        q.setSurvey(s);
        q.setOrderIndex(questions.maxOrderIndex(surveyId) + 1);
        fill(q, s, req, false);
        return mapper.toDto(questions.saveAndFlush(q));
    }

    @Transactional
    public QuestionDto update(Long surveyId, Long questionId, User user, QuestionRequest req) {
        Survey s = surveyService.findOwned(surveyId, user);
        assertEditable(s);
        Question q = find(surveyId, questionId);
        boolean hasResponses = responses.countBySurveyId(surveyId) > 0;
        if (hasResponses && q.getType() != req.type()) {
            throw new BusinessRuleException("The type of a question with collected responses cannot be changed");
        }
        fill(q, s, req, hasResponses);
        return mapper.toDto(questions.saveAndFlush(q));
    }

    @Transactional
    public void delete(Long surveyId, Long questionId, User user) {
        Survey s = surveyService.findOwned(surveyId, user);
        assertEditable(s);
        Question q = find(surveyId, questionId);
        if (responses.countBySurveyId(surveyId) > 0) {
            throw new BusinessRuleException("Questions cannot be removed once a survey has responses");
        }
        questions.delete(q);
    }

    @Transactional
    public List<QuestionDto> reorder(Long surveyId, User user, List<Long> ids) {
        Survey s = surveyService.findOwned(surveyId, user);
        assertEditable(s);
        List<Question> all = questions.findBySurveyIdOrderByOrderIndexAsc(surveyId);
        if (ids.size() != all.size() || !new HashSet<>(ids).equals(
            new HashSet<>(all.stream().map(Question::getId).toList()))) {
            throw new BadRequestException("The order must list every question of the survey exactly once");
        }
        Map<Long, Question> byId = new HashMap<>();
        all.forEach(q -> byId.put(q.getId(), q));
        for (int i = 0; i < ids.size(); i++) byId.get(ids.get(i)).setOrderIndex(i);
        return ids.stream().map(id -> mapper.toDto(byId.get(id))).toList();
    }

    private Question find(Long surveyId, Long questionId) {
        Question q = questions.findById(questionId)
            .orElseThrow(() -> new ResourceNotFoundException("Question not found"));
        if (!q.getSurvey().getId().equals(surveyId)) throw new ResourceNotFoundException("Question not found");
        return q;
    }

    private void assertEditable(Survey s) {
        if (s.getStatus() == SurveyStatus.CLOSED || s.getStatus() == SurveyStatus.ARCHIVED) {
            throw new BusinessRuleException("Closed or archived surveys cannot be changed");
        }
    }

    private void fill(Question q, Survey s, QuestionRequest req, boolean hasResponses) {
        q.setText(req.text().trim());
        q.setDescription(req.description() == null || req.description().isBlank() ? null : req.description().trim());
        q.setType(req.type());
        q.setRequired(req.required());
        q.setConfig(mapper.writeConfig(normalizeConfig(req.type(), req.config())));

        Section section = null;
        if (req.sectionId() != null) {
            section = sections.findById(req.sectionId())
                .filter(x -> x.getSurvey().getId().equals(s.getId()))
                .orElseThrow(() -> new BadRequestException("Unknown section"));
        }
        q.setSection(section);

        if (!req.type().hasOptions()) {
            if (hasResponses && !q.getOptions().isEmpty()) return;
            q.getOptions().clear();
            return;
        }
        List<OptionInput> input = req.options() == null ? List.of() : req.options().stream()
            .filter(o -> o.label() != null && !o.label().isBlank()).toList();
        if (input.size() < 2) throw new BadRequestException("Choice questions need at least two options");

        Map<Long, QuestionOption> existing = new HashMap<>();
        q.getOptions().forEach(o -> existing.put(o.getId(), o));
        List<QuestionOption> result = new ArrayList<>();
        Set<Long> kept = new HashSet<>();
        int i = 0;
        for (OptionInput in : input) {
            QuestionOption o = in.id() != null ? existing.get(in.id()) : null;
            if (o == null) {
                o = new QuestionOption();
                o.setQuestion(q);
            } else {
                kept.add(o.getId());
            }
            o.setLabel(in.label().trim());
            o.setValue(in.label().trim());
            o.setOrderIndex(i++);
            result.add(o);
        }
        if (hasResponses && !kept.containsAll(existing.keySet())) {
            throw new BusinessRuleException("Options cannot be removed once a survey has responses");
        }
        q.getOptions().clear();
        q.getOptions().addAll(result);
    }

    // ---------------------------------------------------------------- config normalisation

    static Map<String, Object> normalizeConfig(QuestionType type, Map<String, Object> in) {
        Map<String, Object> src = in == null ? Map.of() : in;
        Map<String, Object> out = new LinkedHashMap<>();
        switch (type) {
            case SHORT_TEXT -> out.put("maxLength", clamp(intOf(src.get("maxLength"), 500), 1, 500));
            case LONG_TEXT -> out.put("maxLength", clamp(intOf(src.get("maxLength"), 5000), 1, 5000));
            case SINGLE_CHOICE -> out.put("allowOther", boolOf(src.get("allowOther")));
            case MULTIPLE_CHOICE -> {
                out.put("allowOther", boolOf(src.get("allowOther")));
                Integer min = intOrNull(src.get("minSelections"));
                Integer max = intOrNull(src.get("maxSelections"));
                if (min != null && min > 0) out.put("minSelections", min);
                if (max != null && max > 0) out.put("maxSelections", max);
                if (min != null && max != null && min > max) {
                    throw new BadRequestException("Minimum selections cannot exceed maximum selections");
                }
            }
            case RATING -> {
                int max = intOf(src.get("max"), 5);
                out.put("max", max == 10 ? 10 : 5);
            }
            case LINEAR_SCALE -> {
                int min = intOf(src.get("min"), 0) == 1 ? 1 : 0;
                int max = clamp(intOf(src.get("max"), 10), 2, 10);
                if (max <= min) throw new BadRequestException("Scale maximum must be greater than the minimum");
                out.put("min", min);
                out.put("max", max);
                putText(out, "minLabel", src.get("minLabel"));
                putText(out, "maxLabel", src.get("maxLabel"));
            }
            case NUMBER -> {
                Double min = doubleOrNull(src.get("min"));
                Double max = doubleOrNull(src.get("max"));
                if (min != null) out.put("min", min);
                if (max != null) out.put("max", max);
                if (min != null && max != null && min > max) {
                    throw new BadRequestException("Minimum cannot exceed maximum");
                }
            }
            default -> { /* DROPDOWN, YES_NO, DATE, EMAIL have no settings */ }
        }
        return out;
    }

    private static void putText(Map<String, Object> out, String key, Object v) {
        if (v instanceof String s && !s.isBlank()) out.put(key, s.trim().substring(0, Math.min(s.trim().length(), 60)));
    }

    private static int clamp(int v, int lo, int hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    private static boolean boolOf(Object o) {
        return o instanceof Boolean b ? b : o instanceof String s && Boolean.parseBoolean(s);
    }

    private static int intOf(Object o, int def) {
        Integer v = intOrNull(o);
        return v == null ? def : v;
    }

    private static Integer intOrNull(Object o) {
        if (o instanceof Number n) return n.intValue();
        if (o instanceof String s && !s.isBlank()) {
            try {
                return Integer.parseInt(s.trim());
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return null;
    }

    private static Double doubleOrNull(Object o) {
        if (o instanceof Number n) return n.doubleValue();
        if (o instanceof String s && !s.isBlank()) {
            try {
                return Double.parseDouble(s.trim());
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return null;
    }

    // ---------------------------------------------------------------- sections

    @Transactional
    public SectionDto addSection(Long surveyId, User user, SectionRequest req) {
        Survey s = surveyService.findOwned(surveyId, user);
        assertEditable(s);
        Section sec = new Section();
        sec.setSurvey(s);
        sec.setTitle(req.title().trim());
        sec.setDescription(req.description());
        sec.setOrderIndex(sections.maxOrderIndex(surveyId) + 1);
        return mapper.toDto(sections.saveAndFlush(sec));
    }

    @Transactional
    public SectionDto updateSection(Long surveyId, Long sectionId, User user, SectionRequest req) {
        Survey s = surveyService.findOwned(surveyId, user);
        assertEditable(s);
        Section sec = findSection(surveyId, sectionId);
        sec.setTitle(req.title().trim());
        sec.setDescription(req.description());
        return mapper.toDto(sec);
    }

    @Transactional
    public void deleteSection(Long surveyId, Long sectionId, User user) {
        Survey s = surveyService.findOwned(surveyId, user);
        assertEditable(s);
        Section sec = findSection(surveyId, sectionId);
        questions.clearSection(sec.getId());
        sections.delete(sec);
    }

    private Section findSection(Long surveyId, Long sectionId) {
        Section sec = sections.findById(sectionId).orElseThrow(() -> new ResourceNotFoundException("Section not found"));
        if (!sec.getSurvey().getId().equals(surveyId)) throw new ResourceNotFoundException("Section not found");
        return sec;
    }
}
