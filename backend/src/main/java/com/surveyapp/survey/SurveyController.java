package com.surveyapp.survey;

import com.surveyapp.survey.SurveyDtos.*;
import com.surveyapp.user.User;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/surveys")
@RequiredArgsConstructor
public class SurveyController {
    private final SurveyService service;
    private final QuestionService questionService;

    @GetMapping
    public Page<SurveySummaryDto> list(@AuthenticationPrincipal User user,
                                       @RequestParam(required = false) SurveyStatus status,
                                       @RequestParam(required = false) Long category,
                                       @RequestParam(required = false) String q,
                                       @PageableDefault(size = 20) Pageable pageable) {
        return service.list(user.getId(), status, category, q, cap(pageable));
    }

    static Pageable cap(Pageable p) {
        return p.getPageSize() <= 100 ? p
            : org.springframework.data.domain.PageRequest.of(p.getPageNumber(), 100, p.getSort());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SurveyDto create(@AuthenticationPrincipal User user, @Valid @RequestBody SurveyRequest req) {
        return service.create(user, req);
    }

    @GetMapping("/{id}")
    public SurveyDto get(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.get(id, user);
    }

    @PutMapping("/{id}")
    public SurveyDto update(@AuthenticationPrincipal User user, @PathVariable Long id,
                            @Valid @RequestBody SurveyRequest req) {
        return service.update(id, user, req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal User user, @PathVariable Long id) {
        service.delete(id, user);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public SurveyDto duplicate(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.duplicate(id, user);
    }

    @PostMapping("/{id}/publish")
    public SurveyDto publish(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.publish(id, user);
    }

    @PostMapping("/{id}/close")
    public SurveyDto close(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.close(id, user);
    }

    @PostMapping("/{id}/archive")
    public SurveyDto archive(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.archive(id, user);
    }

    @PostMapping("/{id}/save-as-template")
    @ResponseStatus(HttpStatus.CREATED)
    public TemplateDto saveAsTemplate(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return service.saveAsTemplate(id, user);
    }

    // ---- questions

    @PostMapping("/{id}/questions")
    @ResponseStatus(HttpStatus.CREATED)
    public QuestionDto addQuestion(@AuthenticationPrincipal User user, @PathVariable Long id,
                                   @Valid @RequestBody QuestionRequest req) {
        return questionService.add(id, user, req);
    }

    @PutMapping("/{id}/questions/{qid}")
    public QuestionDto updateQuestion(@AuthenticationPrincipal User user, @PathVariable Long id,
                                      @PathVariable Long qid, @Valid @RequestBody QuestionRequest req) {
        return questionService.update(id, qid, user, req);
    }

    @DeleteMapping("/{id}/questions/{qid}")
    public ResponseEntity<Void> deleteQuestion(@AuthenticationPrincipal User user, @PathVariable Long id,
                                               @PathVariable Long qid) {
        questionService.delete(id, qid, user);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/questions/order")
    public List<QuestionDto> reorder(@AuthenticationPrincipal User user, @PathVariable Long id,
                                     @Valid @RequestBody ReorderRequest req) {
        return questionService.reorder(id, user, req.ids());
    }

    // ---- sections

    @PostMapping("/{id}/sections")
    @ResponseStatus(HttpStatus.CREATED)
    public SectionDto addSection(@AuthenticationPrincipal User user, @PathVariable Long id,
                                 @Valid @RequestBody SectionRequest req) {
        return questionService.addSection(id, user, req);
    }

    @PutMapping("/{id}/sections/{sid}")
    public SectionDto updateSection(@AuthenticationPrincipal User user, @PathVariable Long id,
                                    @PathVariable Long sid, @Valid @RequestBody SectionRequest req) {
        return questionService.updateSection(id, sid, user, req);
    }

    @DeleteMapping("/{id}/sections/{sid}")
    public ResponseEntity<Void> deleteSection(@AuthenticationPrincipal User user, @PathVariable Long id,
                                              @PathVariable Long sid) {
        questionService.deleteSection(id, sid, user);
        return ResponseEntity.noContent().build();
    }
}
