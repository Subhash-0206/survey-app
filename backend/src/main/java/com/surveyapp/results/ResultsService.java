package com.surveyapp.results;

import com.surveyapp.common.ResourceNotFoundException;
import com.surveyapp.response.*;
import com.surveyapp.results.ResultsDtos.*;
import com.surveyapp.survey.*;
import com.surveyapp.user.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.UncheckedIOException;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Service
public class ResultsService {
    private static final Instant MIN = Instant.EPOCH;
    private static final Instant MAX = Instant.parse("2200-01-01T00:00:00Z");

    private final SurveyService surveyService;
    private final ResponseRepository responses;
    private final AnswerRepository answers;
    private final SurveyMapper mapper;
    private final TransactionTemplate tx;

    @PersistenceContext
    private EntityManager em;

    public ResultsService(SurveyService surveyService, ResponseRepository responses, AnswerRepository answers,
                          SurveyMapper mapper, PlatformTransactionManager tm) {
        this.surveyService = surveyService;
        this.responses = responses;
        this.answers = answers;
        this.mapper = mapper;
        this.tx = new TransactionTemplate(tm);
    }

    private static Instant from(LocalDate d) {
        return d == null ? MIN : d.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    private static Instant to(LocalDate d) {
        return d == null ? MAX : d.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    // ---------------------------------------------------------------- summary

    @Transactional(readOnly = true)
    public SummaryDto summary(Long surveyId, User user, LocalDate fromDate, LocalDate toDate) {
        Survey s = surveyService.findOwned(surveyId, user);
        Instant f = from(fromDate), t = to(toDate);
        long total = responses.countInRange(surveyId, f, t);
        Double avg = responses.avgDuration(surveyId, f, t);
        List<DayCount> perDay = new ArrayList<>();
        for (Object[] row : responses.countPerDay(surveyId, f, t)) {
            perDay.add(new DayCount(toLocalDate(row[0]), (Long) row[1]));
        }
        long allTime = responses.countBySurveyId(surveyId);
        Double completion = s.getViewCount() > 0 ? Math.min(100.0, allTime * 100.0 / s.getViewCount()) : null;
        return new SummaryDto(total, s.getViewCount(), completion, avg, perDay);
    }

    private static LocalDate toLocalDate(Object o) {
        if (o instanceof LocalDate d) return d;
        if (o instanceof java.sql.Date d) return d.toLocalDate();
        return LocalDate.parse(String.valueOf(o).substring(0, 10));
    }

    // ---------------------------------------------------------------- per question

    @Transactional(readOnly = true)
    public QuestionResultDto question(Long surveyId, Long questionId, User user, LocalDate fromDate,
                                      LocalDate toDate, String search, int page, int size) {
        Survey s = surveyService.findOwned(surveyId, user);
        Question q = s.getQuestions().stream().filter(x -> x.getId().equals(questionId)).findFirst()
            .orElseThrow(() -> new ResourceNotFoundException("Question not found"));
        Instant f = from(fromDate), t = to(toDate);
        Map<String, Object> cfg = mapper.parseConfig(q.getConfig());
        long answered = answers.countAnswered(questionId, f, t);

        List<LabelCount> counts = null;
        List<ValueCount> distribution = null;
        Double average = null, nps = null;
        boolean textual = false;

        switch (q.getType()) {
            case SINGLE_CHOICE, MULTIPLE_CHOICE, DROPDOWN -> {
                Map<Long, Long> byOption = new HashMap<>();
                for (Object[] r : answers.optionCounts(questionId, f, t)) byOption.put((Long) r[0], (Long) r[1]);
                counts = q.getOptions().stream()
                    .map(o -> new LabelCount(o.getLabel(), byOption.getOrDefault(o.getId(), 0L))).toList();
                textual = Boolean.TRUE.equals(cfg.get("allowOther"));
            }
            case YES_NO -> {
                long yes = 0, no = 0;
                for (Object[] r : answers.booleanCounts(questionId, f, t)) {
                    if (Boolean.TRUE.equals(r[0])) yes = (Long) r[1];
                    else no = (Long) r[1];
                }
                counts = List.of(new LabelCount("Yes", yes), new LabelCount("No", no));
            }
            case RATING, LINEAR_SCALE, NUMBER -> {
                Map<Double, Long> dist = new TreeMap<>();
                double sum = 0;
                long n = 0;
                for (Object[] r : answers.numberDistribution(questionId, f, t)) {
                    double v = ((Number) r[0]).doubleValue();
                    long c = (Long) r[1];
                    dist.put(v, c);
                    sum += v * c;
                    n += c;
                }
                if (q.getType() != QuestionType.NUMBER) {
                    int min = q.getType() == QuestionType.RATING ? 1 : ((Number) cfg.getOrDefault("min", 0)).intValue();
                    int max = ((Number) cfg.getOrDefault("max", q.getType() == QuestionType.RATING ? 5 : 10)).intValue();
                    for (int v = min; v <= max; v++) dist.putIfAbsent((double) v, 0L);
                    dist = new TreeMap<>(dist);
                    if (q.getType() == QuestionType.LINEAR_SCALE && min == 0 && max == 10 && n > 0) {
                        long promoters = 0, detractors = 0;
                        for (var e : dist.entrySet()) {
                            if (e.getKey() >= 9) promoters += e.getValue();
                            else if (e.getKey() <= 6) detractors += e.getValue();
                        }
                        nps = (promoters - detractors) * 100.0 / n;
                    }
                }
                distribution = dist.entrySet().stream().limit(200).map(e -> new ValueCount(e.getKey(), e.getValue())).toList();
                average = n > 0 ? sum / n : null;
            }
            default -> textual = true;
        }

        List<String> texts = List.of();
        long totalTexts = 0;
        if (textual) {
            String like = "%" + (search == null ? "" : search.trim().toLowerCase()) + "%";
            Page<String> p = answers.texts(questionId, like, f, t,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
            texts = p.getContent();
            totalTexts = p.getTotalElements();
        }
        return new QuestionResultDto(q.getId(), q.getText(), q.getType(), answered, counts, distribution, average,
            nps, texts, totalTexts, Math.max(page, 0));
    }

    // ---------------------------------------------------------------- CSV export

    public StreamingResponseBody exportCsv(Long surveyId, User user, LocalDate fromDate, LocalDate toDate) {
        surveyService.findOwned(surveyId, user); // fail fast, before any header is written
        Instant f = from(fromDate), t = to(toDate);
        return (OutputStream out) -> tx.executeWithoutResult(status -> {
            try {
                writeCsv(surveyId, f, t, out);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        });
    }

    private void writeCsv(Long surveyId, Instant f, Instant t, OutputStream out) throws IOException {
        Survey s = em.find(Survey.class, surveyId);
        List<Question> questions = new ArrayList<>(s.getQuestions());
        Writer w = new OutputStreamWriter(out, StandardCharsets.UTF_8);
        w.write('﻿');
        List<String> header = new ArrayList<>(List.of("Response ID", "Submitted at (UTC)", "Respondent", "Duration (s)"));
        questions.forEach(q -> header.add(q.getText()));
        w.write(csvRow(header));

        int page = 0;
        Page<Response> batch;
        do {
            batch = responses.findRange(surveyId, f, t, PageRequest.of(page++, 500));
            for (Response r : batch) {
                Map<Long, Answer> byQ = new HashMap<>();
                r.getAnswers().forEach(a -> byQ.put(a.getQuestion().getId(), a));
                List<String> row = new ArrayList<>();
                row.add(String.valueOf(r.getId()));
                row.add(r.getSubmittedAt().toString());
                row.add(r.getRespondent() == null ? "Anonymous" : r.getRespondent().getEmail());
                row.add(r.getDurationSeconds() == null ? "" : String.valueOf(r.getDurationSeconds()));
                for (Question q : questions) {
                    Answer a = byQ.get(q.getId());
                    row.add(a == null ? "" : ResponseService.display(a));
                }
                w.write(csvRow(row));
            }
            w.flush();
            em.clear();
            if (batch.hasNext()) s = em.find(Survey.class, surveyId);
        } while (batch.hasNext());
        w.flush();
    }

    static String csvRow(List<String> cells) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(csvCell(cells.get(i)));
        }
        return sb.append("\r\n").toString();
    }

    static String csvCell(String v) {
        if (v == null) return "";
        // Neutralise spreadsheet formulas ("CSV injection").
        if (!v.isEmpty() && "=+-@\t\r".indexOf(v.charAt(0)) >= 0) v = "'" + v;
        if (v.contains(",") || v.contains("\"") || v.contains("\n") || v.contains("\r")) {
            return "\"" + v.replace("\"", "\"\"") + "\"";
        }
        return v;
    }
}
