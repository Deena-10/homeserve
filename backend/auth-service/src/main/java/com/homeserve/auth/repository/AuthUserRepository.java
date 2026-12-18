package com.homeserve.auth.repository;

import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.AuthUser;
import com.homeserve.auth.entity.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface AuthUserRepository extends JpaRepository<AuthUser, UUID> {

    Optional<AuthUser> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhone(String phone);

    @Query("""
            SELECT u FROM AuthUser u
            WHERE (:role IS NULL OR u.role = :role)
              AND (:status IS NULL OR u.status = :status)
              AND (:query IS NULL OR LOWER(u.email) LIKE :query OR LOWER(u.name) LIKE :query)
            """)
    Page<AuthUser> searchUsers(
            @Param("role") Role role,
            @Param("status") AccountStatus status,
            @Param("query") String query,
            Pageable pageable);

    long countByRole(Role role);

    long countByStatus(AccountStatus status);
}
