package com.homeserve.auth.config;

import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.AuthUser;
import com.homeserve.auth.entity.Role;
import com.homeserve.auth.repository.AuthUserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Slf4j
@Component
@RequiredArgsConstructor
public class AdminBootstrapRunner implements ApplicationRunner {

    private final AuthUserRepository authUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final AdminSeedProperties adminSeedProperties;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String email = adminSeedProperties.email().trim().toLowerCase(Locale.ROOT);
        if (email.isBlank() || adminSeedProperties.password() == null || adminSeedProperties.password().isBlank()) {
            throw new IllegalStateException("ADMIN_EMAIL and ADMIN_PASSWORD must be configured");
        }
        if (authUserRepository.existsByEmailIgnoreCase(email)) {
            return;
        }
        AuthUser admin = new AuthUser();
        admin.setName("Platform Admin");
        admin.setEmail(email);
        admin.setPhone(null);
        admin.setPasswordHash(passwordEncoder.encode(adminSeedProperties.password()));
        admin.setRole(Role.ADMIN);
        admin.setStatus(AccountStatus.ACTIVE);
        admin.setEmailVerified(true);
        authUserRepository.save(admin);
        log.info("Seeded default admin account");
    }
}
