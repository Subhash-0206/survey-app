package com.surveyapp.user;

import com.surveyapp.common.BadRequestException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
public class UserController {
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public record UpdateProfile(@NotBlank @Size(max = 120) String name) {}

    public record ChangePassword(@NotBlank String currentPassword,
                                 @NotBlank @Size(min = 8, max = 72) String newPassword) {}

    @GetMapping
    public UserDto me(@AuthenticationPrincipal User user) {
        return UserDto.of(user);
    }

    @PutMapping
    @Transactional
    public UserDto update(@AuthenticationPrincipal User principal, @Valid @RequestBody UpdateProfile req) {
        User user = users.findById(principal.getId()).orElseThrow();
        user.setName(req.name().trim());
        return UserDto.of(user);
    }

    @PutMapping("/password")
    @Transactional
    public ResponseEntity<Void> changePassword(@AuthenticationPrincipal User principal,
                                               @Valid @RequestBody ChangePassword req) {
        User user = users.findById(principal.getId()).orElseThrow();
        if (!encoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        user.setPasswordHash(encoder.encode(req.newPassword()));
        return ResponseEntity.noContent().build();
    }
}
