package com.surveyapp.response;

import com.surveyapp.common.*;
import com.surveyapp.config.AppProperties;
import com.surveyapp.response.ResponseDtos.*;
import com.surveyapp.survey.*;
import com.surveyapp.survey.SurveyDtos.PublicSurveyDto;
import com.surveyapp.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ResponseService {
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final SurveyRepository surveys;
    private final ResponseRepository responses;
    private final SurveyService surveyService;
    private final SurveyMapper mapper;
    private final AppProperties props;

    // ---------------------------------------------------------------- public side

    @Transactional
    public PublicSurveyDto getPublic(String slug) {
        Survey s = surveys.findByPublicSlug(slug).orElseThrow(() -> new ResourceNotFoundException("Survey not found"));
        assertOpen(s);
        surveys.incrementViews(s.getId());
        return mapper.toPublic(s);
    }

    private void assertOpen(Survey s) {
        if (s.isTemplate() || s.getStatus() == SurveyStatus.DRAFT || s.getStatus() == SurveyStatus.ARCHIVED) {
            throw new ResourceNotFoundException("Survey not found");
        }
        Instant now = Instant.now();
        if (s.getStatus() == SurveyStatus.CLOSED || (s.getEndsAt() != null && !s.getEndsAt().isAfter(now))) {
            throw new BusinessRuleException("This survey is closed and no longer accepts responses");
        }
        if (s.getStartsAt() != null && s.getStartsAt().isAfter(now)) {
            throw new BusinessRuleException("This survey is not open yet");
        }
        if (s.getResponseLimit() != null && responses.countBySurveyId(s.getId()) >= s.getResponseLimit()) {
            throw new BusinessRuleException("This survey has reached its maximum number of responses");
        }
    }

    @Transactional
    public SubmitResult submit(String slug, SubmitRequest req, User user, String ip) {
        Survey s = surveys.findByPublicSlug(slug).orElseThrow(() -> new ResourceNotFoundException("Survey not found"));
        assertOpen(s);
        if (!s.isAllowAnonymous() && user == null) {
            throw new UnauthorizedException("Please sign in to answer this survey");
        }
        String token = req.respondentToken() == null || req.respondentToken().isBlank() ? null : req.respondentToken();
        if (s.isOneResponsePerUser()) {
            boolean dup = user != null
                ? responses.existsBySurveyIdAndRespondentId(s.getId(), user.getId())
                : token != null && responses.existsBySurveyIdAndRespondentToken(s.getId(), token);
            if (dup) throw new BusinessRuleException("You have already responded to this survey");
        }

        Response r = new Response();
        r.setSurvey(s);
        r.setRespondent(user);
        r.setRespondentToken(token);
        r.setIpHash(hashIp(ip));
        Instant now = Instant.now();
        r.setSubmittedAt(now);
        if (req.startedAt() != null && !req.startedAt().isAfter(now)) {
            r.setStartedAt(req.startedAt());
            r.setDurationSeconds(Math.min(Duration.between(req.startedAt(), now).toSeconds(), 86_400));
        }
        buildAnswers(s, r, req.answers());
        responses.save(r);
        String msg = s.getThankYouMessage() == null ? "Thank you for your response!" : s.getThankYouMessage();
        return new SubmitResult(msg);
    }

    private void buildAnswers(Survey s, Response r, List<AnswerInput> inputs) {
        Map<Long, AnswerInput> byQuestion = new HashMap<>();
        Set<Long> known = new HashSet<>();
        s.getQuestions().forEach(q -> known.add(q.getId()));
        for (AnswerInput in : inputs) {
            if (in.questionId() == null || !known.contains(in.questionId())) {
                throw new BadRequestException("Answer refers to an unknown question");
            }
            if (byQuestion.put(in.questionId(), in) != null) {
                throw new BadRequestException("Duplicate answer for a question");
            }
        }
        List<ApiError.FieldErr> errors = new ArrayList<>();
        for (Question q : s.getQuestions()) {
            AnswerInput in = byQuestion.get(q.getId());
            String key = "question-" + q.getId();
            if (isEmpty(in)) {
                if (q.isRequired()) errors.add(new ApiError.FieldErr(key, "This question is required"));
                continue;
            }
            Answer a = new Answer();
            a.setResponse(r);
            a.setQuestion(q);
            String err = fill(q, mapper.parseConfig(q.getConfig()), in, a);
            if (err != null) errors.add(new ApiError.FieldErr(key, err));
            else r.getAnswers().add(a);
        }
        if (!errors.isEmpty()) throw new ValidationFailedException(errors);
    }

    private static boolean isEmpty(AnswerInput in) {
        return in == null || ((in.textValue() == null || in.textValue().isBlank()) && in.numberValue() == null
            && in.booleanValue() == null && (in.optionIds() == null || in.optionIds().isEmpty()));
    }

    /** Validates one answer against its question and copies it into the entity. Returns an error or null. */
    private String fill(Question q, Map<String, Object> cfg, AnswerInput in, Answer a) {
        String text = in.textValue() == null ? null : in.textValue().trim();
        switch (q.getType()) {
            case SHORT_TEXT, LONG_TEXT -> {
                int max = num(cfg.get("maxLength"), q.getType() == QuestionType.SHORT_TEXT ? 500 : 5000).intValue();
                if (text == null || text.isEmpty()) return "Please enter an answer";
                if (text.length() > max) return "Must be at most " + max + " characters";
                a.setTextValue(text);
            }
            case EMAIL -> {
                if (text == null || text.length() > 255 || !EMAIL.matcher(text).matches()) return "Enter a valid email address";
                a.setTextValue(text);
            }
            case DATE -> {
                try {
                    a.setTextValue(LocalDate.parse(text == null ? "" : text).toString());
                } catch (DateTimeParseException e) {
                    return "Enter a valid date";
                }
            }
            case NUMBER -> {
                Double v = in.numberValue();
                if (v == null || v.isNaN() || v.isInfinite()) return "Enter a number";
                if (cfg.get("min") != null && v < num(cfg.get("min"), 0).doubleValue()) return "Must be at least " + cfg.get("min");
                if (cfg.get("max") != null && v > num(cfg.get("max"), 0).doubleValue()) return "Must be at most " + cfg.get("max");
                a.setNumberValue(v);
            }
            case RATING -> {
                int max = num(cfg.get("max"), 5).intValue();
                Double v = in.numberValue();
                if (v == null || v != Math.rint(v) || v < 1 || v > max) return "Choose a rating from 1 to " + max;
                a.setNumberValue(v);
            }
            case LINEAR_SCALE -> {
                int min = num(cfg.get("min"), 0).intValue();
                int max = num(cfg.get("max"), 10).intValue();
                Double v = in.numberValue();
                if (v == null || v != Math.rint(v) || v < min || v > max) return "Choose a value from " + min + " to " + max;
                a.setNumberValue(v);
            }
            case YES_NO -> {
                if (in.booleanValue() == null) return "Choose yes or no";
                a.setBooleanValue(in.booleanValue());
            }
            case SINGLE_CHOICE, DROPDOWN, MULTIPLE_CHOICE -> {
                return fillChoice(q, cfg, in, a, text);
            }
        }
        return null;
    }

    private String fillChoice(Question q, Map<String, Object> cfg, AnswerInput in, Answer a, String text) {
        boolean multiple = q.getType() == QuestionType.MULTIPLE_CHOICE;
        boolean allowOther = Boolean.TRUE.equals(cfg.get("allowOther"));
        Map<Long, QuestionOption> valid = new HashMap<>();
        q.getOptions().forEach(o -> valid.put(o.getId(), o));
        Set<Long> ids = new LinkedHashSet<>(in.optionIds() == null ? List.of() : in.optionIds());
        for (Long id : ids) {
            if (!valid.containsKey(id)) return "Choose one of the listed options";
        }
        boolean hasOther = allowOther && text != null && !text.isEmpty();
        if (!multiple) {
            if (ids.size() > 1) return "Choose only one option";
            if (ids.isEmpty() && !hasOther) return "Choose an option";
            if (!ids.isEmpty()) hasOther = false;
        }
        int selected = ids.size() + (hasOther ? 1 : 0);
        if (selected == 0) return "Choose at least one option";
        if (multiple) {
            if (cfg.get("minSelections") != null && selected < num(cfg.get("minSelections"), 0).intValue()) {
                return "Choose at least " + cfg.get("minSelections") + " options";
            }
            if (cfg.get("maxSelections") != null && selected > num(cfg.get("maxSelections"), 0).intValue()) {
                return "Choose at most " + cfg.get("maxSelections") + " options";
            }
        }
        if (hasOther) {
            if (text.length() > 500) return "\"Other\" answer is too long";
            a.setTextValue(text);
        }
        ids.forEach(id -> a.getSelectedOptions().add(valid.get(id)));
        return null;
    }

    private static Number num(Object o, Number def) {
        return o instanceof Number n ? n : def;
    }

    private String hashIp(String ip) {
        if (ip == null) return null;
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest((props.ipSalt() + ip).getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(d);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    // ---------------------------------------------------------------- owner side

    @Transactional(readOnly = true)
    public Page<ResponseDto> list(Long surveyId, User user, Pageable pageable) {
        surveyService.findOwned(surveyId, user);
        return responses.findBySurveyIdOrderBySubmittedAtDesc(surveyId, pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public ResponseDto get(Long surveyId, Long responseId, User user) {
        surveyService.findOwned(surveyId, user);
        return toDto(find(surveyId, responseId));
    }

    @Transactional
    public void delete(Long surveyId, Long responseId, User user) {
        surveyService.findOwned(surveyId, user);
        find(surveyId, responseId);
        responses.hardDelete(responseId);
    }

    @Transactional
    public void deleteAll(Long surveyId, User user) {
        surveyService.findOwned(surveyId, user);
        responses.hardDeleteAllBySurvey(surveyId);
    }

    private Response find(Long surveyId, Long responseId) {
        Response r = responses.findById(responseId).orElseThrow(() -> new ResourceNotFoundException("Response not found"));
        if (!r.getSurvey().getId().equals(surveyId)) throw new ResourceNotFoundException("Response not found");
        return r;
    }

    public ResponseDto toDto(Response r) {
        Map<Long, Answer> byQuestion = new HashMap<>();
        r.getAnswers().forEach(a -> byQuestion.put(a.getQuestion().getId(), a));
        List<AnswerView> views = new ArrayList<>();
        for (Question q : r.getSurvey().getQuestions()) {
            Answer a = byQuestion.get(q.getId());
            views.add(new AnswerView(q.getId(), q.getText(), q.getType(), a == null ? null : display(a)));
        }
        return new ResponseDto(r.getId(), respondentName(r), r.getSubmittedAt(), r.getDurationSeconds(), views);
    }

    public static String respondentName(Response r) {
        return r.getRespondent() == null ? "Anonymous" : r.getRespondent().getName() + " <" + r.getRespondent().getEmail() + ">";
    }

    /** Human readable form of an answer; used by the response view and the CSV export. */
    public static String display(Answer a) {
        List<String> parts = new ArrayList<>();
        a.getSelectedOptions().stream().sorted(Comparator.comparingInt(QuestionOption::getOrderIndex))
            .forEach(o -> parts.add(o.getLabel()));
        if (a.getQuestion().getType().hasOptions()) {
            if (a.getTextValue() != null) parts.add("Other: " + a.getTextValue());
            return String.join("; ", parts);
        }
        if (a.getBooleanValue() != null) return a.getBooleanValue() ? "Yes" : "No";
        if (a.getNumberValue() != null) {
            double v = a.getNumberValue();
            return v == Math.rint(v) ? String.valueOf((long) v) : String.valueOf(v);
        }
        return a.getTextValue() == null ? "" : a.getTextValue();
    }
}
