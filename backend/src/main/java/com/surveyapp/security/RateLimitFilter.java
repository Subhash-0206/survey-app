package com.surveyapp.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Small in-memory sliding-window limiter for public submit and auth endpoints. */
public class RateLimitFilter extends OncePerRequestFilter {
    private static final long WINDOW_MS = 60_000;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return limitFor(req) == 0;
    }

    private int limitFor(HttpServletRequest req) {
        if (!"POST".equals(req.getMethod())) return 0;
        String p = req.getRequestURI();
        if (p.startsWith("/api/v1/public/surveys/") && p.endsWith("/responses")) return 30;
        if (p.equals("/api/v1/auth/login") || p.equals("/api/v1/auth/register")) return 20;
        return 0;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
        throws ServletException, IOException {
        long now = System.currentTimeMillis();
        int limit = limitFor(req);
        String key = limit + ":" + req.getRequestURI().replaceAll("/surveys/[^/]+/", "/surveys/_/")
            + ":" + req.getRemoteAddr();
        Deque<Long> q = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        boolean allowed;
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) q.pollFirst();
            allowed = q.size() < limit;
            if (allowed) q.addLast(now);
        }
        if (hits.size() > 10_000) hits.values().removeIf(Deque::isEmpty);
        if (!allowed) {
            res.setStatus(429);
            res.setContentType("application/json");
            res.getWriter().write("{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Too many requests, try again in a minute\"}");
            return;
        }
        chain.doFilter(req, res);
    }
}
