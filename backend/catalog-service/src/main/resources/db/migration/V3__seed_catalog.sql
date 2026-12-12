INSERT INTO categories (id, name, slug, description, icon_url, active)
VALUES
    ('11111111-1111-1111-1111-111111111101', 'Electrician', 'electrician', 'Wiring, switches, fans, lighting, and electrical repairs', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111102', 'Plumber', 'plumber', 'Taps, pipes, leaks, bathroom fittings, and drainage', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111103', 'Painter', 'painter', 'Interior and exterior wall painting and touch-ups', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111104', 'Cleaner', 'cleaner', 'Deep home, kitchen, bathroom, and sofa cleaning', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111105', 'Carpenter', 'carpenter', 'Furniture assembly, door locks, hinges, and woodwork', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111106', 'AC Repair', 'ac-repair', 'AC servicing, gas refill, installation, and diagnostics', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111107', 'Pest Control', 'pest-control', 'Cockroach, termite, mosquito, and general pest treatment', NULL, TRUE);

INSERT INTO services (id, category_id, name, description, pricing_type, base_price, unit, duration_minutes, active)
VALUES
    ('22222222-2222-2222-2222-222222222101', '11111111-1111-1111-1111-111111111101', '[Sample] Ceiling Fan Installation & Repair', 'Standard ceiling fan mounting, regulator check, or capacitor replacement.', 'FIXED', 349.00, 'per fan', 45, TRUE),
    ('22222222-2222-2222-2222-222222222102', '11111111-1111-1111-1111-111111111102', '[Sample] Tap & Pipe Leak Fix', 'Diagnose and fix leaking taps, angle valves, or sink drain pipes.', 'FIXED', 299.00, 'per visit', 45, TRUE),
    ('22222222-2222-2222-2222-222222222103', '11111111-1111-1111-1111-111111111103', '[Sample] Interior Wall Painting', 'Two-coat emulsion painting including primer and minor putty touch-up.', 'PER_SQFT', 22.00, 'per sq ft', NULL, TRUE),
    ('22222222-2222-2222-2222-222222222104', '11111111-1111-1111-1111-111111111104', '[Sample] Deep Home Cleaning', 'Thorough floor scrubbing, bathroom descaling, and kitchen degreasing.', 'FIXED', 1999.00, 'per 2BHK', 180, TRUE),
    ('22222222-2222-2222-2222-222222222105', '11111111-1111-1111-1111-111111111105', '[Sample] Door Hinge & Lock Repair', 'Alignment, hinge tightening, and mortise lock replacement.', 'HOURLY', 399.00, 'per hour', 60, TRUE),
    ('22222222-2222-2222-2222-222222222106', '11111111-1111-1111-1111-111111111106', '[Sample] Split AC Foam Jet Service', 'Indoor and outdoor unit deep wash, filter cleaning, and cooling check.', 'FIXED', 599.00, 'per unit', 60, TRUE),
    ('22222222-2222-2222-2222-222222222107', '11111111-1111-1111-1111-111111111107', '[Sample] General Pest Control Inspection', 'On-site inspection and treatment plan for ants, cockroaches, and silverfish.', 'QUOTE', 0.00, 'inspection', 45, TRUE);
