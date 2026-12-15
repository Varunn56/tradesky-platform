package com.trading.marketdataservice.repository;

import com.trading.marketdataservice.entity.Stock;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StockRepository extends JpaRepository<Stock, String> {

    List<Stock> findByActiveTrue();

    @Query("""
            SELECT s FROM Stock s
            WHERE s.active = true
              AND (LOWER(s.symbol) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(s.companyName) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY
              CASE WHEN LOWER(s.symbol) LIKE LOWER(CONCAT(:q, '%')) THEN 0 ELSE 1 END,
              s.symbol ASC
            """)
    List<Stock> searchStocks(@Param("q") String query, Pageable pageable);
}