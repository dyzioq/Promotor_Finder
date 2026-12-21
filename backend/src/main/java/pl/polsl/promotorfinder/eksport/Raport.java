package pl.polsl.promotorfinder.eksport;

import java.util.List;

/** Tabela gotowa do zapisu. Komórka może być tekstem, liczbą albo null (pusta). */
public record Raport(String nazwa, List<String> naglowki, List<List<Object>> wiersze) {}
