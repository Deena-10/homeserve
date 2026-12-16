CREATE TABLE provider_verification_events (
    id UUID PRIMARY KEY,
    provider_id UUID NOT NULL REFERENCES provider_profiles (id) ON DELETE CASCADE,
    from_status VARCHAR(20)
        CHECK (from_status IS NULL OR from_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
    to_status VARCHAR(20) NOT NULL
        CHECK (to_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
    actor_id UUID NOT NULL,
    remarks VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_provider_verification_events_provider_created
    ON provider_verification_events (provider_id, created_at ASC);

INSERT INTO provider_verification_events (id, provider_id, from_status, to_status, actor_id, remarks, created_at)
SELECT id, id, NULL, 'PENDING', user_id, NULL, created_at
FROM provider_profiles;
