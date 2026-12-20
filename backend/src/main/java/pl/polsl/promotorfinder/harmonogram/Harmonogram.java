package pl.polsl.promotorfinder.harmonogram;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "harmonogram")
public class Harmonogram {

    @Id
    private Long id = 1L;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EtapSystemu aktualnyEtap = EtapSystemu.ETAP_1_TEMATY;

    private LocalDate dataOd;
    private LocalDate dataDo;

    @Column(length = 500)
    private String komunikat;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean wymuszajEtapy = true;

    public Harmonogram() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public EtapSystemu getAktualnyEtap() { return aktualnyEtap; }
    public void setAktualnyEtap(EtapSystemu aktualnyEtap) { this.aktualnyEtap = aktualnyEtap; }

    public LocalDate getDataOd() { return dataOd; }
    public void setDataOd(LocalDate dataOd) { this.dataOd = dataOd; }

    public LocalDate getDataDo() { return dataDo; }
    public void setDataDo(LocalDate dataDo) { this.dataDo = dataDo; }

    public String getKomunikat() { return komunikat; }
    public void setKomunikat(String komunikat) { this.komunikat = komunikat; }

    public boolean isWymuszajEtapy() { return wymuszajEtapy; }
    public void setWymuszajEtapy(boolean wymuszajEtapy) { this.wymuszajEtapy = wymuszajEtapy; }
}