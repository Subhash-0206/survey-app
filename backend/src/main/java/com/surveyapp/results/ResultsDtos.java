package com.surveyapp.results;

import com.surveyapp.survey.QuestionType;

import java.time.LocalDate;
import java.util.List;

public final class ResultsDtos {
    private ResultsDtos() {}

    public record DayCount(LocalDate date, long count) {}

    public record SummaryDto(long totalResponses, long viewCount, Double completionRate, Double avgDurationSeconds,
                             List<DayCount> responsesOverTime) {}

    public record LabelCount(String label, long count) {}

    public record ValueCount(double value, long count) {}

    public record QuestionResultDto(Long questionId, String text, QuestionType type, long answered,
                                    List<LabelCount> counts, List<ValueCount> distribution, Double average,
                                    Double nps, List<String> texts, long totalTexts, int page) {}
}
