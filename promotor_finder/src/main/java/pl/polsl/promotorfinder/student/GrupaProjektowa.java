package pl.polsl.promotorfinder.student;

import jakarta.persistence.*;

@Entity
@Table(name = "grupy_projektowe")
public class GrupaProjektowa {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nazwa;

    @Column(unique = true)
    private String kodZaproszenia;

    private boolean zamknieta = false;

    public GrupaProjektowa() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNazwa() { return nazwa; }
    public void setNazwa(String nazwa) { this.nazwa = nazwa; }

    public String getKodZaproszenia() { return kodZaproszenia; }
    public void setKodZaproszenia(String kodZaproszenia) { this.kodZaproszenia = kodZaproszenia; }

    public boolean isZamknieta() { return zamknieta; }
    public void setZamknieta(boolean zamknieta) { this.zamknieta = zamknieta; }
}