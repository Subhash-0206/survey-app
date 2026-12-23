package com.surveyapp.results;

import com.surveyapp.results.ResultsDtos.QuestionResultDto;
import com.surveyapp.results.ResultsDtos.SummaryDto;
import com.surveyapp.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/surveys/{surveyId}")
@RequiredArgsConstructor
public class ResultsController {
    private final ResultsService service;

    @GetMapping("/results/summary")
    public SummaryDto summary(@AuthenticationPrincipal User user, @PathVariable Long surveyId,
                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.summary(surveyId, user, from, to);
    }

    @GetMapping("/results/questions/{questionId}")
    public QuestionResultDto question(@AuthenticationPrincipal User user, @PathVariable Long surveyId,
                                      @PathVariable Long questionId,
                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                      @RequestParam(required = false) String search,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return service.question(surveyId, questionId, user, from, to, search, page, size);
    }

    @GetMapping("/responses/export")
    public ResponseEntity<StreamingResponseBody> export(@AuthenticationPrincipal User user, @PathVariable Long surveyId,
                                                        @RequestParam(defaultValue = "csv") String format,
                                                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        if (!"csv".equalsIgnoreCase(format)) {
            throw new com.surveyapp.common.BadRequestException("Only the csv format is supported");
        }
        StreamingResponseBody body = service.exportCsv(surveyId, user, from, to);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"survey-" + surveyId + "-responses.csv\"")
            .contentType(new MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8))
            .body(body);
    }
}
