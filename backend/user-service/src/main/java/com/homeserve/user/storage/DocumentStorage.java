package com.homeserve.user.storage;

public interface DocumentStorage {

    void upload(String key, byte[] content, String contentType);

    byte[] load(String key);

    void delete(String key);
}
