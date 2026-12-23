package com.surveyapp.template;

import com.surveyapp.survey.SurveyDtos.SurveyDto;
import com.surveyapp.survey.SurveyDtos.TemplateDto;
import com.surveyapp.survey.SurveyService;
import com.surveyapp.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/templates")
@RequiredArgsConstructor
public class TemplateController {
    private final SurveyService service;

    @GetMapping
    public List<TemplateDto> list(@AuthenticationPrincipal User user) {
        return service.templates(user);
    }

    @PostMapping("/{id}/use")
    @ResponseStatus(HttpStatus.CREATED)
    public SurveyDto use(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.useTemplate(id, user);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal User user, @PathVariable Long id) {
        service.deleteTemplate(id, user);
        return ResponseEntity.noContent().build();
    }
}
