package com.surveyapp.survey;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {
    List<Question> findBySurveyIdOrderByOrderIndexAsc(Long surveyId);

    @Query("select coalesce(max(q.orderIndex), -1) from Question q where q.survey.id = :sid")
    int maxOrderIndex(@Param("sid") Long surveyId);

    @Modifying
    @Query("update Question q set q.section = null where q.section.id = :sectionId")
    void clearSection(@Param("sectionId") Long sectionId);
}
