package com.surveyapp.response;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface AnswerRepository extends JpaRepository<Answer, Long> {

    @Query("select count(a) from Answer a where a.question.id = :qid and a.response.submittedAt >= :from and a.response.submittedAt < :to")
    long countAnswered(@Param("qid") Long qid, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select o.id, count(a) from Answer a join a.selectedOptions o where a.question.id = :qid "
        + "and a.response.submittedAt >= :from and a.response.submittedAt < :to group by o.id")
    List<Object[]> optionCounts(@Param("qid") Long qid, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select a.numberValue, count(a) from Answer a where a.question.id = :qid and a.numberValue is not null "
        + "and a.response.submittedAt >= :from and a.response.submittedAt < :to group by a.numberValue order by a.numberValue")
    List<Object[]> numberDistribution(@Param("qid") Long qid, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select a.booleanValue, count(a) from Answer a where a.question.id = :qid and a.booleanValue is not null "
        + "and a.response.submittedAt >= :from and a.response.submittedAt < :to group by a.booleanValue")
    List<Object[]> booleanCounts(@Param("qid") Long qid, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select a.textValue from Answer a where a.question.id = :qid and a.textValue is not null "
        + "and lower(a.textValue) like :search and a.response.submittedAt >= :from and a.response.submittedAt < :to "
        + "order by a.response.submittedAt desc")
    Page<String> texts(@Param("qid") Long qid, @Param("search") String search, @Param("from") Instant from,
                       @Param("to") Instant to, Pageable pageable);
}
