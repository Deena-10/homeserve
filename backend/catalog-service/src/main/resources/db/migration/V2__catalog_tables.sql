CREATE TABLE categories (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    slug VARCHAR(120) NOT NULL UNIQUE,
    description VARCHAR(500),
    icon_url VARCHAR(500),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE services (
    id UUID PRIMARY KEY,
    category_id UUID NOT NULL REFERENCES categories (id),
    name VARCHAR(150) NOT NULL,
    description VARCHAR(1000),
    pricing_type VARCHAR(20) NOT NULL CHECK (pricing_type IN ('FIXED', 'HOURLY', 'PER_SQFT', 'QUOTE')),
    base_price NUMERIC(10, 2) NOT NULL CHECK (base_price >= 0),
    unit VARCHAR(50),
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes > 0),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_services_category_id ON services (category_id);
CREATE INDEX idx_services_active ON services (active);
