package com.homeserve.gateway.config;

import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class ProdConfigValidator implements BeanFactoryPostProcessor {

    private static final Map<String, String> REQUIRED_PROD_PROPERTIES = new LinkedHashMap<>();

    static {
        REQUIRED_PROD_PROPERTIES.put("gateway.services.auth-url", "AUTH_SERVICE_URL");
        REQUIRED_PROD_PROPERTIES.put("gateway.services.user-url", "USER_SERVICE_URL");
        REQUIRED_PROD_PROPERTIES.put("gateway.services.catalog-url", "CATALOG_SERVICE_URL");
        REQUIRED_PROD_PROPERTIES.put("gateway.services.booking-url", "BOOKING_SERVICE_URL");
        REQUIRED_PROD_PROPERTIES.put("gateway.cors.allowed-origins", "ALLOWED_ORIGINS");
        REQUIRED_PROD_PROPERTIES.put("app.jwt.secret", "JWT_SECRET");
    }

    @Override
    public void postProcessBeanFactory(ConfigurableListableBeanFactory beanFactory) throws BeansException {
        Environment environment = beanFactory.getBean(Environment.class);
        if (!environment.acceptsProfiles(Profiles.of("prod"))) {
            return;
        }
        List<String> missing = new ArrayList<>();
        for (Map.Entry<String, String> entry : REQUIRED_PROD_PROPERTIES.entrySet()) {
            try {
                String value = environment.getProperty(entry.getKey());
                if (value == null || value.isBlank() || (value.startsWith("${") && value.endsWith("}"))) {
                    missing.add(entry.getValue());
                }
            } catch (IllegalArgumentException ex) {
                missing.add(entry.getValue());
            }
        }
        if (!missing.isEmpty()) {
            throw new IllegalStateException(
                    "Missing required production environment variable(s): " + String.join(", ", missing));
        }
    }
}
