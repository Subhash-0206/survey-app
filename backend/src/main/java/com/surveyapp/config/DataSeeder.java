package com.surveyapp.config;

import com.surveyapp.category.Category;
import com.surveyapp.category.CategoryRepository;
import com.surveyapp.survey.*;
import com.surveyapp.user.Role;
import com.surveyapp.user.User;
import com.surveyapp.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Seeds categories, the admin account and the system survey templates on first start. */
@Component
@RequiredArgsConstructor
public class DataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final CategoryRepository categories;
    private final UserRepository users;
    private final SurveyRepository surveys;
    private final SurveyService surveyService;
    private final SurveyMapper mapper;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (categories.count() == 0) {
            List.of(new Category("Education", "Courses, schools and training"),
                new Category("Health", "Wellbeing and healthcare"),
                new Category("Product Feedback", "Customer and product research"),
                new Category("Events", "Conferences, meetups and parties"),
                new Category("HR", "Employee surveys"),
                new Category("Market Research", "Market and audience research"),
                new Category("Community", "Clubs, neighbourhoods and non-profits"),
                new Category("Other", "Anything else")).forEach(categories::save);
        }
        String adminEmail = props.admin().email().toLowerCase();
        if (!users.existsByEmailIgnoreCase(adminEmail)) {
            User admin = new User();
            admin.setName("Administrator");
            admin.setEmail(adminEmail);
            admin.setPasswordHash(encoder.encode(props.admin().password()));
            admin.setRole(Role.ADMIN);
            users.save(admin);
            log.warn("Created admin account {} - change its password after the first login", adminEmail);
        }
        if (surveys.findTemplatesFor(-1L).isEmpty()) seedTemplates();
    }

    private Category cat(String name) {
        return categories.findAll().stream().filter(c -> c.getName().equals(name)).findFirst().orElse(null);
    }

    private Survey tpl(String title, String desc, String category, String thanks) {
        Survey s = new Survey();
        s.setTitle(title);
        s.setDescription(desc);
        s.setCategory(cat(category));
        s.setTemplate(true);
        s.setPublicSlug(surveyService.newSlug());
        s.setThankYouMessage(thanks);
        return s;
    }

    private void q(Survey s, QuestionType type, String text, boolean required, Map<String, Object> cfg, String... options) {
        Question q = new Question();
        q.setSurvey(s);
        q.setType(type);
        q.setText(text);
        q.setRequired(required);
        q.setOrderIndex(s.getQuestions().size());
        q.setConfig(mapper.writeConfig(cfg));
        int i = 0;
        for (String label : options) {
            QuestionOption o = new QuestionOption();
            o.setQuestion(q);
            o.setLabel(label);
            o.setValue(label);
            o.setOrderIndex(i++);
            q.getOptions().add(o);
        }
        s.getQuestions().add(q);
    }

    private static Map<String, Object> cfg(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    private void seedTemplates() {
        Survey a = tpl("Customer Satisfaction", "Find out how happy your customers are and what to improve.",
            "Product Feedback", "Thanks for helping us improve!");
        q(a, QuestionType.RATING, "How satisfied are you with our product or service overall?", true, cfg("max", 5));
        q(a, QuestionType.LINEAR_SCALE, "How likely are you to recommend us to a friend or colleague?", true,
            cfg("min", 0, "max", 10, "minLabel", "Not likely", "maxLabel", "Very likely"));
        q(a, QuestionType.SINGLE_CHOICE, "How often do you use our product?", false, cfg("allowOther", false),
            "Daily", "Weekly", "Monthly", "Rarely");
        q(a, QuestionType.MULTIPLE_CHOICE, "Which of these do you value most?", false, cfg("allowOther", true),
            "Quality", "Price", "Support", "Ease of use", "Features");
        q(a, QuestionType.LONG_TEXT, "What could we do better?", false, cfg("maxLength", 2000));

        Survey b = tpl("Employee Engagement", "Understand how engaged and supported your team feels.", "HR",
            "Thank you. Your feedback is anonymous and valued.");
        q(b, QuestionType.LINEAR_SCALE, "I would recommend this company as a great place to work.", true,
            cfg("min", 1, "max", 5, "minLabel", "Strongly disagree", "maxLabel", "Strongly agree"));
        q(b, QuestionType.YES_NO, "Do you feel your work is valued?", true, cfg());
        q(b, QuestionType.RATING, "How supported do you feel by your manager?", true, cfg("max", 5));
        q(b, QuestionType.DROPDOWN, "Which department are you in?", false, cfg(),
            "Engineering", "Sales", "Marketing", "Operations", "Other");
        q(b, QuestionType.LONG_TEXT, "What one change would improve your work life?", false, cfg("maxLength", 2000));

        Survey c = tpl("Event Feedback", "Collect feedback after a conference, meetup or workshop.", "Events",
            "Thanks for attending! See you next time.");
        q(c, QuestionType.RATING, "How would you rate the event overall?", true, cfg("max", 5));
        q(c, QuestionType.SINGLE_CHOICE, "How did you hear about the event?", false, cfg("allowOther", true),
            "Email", "Social media", "Friend or colleague", "Website");
        q(c, QuestionType.YES_NO, "Would you attend again?", true, cfg());
        q(c, QuestionType.LONG_TEXT, "Any suggestions for next time?", false, cfg("maxLength", 2000));

        Survey d = tpl("Course Evaluation", "Let students evaluate a course and its instructor.", "Education",
            "Thank you for your feedback.");
        q(d, QuestionType.RATING, "Rate the course content.", true, cfg("max", 5));
        q(d, QuestionType.RATING, "Rate the instructor.", true, cfg("max", 5));
        q(d, QuestionType.LINEAR_SCALE, "How difficult was the course?", true,
            cfg("min", 1, "max", 5, "minLabel", "Too easy", "maxLabel", "Too hard"));
        q(d, QuestionType.MULTIPLE_CHOICE, "What helped you learn the most?", false, cfg("allowOther", false),
            "Lectures", "Assignments", "Discussions", "Reading material", "Group work");
        q(d, QuestionType.LONG_TEXT, "Any other comments?", false, cfg("maxLength", 2000));

        Survey e = tpl("Market Research", "Learn about your audience, their habits and spending.", "Market Research",
            "Thank you for taking part.");
        q(e, QuestionType.SINGLE_CHOICE, "What is your age group?", true, cfg("allowOther", false),
            "Under 18", "18-24", "25-34", "35-44", "45-54", "55+");
        q(e, QuestionType.NUMBER, "How much do you spend per month on this kind of product?", false, cfg("min", 0));
        q(e, QuestionType.MULTIPLE_CHOICE, "Where do you usually discover new products?", false,
            cfg("allowOther", true, "maxSelections", 3), "Search", "Social media", "Friends", "Ads", "Stores");
        q(e, QuestionType.EMAIL, "Email (optional, for a follow-up)", false, cfg());

        surveys.saveAll(List.of(a, b, c, d, e));
        log.info("Seeded {} survey templates", 5);
    }
}
