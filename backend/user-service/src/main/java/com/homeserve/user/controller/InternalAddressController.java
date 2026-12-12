package com.homeserve.user.controller;

import com.homeserve.user.dto.AddressResponse;
import com.homeserve.user.service.AddressService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/internal/addresses")
@RequiredArgsConstructor
public class InternalAddressController {

    private final AddressService addressService;

    @GetMapping("/{id}")
    public AddressResponse getAddressForUser(
            @PathVariable UUID id,
            @RequestParam UUID userId) {
        return addressService.getInternalAddress(id, userId);
    }
}
