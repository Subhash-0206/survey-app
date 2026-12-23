package com.surveyapp.survey;

import com.surveyapp.category.Category;
import com.surveyapp.category.CategoryRepository;
import com.surveyapp.common.BadRequestException;
import com.surveyapp.common.BusinessRuleException;
import com.surveyapp.common.ForbiddenException;
import com.surveyapp.common.ResourceNotFoundException;
import com.surveyapp.response.ResponseRepository;
import com.surveyapp.survey.SurveyDtos.*;
import com.surveyapp.user.User;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class SurveyService {
    private static final String SLUG_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SurveyRepository surveys;
    private final ResponseRepository responses;
    private final CategoryRepository categories;
    private final SurveyMapper mapper;

    // ---------------------------------------------------------------- access helpers

    public Survey findOwned(Long id, User user) {
        Survey s = surveys.findById(id).orElseThrow(() -> new ResourceNotFoundException("Survey not found"));
        if (!user.isAdmin() && (s.getOwner() == null || !s.getOwner().getId().equals(user.getId()))) {
            throw new ForbiddenException("You do not have access to this survey");
        }
        return s;
    }

    // ---------------------------------------------------------------- queries

    /** @param ownerId restrict to one owner; null means every non-template survey (admin use). */
    @Transactional(readOnly = true)
    public Page<SurveySummaryDto> list(Long ownerId, SurveyStatus status, Long categoryId, String q, Pageable pageable) {
        Sort.Order order = pageable.getSort().isSorted() ? pageable.getSort().iterator().next()
            : Sort.Order.desc("createdAt");
        boolean byCount = "responseCount".equals(order.getProperty());
        Set<String> allowed = Set.of("createdAt", "updatedAt", "title");
        Pageable effective;
        if (byCount) {
            effective = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());
        } else {
            String prop = allowed.contains(order.getProperty()) ? order.getProperty() : "createdAt";
            effective = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(),
                Sort.by(order.getDirection(), prop).and(Sort.by(Sort.Direction.DESC, "id")));
        }

        Specification<Survey> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.isFalse(root.get("template")));
            if (ownerId != null) p.add(cb.equal(root.get("owner").get("id"), ownerId));
            if (status != null) p.add(cb.equal(root.get("status"), status));
            if (categoryId != null) p.add(cb.equal(root.get("category").get("id"), categoryId));
            if (q != null && !q.isBlank()) {
                p.add(cb.like(cb.lower(root.get("title")), "%" + q.trim().toLowerCase() + "%"));
            }
            if (byCount && query.getResultType() != Long.class && query.getResultType() != long.class) {
                Subquery<Long> sub = query.subquery(Long.class);
                Root<com.surveyapp.response.Response> r = sub.from(com.surveyapp.response.Response.class);
                sub.select(cb.count(r)).where(cb.equal(r.get("survey"), root));
                query.orderBy(order.isAscending() ? cb.asc(sub) : cb.desc(sub), cb.desc(root.get("id")));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };

        Page<Survey> page = surveys.findAll(spec, effective);
        Map<Long, Long> counts = countsFor(page.getContent());
        return page.map(s -> new SurveySummaryDto(s.getId(), s.getTitle(), s.getStatus(),
            s.getCategory() == null ? null : s.getCategory().getName(), new LinkedHashSet<>(s.getTags()),
            s.getPublicSlug(), counts.getOrDefault(s.getId(), 0L), s.getEndsAt(), s.getCreatedAt(), s.getUpdatedAt()));
    }

    private Map<Long, Long> countsFor(List<Survey> list) {
        if (list.isEmpty()) return Map.of();
        Map<Long, Long> out = new HashMap<>();
        for (Object[] row : responses.countBySurveyIds(list.stream().map(Survey::getId).toList())) {
            out.put((Long) row[0], (Long) row[1]);
        }
        return out;
    }

    @Transactional(readOnly = true)
    public SurveyDto get(Long id, User user) {
        Survey s = findOwned(id, user);
        return mapper.toDto(s, responses.countBySurveyId(s.getId()));
    }

    // ---------------------------------------------------------------- create / update / delete

    @Transactional
    public SurveyDto create(User user, SurveyRequest req) {
        Survey s = new Survey();
        s.setOwner(user);
        s.setPublicSlug(newSlug());
        s.setStatus(SurveyStatus.DRAFT);
        s.setThankYouMessage("Thank you for completing this survey!");
        apply(s, req, 0);
        return mapper.toDto(surveys.save(s), 0);
    }

    @Transactional
    public SurveyDto update(Long id, User user, SurveyRequest req) {
        Survey s = findOwned(id, user);
        if (s.getStatus() == SurveyStatus.ARCHIVED) throw new BusinessRuleException("Archived surveys cannot be edited");
        long count = responses.countBySurveyId(id);
        apply(s, req, count);
        return mapper.toDto(s, count);
    }

    private void apply(Survey s, SurveyRequest r, long existingResponses) {
        if (r.startsAt() != null && r.endsAt() != null && !r.endsAt().isAfter(r.startsAt())) {
            throw new BadRequestException("End date must be after the start date");
        }
        if (r.responseLimit() != null && r.responseLimit() < existingResponses) {
            throw new BadRequestException("Response limit cannot be lower than the " + existingResponses
                + " responses already collected");
        }
        s.setTitle(r.title().trim());
        s.setDescription(blankToNull(r.description()));
        s.setCoverImageUrl(blankToNull(r.coverImageUrl()));
        s.setStartsAt(r.startsAt());
        s.setEndsAt(r.endsAt());
        s.setResponseLimit(r.responseLimit());
        if (r.thankYouMessage() != null) s.setThankYouMessage(blankToNull(r.thankYouMessage()));
        if (r.allowAnonymous() != null) s.setAllowAnonymous(r.allowAnonymous());
        if (r.oneResponsePerUser() != null) s.setOneResponsePerUser(r.oneResponsePerUser());
        if (r.showProgressBar() != null) s.setShowProgressBar(r.showProgressBar());
        if (r.shuffleQuestions() != null) s.setShuffleQuestions(r.shuffleQuestions());

        Category category = null;
        if (r.categoryId() != null) {
            category = categories.findById(r.categoryId()).orElseThrow(() -> new BadRequestException("Unknown category"));
        }
        s.setCategory(category);

        Set<String> tags = new LinkedHashSet<>();
        if (r.tags() != null) {
            for (String t : r.tags()) {
                if (t != null && !t.isBlank()) tags.add(t.trim().toLowerCase());
            }
        }
        if (tags.size() > 10) throw new BadRequestException("A survey can have at most 10 tags");
        s.getTags().clear();
        s.getTags().addAll(tags);
    }

    @Transactional
    public void delete(Long id, User user) {
        Survey s = findOwned(id, user);
        surveys.hardDelete(s.getId()); // child rows are removed by ON DELETE CASCADE
    }

    // ---------------------------------------------------------------- lifecycle

    @Transactional
    public SurveyDto publish(Long id, User user) {
        Survey s = findOwned(id, user);
        if (s.getStatus() == SurveyStatus.PUBLISHED) throw new BusinessRuleException("Survey is already published");
        if (s.getStatus() == SurveyStatus.ARCHIVED) throw new BusinessRuleException("Archived surveys cannot be published");
        if (s.getQuestions().isEmpty()) throw new BusinessRuleException("Add at least one question before publishing");
        if (s.getEndsAt() != null && !s.getEndsAt().isAfter(Instant.now())) {
            throw new BusinessRuleException("The end date is in the past. Update it before publishing.");
        }
        s.setStatus(SurveyStatus.PUBLISHED);
        return mapper.toDto(s, responses.countBySurveyId(id));
    }

    @Transactional
    public SurveyDto close(Long id, User user) {
        Survey s = findOwned(id, user);
        if (s.getStatus() != SurveyStatus.PUBLISHED) throw new BusinessRuleException("Only published surveys can be closed");
        s.setStatus(SurveyStatus.CLOSED);
        return mapper.toDto(s, responses.countBySurveyId(id));
    }

    @Transactional
    public SurveyDto archive(Long id, User user) {
        Survey s = findOwned(id, user);
        if (s.getStatus() == SurveyStatus.ARCHIVED) throw new BusinessRuleException("Survey is already archived");
        s.setStatus(SurveyStatus.ARCHIVED);
        return mapper.toDto(s, responses.countBySurveyId(id));
    }

    @Transactional
    public int closeExpired() {
        return surveys.closeExpired(SurveyStatus.CLOSED, SurveyStatus.PUBLISHED, Instant.now());
    }

    // ---------------------------------------------------------------- duplicate + templates

    @Transactional
    public SurveyDto duplicate(Long id, User user) {
        Survey src = findOwned(id, user);
        Survey copy = copy(src, user, src.getTitle() + " (copy)", false);
        return mapper.toDto(copy, 0);
    }

    @Transactional
    public TemplateDto saveAsTemplate(Long id, User user) {
        Survey src = findOwned(id, user);
        Survey copy = copy(src, user, src.getTitle(), true);
        return toTemplateDto(copy);
    }

    @Transactional(readOnly = true)
    public List<TemplateDto> templates(User user) {
        return surveys.findTemplatesFor(user.getId()).stream().map(this::toTemplateDto).toList();
    }

    @Transactional
    public SurveyDto useTemplate(Long templateId, User user) {
        Survey t = surveys.findById(templateId).filter(Survey::isTemplate)
            .orElseThrow(() -> new ResourceNotFoundException("Template not found"));
        if (t.getOwner() != null && !t.getOwner().getId().equals(user.getId()) && !user.isAdmin()) {
            throw new ForbiddenException("You do not have access to this template");
        }
        return mapper.toDto(copy(t, user, t.getTitle(), false), 0);
    }

    @Transactional
    public void deleteTemplate(Long templateId, User user) {
        Survey t = surveys.findById(templateId).filter(Survey::isTemplate)
            .orElseThrow(() -> new ResourceNotFoundException("Template not found"));
        boolean mine = t.getOwner() != null && t.getOwner().getId().equals(user.getId());
        if (!mine && !user.isAdmin()) throw new ForbiddenException("You cannot delete this template");
        surveys.hardDelete(t.getId());
    }

    private TemplateDto toTemplateDto(Survey s) {
        return new TemplateDto(s.getId(), s.getTitle(), s.getDescription(),
            s.getCategory() == null ? null : s.getCategory().getName(), s.getQuestions().size(), s.getOwner() == null);
    }

    /** Deep copy of survey structure (sections, questions, options, tags, settings). No responses. */
    Survey copy(Survey src, User owner, String title, boolean asTemplate) {
        Survey c = new Survey();
        c.setOwner(owner);
        c.setCategory(src.getCategory());
        c.setTitle(title.length() > 200 ? title.substring(0, 200) : title);
        c.setDescription(src.getDescription());
        c.setCoverImageUrl(src.getCoverImageUrl());
        c.setStatus(SurveyStatus.DRAFT);
        c.setPublicSlug(newSlug());
        c.setAllowAnonymous(src.isAllowAnonymous());
        c.setOneResponsePerUser(src.isOneResponsePerUser());
        c.setShowProgressBar(src.isShowProgressBar());
        c.setShuffleQuestions(src.isShuffleQuestions());
        c.setResponseLimit(asTemplate ? null : src.getResponseLimit());
        c.setThankYouMessage(src.getThankYouMessage());
        c.setTemplate(asTemplate);
        c.getTags().addAll(src.getTags());

        Map<Long, Section> sectionMap = new HashMap<>();
        for (Section s : src.getSections()) {
            Section ns = new Section();
            ns.setSurvey(c);
            ns.setTitle(s.getTitle());
            ns.setDescription(s.getDescription());
            ns.setOrderIndex(s.getOrderIndex());
            c.getSections().add(ns);
            sectionMap.put(s.getId(), ns);
        }
        for (Question q : src.getQuestions()) {
            Question nq = new Question();
            nq.setSurvey(c);
            nq.setSection(q.getSection() == null ? null : sectionMap.get(q.getSection().getId()));
            nq.setText(q.getText());
            nq.setDescription(q.getDescription());
            nq.setType(q.getType());
            nq.setRequired(q.isRequired());
            nq.setOrderIndex(q.getOrderIndex());
            nq.setConfig(q.getConfig());
            for (QuestionOption o : q.getOptions()) {
                QuestionOption no = new QuestionOption();
                no.setQuestion(nq);
                no.setLabel(o.getLabel());
                no.setValue(o.getValue());
                no.setOrderIndex(o.getOrderIndex());
                nq.getOptions().add(no);
            }
            c.getQuestions().add(nq);
        }
        return surveys.save(c);
    }

    public String newSlug() {
        String slug;
        do {
            StringBuilder sb = new StringBuilder(10);
            for (int i = 0; i < 10; i++) sb.append(SLUG_CHARS.charAt(RANDOM.nextInt(SLUG_CHARS.length())));
            slug = sb.toString();
        } while (surveys.existsByPublicSlug(slug));
        return slug;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
