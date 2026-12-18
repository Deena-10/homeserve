package com.homeserve.booking.config;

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
        REQUIRED_PROD_PROPERTIES.put("spring.datasource.password", "POSTGRES_PASSWORD");
        REQUIRED_PROD_PROPERTIES.put("app.jwt.secret", "JWT_SECRET");
        REQUIRED_PROD_PROPERTIES.put("app.internal-api-key", "INTERNAL_API_KEY");
        REQUIRED_PROD_PROPERTIES.put("app.booking.otp-secret", "OTP_SECRET");
        REQUIRED_PROD_PROPERTIES.put("app.catalog.base-url", "CATALOG_SERVICE_URL");
        REQUIRED_PROD_PROPERTIES.put("app.user.base-url", "USER_SERVICE_URL");
        REQUIRED_PROD_PROPERTIES.put("app.auth.base-url", "AUTH_SERVICE_URL");
        REQUIRED_PROD_PROPERTIES.put("app.storage.endpoint", "STORAGE_ENDPOINT");
        REQUIRED_PROD_PROPERTIES.put("app.storage.bucket", "STORAGE_BUCKET");
        REQUIRED_PROD_PROPERTIES.put("app.storage.access-key", "STORAGE_ACCESS_KEY");
        REQUIRED_PROD_PROPERTIES.put("app.storage.secret-key", "STORAGE_SECRET_KEY");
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
