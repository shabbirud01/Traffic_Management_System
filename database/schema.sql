-- Smart Traffic Enforcement and Management Platform
-- Supabase PostgreSQL Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Junctions table
CREATE TABLE junctions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Traffic logs table
CREATE TABLE traffic_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    junction_id UUID NOT NULL REFERENCES junctions(id) ON DELETE CASCADE,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    cars INTEGER NOT NULL DEFAULT 0,
    bikes INTEGER NOT NULL DEFAULT 0,
    buses INTEGER NOT NULL DEFAULT 0,
    trucks INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    density VARCHAR(10) NOT NULL CHECK (density IN ('Low', 'Medium', 'High')),
    green_time INTEGER NOT NULL DEFAULT 30,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Violations table (updated with violation_type, number_plate, vehicle_image_url)
CREATE TABLE violations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    junction_id UUID NOT NULL REFERENCES junctions(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(50) NOT NULL,
    violation_type VARCHAR(50) NOT NULL DEFAULT 'unknown'
        CHECK (violation_type IN ('wrong_lane', 'illegal_turn', 'overspeeding', 'red_light', 'unknown')),
    number_plate VARCHAR(20),
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    image_url TEXT,
    vehicle_image_url TEXT,
    speed_kmh NUMERIC(6,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'viewer')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Challans table (fine tickets for violations)
CREATE TABLE challans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    violation_id UUID REFERENCES violations(id) ON DELETE CASCADE,
    junction_id UUID NOT NULL REFERENCES junctions(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(50) NOT NULL,
    violation_type VARCHAR(50) NOT NULL,
    number_plate VARCHAR(20),
    fine_amount NUMERIC(10,2) NOT NULL DEFAULT 500.00,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'disputed', 'cancelled')),
    vehicle_image_url TEXT,
    snapshot_url TEXT,
    issued_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_traffic_logs_junction ON traffic_logs(junction_id);
CREATE INDEX idx_traffic_logs_timestamp ON traffic_logs(timestamp);
CREATE INDEX idx_violations_junction ON violations(junction_id);
CREATE INDEX idx_violations_timestamp ON violations(timestamp);
CREATE INDEX idx_violations_type ON violations(violation_type);
CREATE INDEX idx_violations_plate ON violations(number_plate);
CREATE INDEX idx_challans_junction ON challans(junction_id);
CREATE INDEX idx_challans_plate ON challans(number_plate);
CREATE INDEX idx_challans_status ON challans(status);
CREATE INDEX idx_challans_issued ON challans(issued_at);

-- Seed data: sample junctions
INSERT INTO junctions (name, location) VALUES
    ('Junction A', 'Main Street & 1st Avenue'),
    ('Junction B', 'Highway 5 & Oak Road'),
    ('Junction C', 'Park Lane & River Drive');

-- Migration helper: if you already have the old schema, run this instead:
-- ALTER TABLE violations ADD COLUMN IF NOT EXISTS violation_type VARCHAR(50) NOT NULL DEFAULT 'unknown';
-- ALTER TABLE violations ADD COLUMN IF NOT EXISTS number_plate VARCHAR(20);
-- ALTER TABLE violations ADD COLUMN IF NOT EXISTS vehicle_image_url TEXT;
-- ALTER TABLE violations ADD COLUMN IF NOT EXISTS speed_kmh NUMERIC(6,2);
-- ALTER TABLE violations ADD CONSTRAINT violations_type_check CHECK (violation_type IN ('wrong_lane', 'illegal_turn', 'overspeeding', 'unknown'));
-- CREATE INDEX IF NOT EXISTS idx_violations_type ON violations(violation_type);
-- CREATE INDEX IF NOT EXISTS idx_violations_plate ON violations(number_plate);
