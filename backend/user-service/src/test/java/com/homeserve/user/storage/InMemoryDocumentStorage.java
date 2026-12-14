package com.homeserve.user.storage;

import com.homeserve.user.exception.ResourceNotFoundException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
@ConditionalOnProperty(name = "app.storage.provider", havingValue = "memory")
public class InMemoryDocumentStorage implements DocumentStorage {

    private final Map<String, byte[]> files = new ConcurrentHashMap<>();

    @Override
    public void upload(String key, byte[] content, String contentType) {
        files.put(key, content.clone());
    }

    @Override
    public byte[] load(String key) {
        byte[] content = files.get(key);
        if (content == null) {
            throw new ResourceNotFoundException("Document file not found");
        }
        return content.clone();
    }

    @Override
    public void delete(String key) {
        files.remove(key);
    }

    public boolean exists(String key) {
        return files.containsKey(key);
    }

    public void clear() {
        files.clear();
    }
}
