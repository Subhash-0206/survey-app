package com.surveyapp.response;

import com.surveyapp.survey.QuestionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class ResponseDtos {
    private ResponseDtos() {}

    public record AnswerInput(Long questionId, @Size(max = 10000) String textValue, Double numberValue,
                              Boolean booleanValue, List<Long> optionIds) {}

    public record SubmitRequest(@Size(max = 100) String respondentToken, Instant startedAt,
                                @NotNull @Valid List<AnswerInput> answers) {}

    public record SubmitResult(String thankYouMessage) {}

    public record AnswerView(Long questionId, String questionText, QuestionType type, String display) {}

    public record ResponseDto(Long id, String respondent, Instant submittedAt, Long durationSeconds,
                              List<AnswerView> answers) {}
}
