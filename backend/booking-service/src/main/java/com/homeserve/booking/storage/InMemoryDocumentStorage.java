package com.homeserve.booking.storage;

import com.homeserve.booking.exception.ResourceNotFoundException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
@ConditionalOnProperty(name = "app.storage.provider", havingValue = "in-memory")
public class InMemoryDocumentStorage implements DocumentStorage {

    private final Map<String, byte[]> store = new ConcurrentHashMap<>();

    @Override
    public void upload(String key, byte[] content, String contentType) {
        store.put(key, content.clone());
    }

    @Override
    public byte[] load(String key) {
        byte[] data = store.get(key);
        if (data == null) {
            throw new ResourceNotFoundException("Image file not found");
        }
        return data.clone();
    }

    @Override
    public void delete(String key) {
        store.remove(key);
    }

    public boolean containsKey(String key) {
        return store.containsKey(key);
    }

    public void clear() {
        store.clear();
    }
}
