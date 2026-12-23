package com.surveyapp.survey;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.surveyapp.survey.SurveyDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/** Entity to DTO mapping. Call inside a transaction (lazy collections are read). */
@Component
@RequiredArgsConstructor
public class SurveyMapper {
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};
    private final ObjectMapper om;

    public Map<String, Object> parseConfig(String json) {
        if (json == null || json.isBlank()) return new LinkedHashMap<>();
        try {
            return om.readValue(json, MAP_TYPE);
        } catch (JsonProcessingException e) {
            return new LinkedHashMap<>();
        }
    }

    public String writeConfig(Map<String, Object> config) {
        try {
            return om.writeValueAsString(config == null ? Map.of() : config);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Invalid question config", e);
        }
    }

    public QuestionDto toDto(Question q) {
        List<OptionDto> options = q.getOptions().stream()
            .map(o -> new OptionDto(o.getId(), o.getLabel(), o.getValue(), o.getOrderIndex())).toList();
        return new QuestionDto(q.getId(), q.getSection() == null ? null : q.getSection().getId(), q.getText(),
            q.getDescription(), q.getType(), q.isRequired(), q.getOrderIndex(), parseConfig(q.getConfig()), options);
    }

    public SectionDto toDto(Section s) {
        return new SectionDto(s.getId(), s.getTitle(), s.getDescription(), s.getOrderIndex());
    }

    public SurveyDto toDto(Survey s, long responseCount) {
        return new SurveyDto(s.getId(), s.getTitle(), s.getDescription(),
            s.getCategory() == null ? null : s.getCategory().getId(),
            s.getCategory() == null ? null : s.getCategory().getName(),
            new LinkedHashSet<>(s.getTags()), s.getCoverImageUrl(), s.getStatus(), s.getPublicSlug(),
            s.getStartsAt(), s.getEndsAt(), s.isAllowAnonymous(), s.isOneResponsePerUser(), s.isShowProgressBar(),
            s.isShuffleQuestions(), s.getResponseLimit(), s.getThankYouMessage(), s.isTemplate(), responseCount,
            s.getViewCount(), s.getSections().stream().map(this::toDto).toList(),
            s.getQuestions().stream().map(this::toDto).toList(), s.getCreatedAt(), s.getUpdatedAt());
    }

    public PublicSurveyDto toPublic(Survey s) {
        return new PublicSurveyDto(s.getPublicSlug(), s.getTitle(), s.getDescription(), s.getCoverImageUrl(),
            s.isShowProgressBar(), s.isShuffleQuestions(), s.isAllowAnonymous(), s.isOneResponsePerUser(),
            s.getThankYouMessage(), s.getSections().stream().map(this::toDto).toList(),
            s.getQuestions().stream().map(this::toDto).toList());
    }
}
