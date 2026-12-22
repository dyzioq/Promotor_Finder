package pl.polsl.promotorfinder.harmonogram;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
public class OperacjaNiedozwolonaHandler {

    @ExceptionHandler(OperacjaNiedozwolonaException.class)
    public ResponseEntity<Map<String, String>> handle(OperacjaNiedozwolonaException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", e.getMessage()));
    }
}
