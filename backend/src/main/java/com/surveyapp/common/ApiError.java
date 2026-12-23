package com.surveyapp.common;

import java.time.Instant;
import java.util.List;

public record ApiError(Instant timestamp, int status, String error, String message, String path,
                       List<FieldErr> fieldErrors) {
    public record FieldErr(String field, String message) {}
}
