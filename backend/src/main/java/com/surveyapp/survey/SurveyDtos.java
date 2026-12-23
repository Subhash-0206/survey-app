package com.surveyapp.survey;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class SurveyDtos {
    private SurveyDtos() {}

    // ---- requests
    public record SurveyRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String description,
        Long categoryId,
        Set<@Size(max = 50) String> tags,
        @Size(max = 1000) String coverImageUrl,
        Instant startsAt,
        Instant endsAt,
        Boolean allowAnonymous,
        Boolean oneResponsePerUser,
        Boolean showProgressBar,
        Boolean shuffleQuestions,
        @Min(1) Integer responseLimit,
        @Size(max = 1000) String thankYouMessage) {}

    public record OptionInput(Long id, @NotBlank @Size(max = 500) String label) {}

    public record QuestionRequest(
        @NotBlank @Size(max = 1000) String text,
        @Size(max = 2000) String description,
        @NotNull QuestionType type,
        boolean required,
        Long sectionId,
        Map<String, Object> config,
        @Valid List<OptionInput> options) {}

    public record ReorderRequest(@NotNull List<Long> ids) {}

    public record SectionRequest(@NotBlank @Size(max = 200) String title, @Size(max = 1000) String description) {}

    // ---- responses
    public record OptionDto(Long id, String label, String value, int orderIndex) {}

    public record QuestionDto(Long id, Long sectionId, String text, String description, QuestionType type,
                              boolean required, int orderIndex, Map<String, Object> config,
                              List<OptionDto> options) {}

    public record SectionDto(Long id, String title, String description, int orderIndex) {}

    public record SurveyDto(
        Long id, String title, String description, Long categoryId, String categoryName, Set<String> tags,
        String coverImageUrl, SurveyStatus status, String publicSlug, Instant startsAt, Instant endsAt,
        boolean allowAnonymous, boolean oneResponsePerUser, boolean showProgressBar, boolean shuffleQuestions,
        Integer responseLimit, String thankYouMessage, boolean template, long responseCount, long viewCount,
        List<SectionDto> sections, List<QuestionDto> questions, Instant createdAt, Instant updatedAt) {}

    public record SurveySummaryDto(Long id, String title, SurveyStatus status, String categoryName,
                                   Set<String> tags, String publicSlug, long responseCount, Instant endsAt,
                                   Instant createdAt, Instant updatedAt) {}

    public record TemplateDto(Long id, String title, String description, String categoryName, int questionCount,
                              boolean system) {}

    public record PublicSurveyDto(
        String slug, String title, String description, String coverImageUrl, boolean showProgressBar,
        boolean shuffleQuestions, boolean allowAnonymous, boolean oneResponsePerUser, String thankYouMessage,
        List<SectionDto> sections, List<QuestionDto> questions) {}
}
