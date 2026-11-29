package pl.polsl.promotorfinder.promotor;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TematRepository extends JpaRepository<Temat, Long> {
    List<Temat> findByPromotorId(Long promotorId);
    List<Temat> findByPromotorIdAndStopien(Long promotorId, String stopien);
}