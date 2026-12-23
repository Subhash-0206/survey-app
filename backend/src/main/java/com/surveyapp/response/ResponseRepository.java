package com.surveyapp.response;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface ResponseRepository extends JpaRepository<Response, Long> {
    long countBySurveyId(Long surveyId);

    boolean existsBySurveyIdAndRespondentId(Long surveyId, Long respondentId);

    boolean existsBySurveyIdAndRespondentToken(Long surveyId, String token);

    Page<Response> findBySurveyIdOrderBySubmittedAtDesc(Long surveyId, Pageable pageable);

    @Query("select r from Response r where r.survey.id = :sid and r.submittedAt >= :from and r.submittedAt < :to order by r.submittedAt asc, r.id asc")
    Page<Response> findRange(@Param("sid") Long sid, @Param("from") Instant from, @Param("to") Instant to,
                             Pageable pageable);

    @Query("select r.survey.id, count(r) from Response r where r.survey.id in :ids group by r.survey.id")
    List<Object[]> countBySurveyIds(@Param("ids") Collection<Long> ids);

    @Query("select count(r) from Response r where r.survey.id = :sid and r.submittedAt >= :from and r.submittedAt < :to")
    long countInRange(@Param("sid") Long sid, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select avg(r.durationSeconds) from Response r where r.survey.id = :sid and r.submittedAt >= :from and r.submittedAt < :to")
    Double avgDuration(@Param("sid") Long sid, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select cast(r.submittedAt as LocalDate), count(r) from Response r where r.survey.id = :sid "
        + "and r.submittedAt >= :from and r.submittedAt < :to group by cast(r.submittedAt as LocalDate) "
        + "order by cast(r.submittedAt as LocalDate)")
    List<Object[]> countPerDay(@Param("sid") Long sid, @Param("from") Instant from, @Param("to") Instant to);

    @Modifying
    @Query("delete from Response r where r.id = :id")
    void hardDelete(@Param("id") Long id);

    @Modifying
    @Query("delete from Response r where r.survey.id = :sid")
    void hardDeleteAllBySurvey(@Param("sid") Long sid);
}
