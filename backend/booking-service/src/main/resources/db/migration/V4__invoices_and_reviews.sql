CREATE SEQUENCE booking.invoice_number_seq START 1 INCREMENT 1;

CREATE TABLE booking.invoices (
    id UUID PRIMARY KEY,
    booking_id UUID NOT NULL UNIQUE REFERENCES booking.bookings(id) ON DELETE CASCADE,
    invoice_number VARCHAR(30) NOT NULL UNIQUE,
    issued_at TIMESTAMPTZ NOT NULL,
    customer_id UUID NOT NULL,
    customer_name VARCHAR(120) NOT NULL,
    provider_id UUID NOT NULL,
    provider_name VARCHAR(120) NOT NULL,
    service_name VARCHAR(150) NOT NULL,
    price_type VARCHAR(20) NOT NULL,
    subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
    tax_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    payment_note VARCHAR(120) NOT NULL
);

CREATE TABLE booking.reviews (
    id UUID PRIMARY KEY,
    booking_id UUID NOT NULL UNIQUE REFERENCES booking.bookings(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL,
    customer_name VARCHAR(120) NOT NULL,
    provider_id UUID NOT NULL,
    provider_user_id UUID NOT NULL,
    service_name VARCHAR(150) NOT NULL,
    rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_reviews_provider_created
    ON booking.reviews (provider_id, created_at DESC);

CREATE INDEX idx_reviews_provider_user_created
    ON booking.reviews (provider_user_id, created_at DESC);
