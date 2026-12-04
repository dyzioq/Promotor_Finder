package pl.polsl.promotorfinder.student;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "prosby")
public class Prosba {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long promotorId;
    private Long studentId;
    private Long grupaId;

    private String typ; // "DODATKOWY_SLOT" lub "ZWIEKSZENIE_LIMITU"

    @Column(length = 1000)
    private String wiadomosc;

    private String status = "OCZEKUJACA"; // OCZEKUJACA, ZAAKCEPTOWANA, ODRZUCONA
    private LocalDateTime dataUtworzenia = LocalDateTime.now();

    public Prosba() {}

    @Column(length = 1000)
    private String odpowiedzPromotora;

    public String getOdpowiedzPromotora() { return odpowiedzPromotora; }
    public void setOdpowiedzPromotora(String odpowiedzPromotora) { this.odpowiedzPromotora = odpowiedzPromotora; }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getPromotorId() { return promotorId; }
    public void setPromotorId(Long promotorId) { this.promotorId = promotorId; }

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public Long getGrupaId() { return grupaId; }
    public void setGrupaId(Long grupaId) { this.grupaId = grupaId; }

    public String getTyp() { return typ; }
    public void setTyp(String typ) { this.typ = typ; }

    public String getWiadomosc() { return wiadomosc; }
    public void setWiadomosc(String wiadomosc) { this.wiadomosc = wiadomosc; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getDataUtworzenia() { return dataUtworzenia; }
    public void setDataUtworzenia(LocalDateTime dataUtworzenia) { this.dataUtworzenia = dataUtworzenia; }
}