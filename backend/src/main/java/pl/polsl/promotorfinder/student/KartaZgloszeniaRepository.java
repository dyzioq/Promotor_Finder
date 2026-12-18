package pl.polsl.promotorfinder.student;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface KartaZgloszeniaRepository extends JpaRepository<KartaZgloszenia, Long> {
    List<KartaZgloszenia> findByStudentId(Long studentId);
    List<KartaZgloszenia> findByPromotorId(Long promotorId);
    Optional<KartaZgloszenia> findByZgloszenieId(Long zgloszenieId);
    //List<KartaZgloszenia> findByPromotorId(Long promotorId);
}