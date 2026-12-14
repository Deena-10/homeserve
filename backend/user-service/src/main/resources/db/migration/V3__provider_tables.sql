CREATE TABLE provider_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES user_profiles (id) ON DELETE CASCADE,
    display_name VARCHAR(120) NOT NULL,
    bio VARCHAR(1000),
    experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0 AND experience_years <= 80),
    city VARCHAR(100) NOT NULL,
    service_radius_km INTEGER NOT NULL DEFAULT 10 CHECK (service_radius_km >= 1 AND service_radius_km <= 200),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (verification_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
    reviewed_by UUID,
    reviewed_at TIMESTAMPTZ,
    review_remarks VARCHAR(500),
    rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
    rating_count INTEGER NOT NULL DEFAULT 0,
    online BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE provider_services (
    id UUID PRIMARY KEY,
    provider_id UUID NOT NULL REFERENCES provider_profiles (id) ON DELETE CASCADE,
    service_id UUID NOT NULL,
    custom_price NUMERIC(10, 2) CHECK (custom_price IS NULL OR custom_price >= 0),
    UNIQUE (provider_id, service_id)
);

CREATE TABLE provider_documents (
    id UUID PRIMARY KEY,
    provider_id UUID NOT NULL REFERENCES provider_profiles (id) ON DELETE CASCADE,
    doc_type VARCHAR(30) NOT NULL CHECK (doc_type IN ('ID_PROOF', 'ADDRESS_PROOF', 'CERTIFICATE', 'PHOTO')),
    object_key VARCHAR(500) NOT NULL UNIQUE,
    original_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    reviewed_by UUID,
    reviewed_at TIMESTAMPTZ,
    remarks VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE provider_availability (
    id UUID PRIMARY KEY,
    provider_id UUID NOT NULL REFERENCES provider_profiles (id) ON DELETE CASCADE,
    day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    CHECK (end_time > start_time),
    UNIQUE (provider_id, day_of_week)
);

CREATE INDEX idx_provider_profiles_status_city ON provider_profiles (verification_status, city);
CREATE INDEX idx_provider_services_service_id ON provider_services (service_id);
CREATE INDEX idx_provider_documents_provider_id ON provider_documents (provider_id);
