CREATE INDEX IF NOT EXISTS idx_bookings_status_scheduled_start
    ON booking.bookings (status, scheduled_start);

CREATE INDEX IF NOT EXISTS idx_bookings_provider_user_status_updated
    ON booking.bookings (provider_user_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_created_at_desc
    ON booking.bookings (created_at DESC);
