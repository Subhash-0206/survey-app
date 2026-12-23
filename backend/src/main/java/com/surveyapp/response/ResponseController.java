package com.surveyapp.response;

import com.surveyapp.response.ResponseDtos.ResponseDto;
import com.surveyapp.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/surveys/{surveyId}/responses")
@RequiredArgsConstructor
public class ResponseController {
    private final ResponseService service;

    @GetMapping
    public Page<ResponseDto> list(@AuthenticationPrincipal User user, @PathVariable Long surveyId,
                                  @RequestParam(defaultValue = "0") int page,
                                  @RequestParam(defaultValue = "20") int size) {
        return service.list(surveyId, user, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }

    @GetMapping("/{responseId}")
    public ResponseDto get(@AuthenticationPrincipal User user, @PathVariable Long surveyId,
                           @PathVariable Long responseId) {
        return service.get(surveyId, responseId, user);
    }

    @DeleteMapping("/{responseId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal User user, @PathVariable Long surveyId,
                                       @PathVariable Long responseId) {
        service.delete(surveyId, responseId, user);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> deleteAll(@AuthenticationPrincipal User user, @PathVariable Long surveyId) {
        service.deleteAll(surveyId, user);
        return ResponseEntity.noContent().build();
    }
}
