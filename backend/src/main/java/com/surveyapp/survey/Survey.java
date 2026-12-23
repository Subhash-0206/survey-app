package com.surveyapp.survey;

import com.surveyapp.category.Category;
import com.surveyapp.common.Auditable;
import com.surveyapp.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(name = "surveys")
@Getter
@Setter
@NoArgsConstructor
public class Survey extends Auditable {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Null for system templates. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id")
    private User owner;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 4000)
    private String description;

    @Column(length = 1000)
    private String coverImageUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SurveyStatus status = SurveyStatus.DRAFT;

    @Column(nullable = false, unique = true, length = 32)
    private String publicSlug;

    private Instant startsAt;
    private Instant endsAt;

    @Column(nullable = false)
    private boolean allowAnonymous = true;

    @Column(nullable = false)
    private boolean oneResponsePerUser = true;

    @Column(nullable = false)
    private boolean showProgressBar = true;

    @Column(nullable = false)
    private boolean shuffleQuestions = false;

    private Integer responseLimit;

    @Column(length = 1000)
    private String thankYouMessage;

    @Column(name = "is_template", nullable = false)
    private boolean template = false;

    @Column(nullable = false)
    private long viewCount = 0;

    @ElementCollection
    @CollectionTable(name = "survey_tags", joinColumns = @JoinColumn(name = "survey_id"))
    @Column(name = "tag", length = 50)
    private Set<String> tags = new LinkedHashSet<>();

    @OneToMany(mappedBy = "survey", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<Section> sections = new ArrayList<>();

    @OneToMany(mappedBy = "survey", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<Question> questions = new ArrayList<>();
}
