CREATE TABLE booking.bookings (
    id UUID PRIMARY KEY,
    customer_id UUID NOT NULL,
    customer_name VARCHAR(120) NOT NULL,
    customer_phone VARCHAR(30),
    provider_id UUID,
    provider_user_id UUID,
    provider_name VARCHAR(120),
    service_id UUID NOT NULL,
    service_name VARCHAR(150) NOT NULL,
    category_name VARCHAR(120) NOT NULL,
    price_type VARCHAR(20) NOT NULL,
    estimated_price NUMERIC(12, 2) NOT NULL CHECK (estimated_price >= 0),
    final_price NUMERIC(12, 2) CHECK (final_price IS NULL OR final_price >= 0),
    scheduled_start TIMESTAMPTZ NOT NULL,
    scheduled_end TIMESTAMPTZ NOT NULL,
    city VARCHAR(100) NOT NULL,
    address_snapshot JSONB NOT NULL,
    problem_description VARCHAR(1000) NOT NULL,
    status VARCHAR(30) NOT NULL,
    cancel_reason VARCHAR(500),
    completion_otp_hash VARCHAR(255) NOT NULL,
    otp_failed_attempts INTEGER NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_bookings_customer_status_created
    ON booking.bookings (customer_id, status, created_at DESC);

CREATE INDEX idx_bookings_status_service_city
    ON booking.bookings (status, service_id, city);

CREATE INDEX idx_bookings_provider_status_start
    ON booking.bookings (provider_id, status, scheduled_start);

CREATE TABLE booking.booking_images (
    id UUID PRIMARY KEY,
    booking_id UUID NOT NULL REFERENCES booking.bookings(id) ON DELETE CASCADE,
    storage_key VARCHAR(500) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    uploaded_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_booking_images_booking_id
    ON booking.booking_images (booking_id, created_at ASC);

CREATE TABLE booking.booking_status_history (
    id UUID PRIMARY KEY,
    booking_id UUID NOT NULL REFERENCES booking.bookings(id) ON DELETE CASCADE,
    from_status VARCHAR(30),
    to_status VARCHAR(30) NOT NULL,
    changed_by UUID NOT NULL,
    note VARCHAR(500),
    changed_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_booking_history_booking_changed
    ON booking.booking_status_history (booking_id, changed_at ASC);
