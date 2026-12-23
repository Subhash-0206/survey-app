package com.surveyapp.admin;

import com.surveyapp.common.BusinessRuleException;
import com.surveyapp.common.ResourceNotFoundException;
import com.surveyapp.response.ResponseRepository;
import com.surveyapp.survey.SurveyDtos.SurveySummaryDto;
import com.surveyapp.survey.SurveyRepository;
import com.surveyapp.survey.SurveyService;
import com.surveyapp.survey.SurveyStatus;
import com.surveyapp.user.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {
    private final UserRepository users;
    private final SurveyRepository surveys;
    private final ResponseRepository responses;
    private final SurveyService surveyService;

    public record StatsDto(long users, long surveys, long responses) {}

    public record UpdateUser(Role role, Boolean enabled) {}

    @GetMapping("/users")
    public Page<UserDto> users(@RequestParam(required = false) String q,
                               @RequestParam(defaultValue = "0") int page,
                               @RequestParam(defaultValue = "20") int size) {
        Pageable p = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("createdAt").descending());
        String like = "%" + (q == null ? "" : q.trim().toLowerCase()) + "%";
        return users.search(like, p).map(UserDto::of);
    }

    @PutMapping("/users/{id}")
    @Transactional
    public UserDto updateUser(@AuthenticationPrincipal User me, @PathVariable Long id, @Valid @RequestBody UpdateUser req) {
        User u = users.findById(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (u.getId().equals(me.getId()) && ((req.role() != null && req.role() != Role.ADMIN)
            || Boolean.FALSE.equals(req.enabled()))) {
            throw new BusinessRuleException("You cannot demote or disable your own account");
        }
        if (req.role() != null) u.setRole(req.role());
        if (req.enabled() != null) u.setEnabled(req.enabled());
        return UserDto.of(u);
    }

    @GetMapping("/stats")
    public StatsDto stats() {
        return new StatsDto(users.count(), surveys.countByTemplateFalse(), responses.count());
    }

    @GetMapping("/surveys")
    public Page<SurveySummaryDto> allSurveys(@RequestParam(required = false) SurveyStatus status,
                                             @RequestParam(required = false) String q,
                                             @PageableDefault(size = 20) Pageable pageable) {
        return surveyService.list(null, status, null, q, pageable);
    }
}
