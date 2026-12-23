package com.surveyapp.user;

import java.time.Instant;

public record UserDto(Long id, String name, String email, Role role, boolean enabled, Instant createdAt) {
    public static UserDto of(User u) {
        return new UserDto(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.isEnabled(), u.getCreatedAt());
    }
}
