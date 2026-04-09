package com.app.user_application.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.app.user_application.entity.Users;

@Repository
public interface UserRepository  extends JpaRepository<Users, Long> {

}
