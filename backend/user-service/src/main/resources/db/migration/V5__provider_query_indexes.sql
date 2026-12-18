CREATE INDEX idx_provider_profiles_status_online_city
    ON provider_profiles (verification_status, online, LOWER(city));
