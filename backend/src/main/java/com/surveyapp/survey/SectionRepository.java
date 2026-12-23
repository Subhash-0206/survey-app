package com.surveyapp.survey;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SectionRepository extends JpaRepository<Section, Long> {
    @Query("select coalesce(max(s.orderIndex), -1) from Section s where s.survey.id = :sid")
    int maxOrderIndex(@Param("sid") Long surveyId);
}
