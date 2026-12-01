package pl.polsl.promotorfinder.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UzytkownikRepository extends JpaRepository<Uzytkownik, Long> {
    Optional<Uzytkownik> findByEmail(String email);
    boolean existsByEmail(String email);
}