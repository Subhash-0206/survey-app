package com.surveyapp.response;

import com.surveyapp.response.ResponseDtos.SubmitRequest;
import com.surveyapp.response.ResponseDtos.SubmitResult;
import com.surveyapp.survey.SurveyDtos.PublicSurveyDto;
import com.surveyapp.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Endpoints used by respondents. Authentication is optional. */
@RestController
@RequestMapping("/api/v1/public/surveys")
@RequiredArgsConstructor
public class PublicSurveyController {
    private final ResponseService service;

    @GetMapping("/{slug}")
    public PublicSurveyDto get(@PathVariable String slug) {
        return service.getPublic(slug);
    }

    @PostMapping("/{slug}/responses")
    @ResponseStatus(HttpStatus.CREATED)
    public SubmitResult submit(@PathVariable String slug, @Valid @RequestBody SubmitRequest req,
                               @AuthenticationPrincipal User user, HttpServletRequest http) {
        return service.submit(slug, req, user, http.getRemoteAddr());
    }
}
