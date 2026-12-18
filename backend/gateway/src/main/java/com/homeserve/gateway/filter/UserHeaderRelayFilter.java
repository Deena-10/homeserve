package com.homeserve.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;

@Component
public class UserHeaderRelayFilter implements GlobalFilter, Ordered {

    public static final String USER_ID_HEADER = "X-User-Id";
    public static final String USER_ROLE_HEADER = "X-User-Role";
    public static final String FORWARDED_FOR_HEADER = "X-Forwarded-For";

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String remoteIp = resolveRemoteIp(exchange.getRequest().getRemoteAddress());
        // Always strip client-supplied identity and forwarding headers before setting trusted values.
        ServerHttpRequest strippedRequest = exchange.getRequest().mutate()
                .headers(headers -> {
                    headers.remove(USER_ID_HEADER);
                    headers.remove(USER_ROLE_HEADER);
                    headers.remove(FORWARDED_FOR_HEADER);
                    headers.set(FORWARDED_FOR_HEADER, remoteIp);
                })
                .build();
        ServerWebExchange sanitizedExchange = exchange.mutate().request(strippedRequest).build();

        return ReactiveSecurityContextHolder.getContext()
                .map(SecurityContext::getAuthentication)
                .filter(JwtAuthenticationToken.class::isInstance)
                .cast(JwtAuthenticationToken.class)
                .map(JwtAuthenticationToken::getToken)
                .map(jwt -> withTrustedHeaders(sanitizedExchange, jwt))
                .defaultIfEmpty(sanitizedExchange)
                .flatMap(chain::filter);
    }

    private ServerWebExchange withTrustedHeaders(ServerWebExchange exchange, Jwt jwt) {
        String userId = jwt.getSubject();
        String role = jwt.getClaimAsString("role");
        ServerHttpRequest enriched = exchange.getRequest().mutate()
                .headers(headers -> {
                    if (userId != null && !userId.isBlank()) {
                        headers.set(USER_ID_HEADER, userId);
                    }
                    if (role != null && !role.isBlank()) {
                        headers.set(USER_ROLE_HEADER, role);
                    }
                })
                .build();
        return exchange.mutate().request(enriched).build();
    }

    private String resolveRemoteIp(InetSocketAddress remoteAddress) {
        if (remoteAddress == null || remoteAddress.getAddress() == null) {
            return "unknown";
        }
        return remoteAddress.getAddress().getHostAddress();
    }

    @Override
    public int getOrder() {
        return -1;
    }
}
