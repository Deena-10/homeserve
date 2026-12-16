CREATE TABLE booking.booking_provider_rejections (
    id UUID PRIMARY KEY,
    booking_id UUID NOT NULL REFERENCES booking.bookings(id) ON DELETE CASCADE,
    provider_id UUID NOT NULL,
    rejected_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_booking_provider_rejection UNIQUE (booking_id, provider_id)
);

CREATE INDEX idx_booking_rejections_provider_booking
    ON booking.booking_provider_rejections (provider_id, booking_id);
