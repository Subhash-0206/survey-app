package com.surveyapp.response;

import com.surveyapp.survey.Question;
import com.surveyapp.survey.QuestionOption;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "answers")
@Getter
@Setter
@NoArgsConstructor
public class Answer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "response_id")
    private Response response;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id")
    private Question question;

    /** Free text, e-mail, ISO date, or the "Other" text of a choice question. */
    @Column(length = 10000)
    private String textValue;

    /** Number, rating and scale answers. */
    private Double numberValue;

    private Boolean booleanValue;

    @ManyToMany
    @JoinTable(name = "answer_options",
        joinColumns = @JoinColumn(name = "answer_id"),
        inverseJoinColumns = @JoinColumn(name = "option_id"))
    private Set<QuestionOption> selectedOptions = new LinkedHashSet<>();
}
