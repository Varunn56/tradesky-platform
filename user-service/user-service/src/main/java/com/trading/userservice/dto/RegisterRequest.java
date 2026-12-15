package com.trading.userservice.dto;


import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class RegisterRequest {


    @NotBlank(message = "Email is Required")
    @Email(message = "Invalid email format")
    private String email;

    @NotBlank(message = "Password is Required")
    @Size(min=6, message = "Password must be at least 6 character long")
    private String password;

    @NotBlank(message = "FirstName is Required")
    private String firstName;

    @NotBlank(message = "LastName is Required")
    private String lastName;


    private BigDecimal initialDeposit =  BigDecimal.valueOf(100000);
}
