package pl.polsl.promotorfinder.student;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "karty_zgloszenia")
public class KartaZgloszenia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long zgloszenieId;
    private Long studentId;
    private Long promotorId;

    private String tytulPracy;
    private String typPracy; // np. INZYNIERSKA, MAGISTERSKA
    private String kierunek; // np. INF, IDiSI
    private String promotorNazwa;
    private String autorzy; // imię i nazwisko studenta lub lista członków grupy
    private String uwagiPromotora;
    
    @Column(length = 2000)
    private String zakresPracy;

    private String status = "ROBOCZA"; // ROBOCZA, ZLOZONA, ZATWIERDZONA
    private LocalDateTime dataUtworzenia = LocalDateTime.now();

    public KartaZgloszenia() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getZgloszenieId() { return zgloszenieId; }
    public void setZgloszenieId(Long zgloszenieId) { this.zgloszenieId = zgloszenieId; }

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public Long getPromotorId() { return promotorId; }
    public void setPromotorId(Long promotorId) { this.promotorId = promotorId; }

    public String getTytulPracy() { return tytulPracy; }
    public void setTytulPracy(String tytulPracy) { this.tytulPracy = tytulPracy; }

    public String getTypPracy() { return typPracy; }
    public void setTypPracy(String typPracy) { this.typPracy = typPracy; }

    public String getKierunek() { return kierunek; }
    public void setKierunek(String kierunek) { this.kierunek = kierunek; }

    public String getPromotorNazwa() { return promotorNazwa; }
    public void setPromotorNazwa(String promotorNazwa) { this.promotorNazwa = promotorNazwa; }

    public String getAutorzy() { return autorzy; }
    public void setAutorzy(String autorzy) { this.autorzy = autorzy; }

    public String getZakresPracy() { return zakresPracy; }
    public void setZakresPracy(String zakresPracy) { this.zakresPracy = zakresPracy; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getDataUtworzenia() { return dataUtworzenia; }
    public void setDataUtworzenia(LocalDateTime dataUtworzenia) { this.dataUtworzenia = dataUtworzenia; }

    // Recenzent jest tylko do odczytu w JSON – zapis wyłącznie przez endpointy z walidacją reguł.
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long recenzentId;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String recenzent; // pełna nazwa z chwili wyboru

    public Long getRecenzentId() { return recenzentId; }
    public void setRecenzentId(Long recenzentId) { this.recenzentId = recenzentId; }

    public String getRecenzent() { return recenzent; }
    public void setRecenzent(String recenzent) { this.recenzent = recenzent; }

    public String getUwagiPromotora() { return uwagiPromotora; }
    public void setUwagiPromotora(String uwagiPromotora) { this.uwagiPromotora = uwagiPromotora; }
}