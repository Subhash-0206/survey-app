package com.surveyapp.config;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Cors cors, Admin admin, Cookie cookie, String ipSalt) {
    public record Jwt(String secret, Duration accessTtl, Duration refreshTtl) {}
    public record Cors(List<String> allowedOrigins) {}
    public record Admin(String email, String password) {}
    public record Cookie(boolean secure) {}
}
