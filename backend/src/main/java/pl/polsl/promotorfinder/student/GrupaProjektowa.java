package pl.polsl.promotorfinder.student;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "grupy_projektowe")
public class GrupaProjektowa {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nazwa;
    private String kierunek; 
    private Long liderId;
    private int maxOsob = 4;
    private Double sredniaGrupy = 0.0;

    @ElementCollection
    @CollectionTable(name = "grupa_czlonkowie", joinColumns = @JoinColumn(name = "grupa_id"))
    @Column(name = "student_id")
    private List<Long> czlonkowieIds = new ArrayList<>();

    private String kodZaproszenia;
private boolean zamknieta = false;

public String getKodZaproszenia() { return kodZaproszenia; }
public void setKodZaproszenia(String kodZaproszenia) { this.kodZaproszenia = kodZaproszenia; }

public boolean isZamknieta() { return zamknieta; }
public void setZamknieta(boolean zamknieta) { this.zamknieta = zamknieta; }

    public GrupaProjektowa() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNazwa() { return nazwa; }
    public void setNazwa(String nazwa) { this.nazwa = nazwa; }

    public String getKierunek() { return kierunek; }
    public void setKierunek(String kierunek) { this.kierunek = kierunek; }

    public Long getLiderId() { return liderId; }
    public void setLiderId(Long liderId) { this.liderId = liderId; }

    public int getMaxOsob() { return maxOsob; }
    public void setMaxOsob(int maxOsob) { this.maxOsob = maxOsob; }

    public Double getSredniaGrupy() { return sredniaGrupy; }
    public void setSredniaGrupy(Double sredniaGrupy) { this.sredniaGrupy = sredniaGrupy; }

    public List<Long> getCzlonkowieIds() { return czlonkowieIds; }
    public void setCzlonkowieIds(List<Long> czlonkowieIds) { this.czlonkowieIds = czlonkowieIds; }
}