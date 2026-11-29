package pl.polsl.promotorfinder.promotor;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface PromotorRepository extends JpaRepository<Promotor, Long> {
    Optional<Promotor> findByEmail(String email);
}