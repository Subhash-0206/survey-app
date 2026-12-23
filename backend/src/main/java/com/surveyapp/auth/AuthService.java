package com.surveyapp.auth;

import com.surveyapp.auth.AuthDtos.*;
import com.surveyapp.common.BusinessRuleException;
import com.surveyapp.common.UnauthorizedException;
import com.surveyapp.config.AppProperties;
import com.surveyapp.security.JwtService;
import com.surveyapp.user.Role;
import com.surveyapp.user.User;
import com.surveyapp.user.UserDto;
import com.surveyapp.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class AuthService {
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AppProperties props;

    @Transactional
    public AuthResult register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            throw new BusinessRuleException("An account with this email already exists");
        }
        User u = new User();
        u.setName(req.name().trim());
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(req.password()));
        u.setRole(Role.CREATOR);
        users.save(u);
        return issue(u);
    }

    @Transactional
    public AuthResult login(LoginRequest req) {
        User u = users.findByEmailIgnoreCase(req.email().trim())
            .filter(x -> encoder.matches(req.password(), x.getPasswordHash()))
            .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));
        if (!u.isEnabled()) throw new UnauthorizedException("This account is disabled");
        return issue(u);
    }

    @Transactional
    public AuthResult refresh(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) throw new UnauthorizedException("Not signed in");
        RefreshToken stored = refreshTokens.findByTokenHash(hash(rawToken))
            .orElseThrow(() -> new UnauthorizedException("Session expired"));
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now())) {
            throw new UnauthorizedException("Session expired");
        }
        User u = stored.getUser();
        if (!u.isEnabled()) throw new UnauthorizedException("This account is disabled");
        stored.setRevoked(true); // rotation: each refresh token is single use
        return issue(u);
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return;
        refreshTokens.findByTokenHash(hash(rawToken)).ifPresent(t -> t.setRevoked(true));
    }

    private AuthResult issue(User u) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        RefreshToken t = new RefreshToken();
        t.setUser(u);
        t.setTokenHash(hash(raw));
        t.setExpiresAt(Instant.now().plus(props.jwt().refreshTtl()));
        refreshTokens.save(t);
        return new AuthResult(new AuthResponse(jwt.createAccessToken(u), jwt.accessTtlSeconds(), UserDto.of(u)), raw);
    }

    static String hash(String raw) {
        try {
            return HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
