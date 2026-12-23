package com.surveyapp.survey;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Closes published surveys once their end date has passed. */
@Component
@RequiredArgsConstructor
public class SurveyScheduler {
    private static final Logger log = LoggerFactory.getLogger(SurveyScheduler.class);
    private final SurveyService surveys;

    @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
    public void closeExpired() {
        int n = surveys.closeExpired();
        if (n > 0) log.info("Closed {} expired survey(s)", n);
    }
}
