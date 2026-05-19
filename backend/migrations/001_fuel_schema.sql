-- =========================================================
-- Keba Pay Fuel Module Schema
-- Migration: 001_fuel_schema.sql
-- Purpose: Create clean fuel payment system tables, constraints, and indexes
-- =========================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================================
-- Safe cleanup for fuel module only
-- Do NOT drop users, wallets, transactions, audit_logs, notifications
-- =========================================================

DROP TABLE IF EXISTS fuel_ebm_receipts CASCADE;
DROP TABLE IF EXISTS fuel_payments CASCADE;
DROP TABLE IF EXISTS fuel_payment_requests CASCADE;
DROP TABLE IF EXISTS station_attendants CASCADE;
DROP TABLE IF EXISTS gas_station_branches CASCADE;
DROP TABLE IF EXISTS gas_companies CASCADE;

DROP TYPE IF EXISTS fuel_request_status CASCADE;

-- =========================================================
-- Types
-- =========================================================

CREATE TYPE fuel_request_status AS ENUM (
  'pending',
  'paid',
  'expired',
  'cancelled'
);

-- =========================================================
-- Gas companies
-- =========================================================

CREATE TABLE gas_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  name VARCHAR(150) NOT NULL,
  registration_number VARCHAR(100),

  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,

  is_active BOOLEAN DEFAULT TRUE NOT NULL,

  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX idx_gas_companies_owner
ON gas_companies(owner_user_id);

CREATE INDEX idx_gas_companies_name
ON gas_companies(name);

-- =========================================================
-- Gas station branches
-- =========================================================

CREATE TABLE gas_station_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  company_id UUID NOT NULL
    REFERENCES gas_companies(id) ON DELETE CASCADE,

  wallet_id UUID NOT NULL
    REFERENCES wallets(id) ON DELETE RESTRICT,

  branch_name VARCHAR(150) NOT NULL,
  branch_code VARCHAR(30) NOT NULL UNIQUE,

  location VARCHAR(150),
  district VARCHAR(100),

  is_active BOOLEAN DEFAULT TRUE NOT NULL,

  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX idx_gas_station_branches_branch_code_unique
ON gas_station_branches(branch_code);

CREATE INDEX idx_gas_station_branches_company_id
ON gas_station_branches(company_id);

CREATE INDEX idx_gas_station_branches_wallet_id
ON gas_station_branches(wallet_id);

-- =========================================================
-- Station attendants / branch managers
-- =========================================================

CREATE TABLE station_attendants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  branch_id UUID NOT NULL
    REFERENCES gas_station_branches(id) ON DELETE CASCADE,

  user_id UUID NOT NULL
    REFERENCES users(id) ON DELETE CASCADE,

  role VARCHAR(50) DEFAULT 'attendant' NOT NULL
    CHECK (role IN ('attendant', 'branch_manager')),

  is_active BOOLEAN DEFAULT TRUE NOT NULL,

  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,

  CONSTRAINT station_attendants_branch_user_unique
    UNIQUE (branch_id, user_id)
);

CREATE INDEX idx_station_attendants_user_branch
ON station_attendants(user_id, branch_id);

CREATE INDEX idx_station_attendants_branch_role
ON station_attendants(branch_id, role);

CREATE INDEX idx_station_attendants_branch_active
ON station_attendants(branch_id, is_active);

-- =========================================================
-- Fuel payment requests
-- Created by station portal attendant/manager
-- Paid later by driver through QR
-- =========================================================

CREATE TABLE fuel_payment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  branch_id UUID NOT NULL
    REFERENCES gas_station_branches(id) ON DELETE RESTRICT,

  attendant_id UUID
    REFERENCES station_attendants(id) ON DELETE SET NULL,

  amount NUMERIC(14, 2) NOT NULL
    CHECK (amount > 0),

  fuel_type VARCHAR(20) NOT NULL
    CHECK (fuel_type IN ('petrol', 'diesel')),

  pump_number VARCHAR(50),

  status fuel_request_status DEFAULT 'pending' NOT NULL,

  expires_at TIMESTAMPTZ,

  paid_by_user_id UUID
    REFERENCES users(id) ON DELETE SET NULL,

  paid_transaction_id UUID
    REFERENCES transactions(id) ON DELETE SET NULL,

  paid_at TIMESTAMPTZ,

  metadata JSONB DEFAULT '{}'::jsonb NOT NULL,

  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX idx_fuel_payment_requests_branch_status
ON fuel_payment_requests(branch_id, status);

CREATE INDEX idx_fuel_payment_requests_branch_created_at
ON fuel_payment_requests(branch_id, created_at DESC);

