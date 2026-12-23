package com.surveyapp.common;

import java.util.List;

/** Carries per-field messages (field = "question-{id}" for survey answers). */
public class ValidationFailedException extends RuntimeException {
    private final transient List<ApiError.FieldErr> fieldErrors;

    public ValidationFailedException(List<ApiError.FieldErr> fieldErrors) {
        super("Validation failed");
        this.fieldErrors = fieldErrors;
    }

    public List<ApiError.FieldErr> getFieldErrors() {
        return fieldErrors;
    }
}
