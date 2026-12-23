package com.surveyapp.survey;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface SurveyRepository extends JpaRepository<Survey, Long>, JpaSpecificationExecutor<Survey> {
    Optional<Survey> findByPublicSlug(String slug);

    boolean existsByPublicSlug(String slug);

    @Query("select s from Survey s where s.template = true and (s.owner is null or s.owner.id = :uid) order by s.title")
    List<Survey> findTemplatesFor(@Param("uid") Long uid);

    @Modifying
    @Query("update Survey s set s.viewCount = s.viewCount + 1 where s.id = :id")
    void incrementViews(@Param("id") Long id);

    @Modifying
    @Query("update Survey s set s.status = :closed where s.status = :published and s.endsAt is not null and s.endsAt < :now")
    int closeExpired(@Param("closed") SurveyStatus closed, @Param("published") SurveyStatus published,
                     @Param("now") Instant now);

    @Modifying
    @Query("delete from Survey s where s.id = :id")
    void hardDelete(@Param("id") Long id);

    long countByTemplateFalse();
}
