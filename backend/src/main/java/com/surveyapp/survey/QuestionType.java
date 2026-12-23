package com.surveyapp.survey;

public enum QuestionType {
    SHORT_TEXT, LONG_TEXT, SINGLE_CHOICE, MULTIPLE_CHOICE, DROPDOWN,
    RATING, LINEAR_SCALE, YES_NO, DATE, NUMBER, EMAIL;

    public boolean hasOptions() {
        return this == SINGLE_CHOICE || this == MULTIPLE_CHOICE || this == DROPDOWN;
    }
}
