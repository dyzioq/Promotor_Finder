package pl.polsl.promotorfinder.student;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface GrupaProjektowaRepository extends JpaRepository<GrupaProjektowa, Long> {
    Optional<GrupaProjektowa> findByKodZaproszenia(String kodZaproszenia);
}