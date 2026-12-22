package pl.polsl.promotorfinder.harmonogram;

/** Akcja odrzucona przez blokadę etapu lub regułę zapisów; komunikat trafia do użytkownika. */
public class OperacjaNiedozwolonaException extends RuntimeException {
    public OperacjaNiedozwolonaException(String message) {
        super(message);
    }
}
