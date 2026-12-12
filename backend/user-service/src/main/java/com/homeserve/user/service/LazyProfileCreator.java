package com.homeserve.user.service;

import com.homeserve.user.entity.UserProfile;
import com.homeserve.user.repository.UserProfileRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Optional;
import java.util.UUID;

@Component
public class LazyProfileCreator {

    private final UserProfileRepository userProfileRepository;
    private final TransactionTemplate requiresNewTemplate;

    public LazyProfileCreator(
            UserProfileRepository userProfileRepository,
            PlatformTransactionManager transactionManager) {
        this.userProfileRepository = userProfileRepository;
        this.requiresNewTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /**
     * Executes the insert in an isolated REQUIRES_NEW transaction so a primary-key race
     * rolls back cleanly outside the caller's transaction instead of poisoning it.
     */
    public Optional<UserProfile> tryCreate(UUID userId, String name, String email) {
        try {
            UserProfile saved = requiresNewTemplate.execute(
                    status -> userProfileRepository.saveAndFlush(new UserProfile(userId, name, email)));
            return Optional.ofNullable(saved);
        } catch (DataIntegrityViolationException ex) {
            return Optional.empty();
        }
    }
}
