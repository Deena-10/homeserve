package com.homeserve.gateway.filter;

import org.springframework.cloud.gateway.filter.headers.HttpHeadersFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;

import java.net.InetSocketAddress;

@Component
public class TrustedForwardedHeadersFilter implements HttpHeadersFilter, Ordered {

    private static final String FORWARDED_FOR_HEADER = "X-Forwarded-For";
    private static final String FORWARDED_HEADER = "Forwarded";

    @Override
    public HttpHeaders filter(HttpHeaders input, ServerWebExchange exchange) {
        HttpHeaders filtered = new HttpHeaders();
        filtered.putAll(input);
        filtered.remove(FORWARDED_FOR_HEADER);
        filtered.remove(FORWARDED_HEADER);
        filtered.set(FORWARDED_FOR_HEADER, resolveRemoteIp(exchange.getRequest().getRemoteAddress()));
        return filtered;
    }

    @Override
    public boolean supports(Type type) {
        return type == Type.REQUEST;
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }

    private String resolveRemoteIp(InetSocketAddress remoteAddress) {
        if (remoteAddress == null || remoteAddress.getAddress() == null) {
            return "unknown";
        }
        return remoteAddress.getAddress().getHostAddress();
    }
}