CREATE INDEX idx_fuel_payment_requests_attendant_id
ON fuel_payment_requests(attendant_id);

CREATE INDEX idx_fuel_payment_requests_paid_by_user_id
ON fuel_payment_requests(paid_by_user_id);

CREATE INDEX idx_fuel_payment_requests_paid_transaction_id
ON fuel_payment_requests(paid_transaction_id);

-- =========================================================
-- Fuel payments
-- Final completed fuel payment records
-- Created for manual fuel pay and QR fuel pay
-- =========================================================

CREATE TABLE fuel_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  driver_user_id UUID NOT NULL
    REFERENCES users(id) ON DELETE RESTRICT,

  branch_id UUID NOT NULL
    REFERENCES gas_station_branches(id) ON DELETE RESTRICT,

  station_wallet_id UUID
    REFERENCES wallets(id) ON DELETE RESTRICT,

  fuel_request_id UUID
    REFERENCES fuel_payment_requests(id) ON DELETE SET NULL,

  transaction_id UUID NOT NULL
    REFERENCES transactions(id) ON DELETE RESTRICT,

  amount NUMERIC(14, 2) NOT NULL
    CHECK (amount > 0),

  fuel_type VARCHAR(20) NOT NULL
    CHECK (fuel_type IN ('petrol', 'diesel')),

  payment_method VARCHAR(20) NOT NULL
    CHECK (payment_method IN ('manual', 'qr')),

  status VARCHAR(30) DEFAULT 'completed' NOT NULL
    CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),

  metadata JSONB DEFAULT '{}'::jsonb NOT NULL,

  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);


CREATE INDEX idx_fuel_payments_station_wallet_id
ON fuel_payments(station_wallet_id);

CREATE INDEX idx_fuel_payments_fuel_request_id
ON fuel_payments(fuel_request_id);
CREATE INDEX idx_fuel_payments_driver_user_id
ON fuel_payments(driver_user_id);

CREATE INDEX idx_fuel_payments_branch_created_at
ON fuel_payments(branch_id, created_at DESC);

CREATE INDEX idx_fuel_payments_transaction_id
ON fuel_payments(transaction_id);


CREATE INDEX idx_fuel_payments_payment_method
ON fuel_payments(payment_method);

CREATE INDEX idx_fuel_payments_fuel_type
ON fuel_payments(fuel_type);

-- =========================================================
-- Transaction idempotency protection
-- Protects money-moving operations from duplicate processing
-- =========================================================
ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS reference VARCHAR(30);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_reference_unique
ON transactions(reference)
WHERE reference IS NOT NULL;

ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_idempotency_key_unique
ON transactions(idempotency_key)
WHERE idempotency_key IS NOT NULL;

-- =========================================================
-- Optional future EBM/RRA fiscal receipt support
-- Created now as placeholder-ready, but not used until integration later
-- =========================================================

CREATE TABLE fuel_ebm_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  fuel_payment_id UUID NOT NULL UNIQUE
    REFERENCES fuel_payments(id) ON DELETE RESTRICT,

  transaction_id UUID NOT NULL
    REFERENCES transactions(id) ON DELETE RESTRICT,

  branch_id UUID NOT NULL
    REFERENCES gas_station_branches(id) ON DELETE RESTRICT,

  taxpayer_tin VARCHAR(30),
  bhf_id VARCHAR(20),

  ebm_invoice_number VARCHAR(100),
  ebm_receipt_number VARCHAR(100),
  ebm_signature TEXT,
  ebm_internal_data TEXT,
  ebm_qr_url TEXT,

  status VARCHAR(30) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'submitted', 'accepted', 'failed', 'retrying')),

  request_payload JSONB,
  response_payload JSONB,
  error_message TEXT,

  submitted_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX idx_fuel_ebm_receipts_branch_id
ON fuel_ebm_receipts(branch_id);

CREATE INDEX idx_fuel_ebm_receipts_status
ON fuel_ebm_receipts(status);

CREATE INDEX idx_fuel_ebm_receipts_transaction_id
ON fuel_ebm_receipts(transaction_id);

-- =========================================================
-- Verification helpers
-- =========================================================

SELECT
  to_regclass('public.gas_companies') AS gas_companies,
  to_regclass('public.gas_station_branches') AS gas_station_branches,
  to_regclass('public.station_attendants') AS station_attendants,
  to_regclass('public.fuel_payment_requests') AS fuel_payment_requests,
  to_regclass('public.fuel_payments') AS fuel_payments,
  to_regclass('public.fuel_ebm_receipts') AS fuel_ebm_receipts;