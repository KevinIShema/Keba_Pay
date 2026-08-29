-- =========================================================
-- Keba Pay Base Schema
-- Migration: 000_base_schema.sql
-- Purpose: users, wallets, transactions, audit_logs, notifications,
--          cashback_rules, cashback_rewards
-- Reconstructed from the local dev database schema (keba_pay) on 2026-08-25
-- since this schema was never committed to the repo.
-- =========================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE txn_type AS ENUM (
  'deposit',
  'withdrawal',
  'transfer',
  'fee',
  'adjustment',
  'airtime',
  'fuel_payment'
);

CREATE TYPE txn_status AS ENUM (
  'pending',
  'completed',
  'failed',
  'cancelled'
);

-- =========================================================
-- Users
-- =========================================================

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(100) NOT NULL,
  phone_number VARCHAR(20) NOT NULL,
  email VARCHAR(254),
  password_hash TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  role VARCHAR(32) NOT NULL DEFAULT 'user',
  last_login TIMESTAMPTZ,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  kyc_status VARCHAR(30) NOT NULL DEFAULT 'unverified',
  kyc_verified_at TIMESTAMPTZ,
  locked_until TIMESTAMPTZ,
  transaction_pin_hash TEXT,
  transaction_pin_set BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT users_email_key UNIQUE (email),
  CONSTRAINT users_phone_number_key UNIQUE (phone_number),
  CONSTRAINT phone_format CHECK (char_length(phone_number::text) <= 20)
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_phone ON users(phone_number);

-- =========================================================
-- Wallets
-- =========================================================

CREATE TABLE wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  currency CHAR(3) NOT NULL DEFAULT 'RWF',
  balance BIGINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  cashback_balance BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT wallets_user_currency_unique UNIQUE (user_id, currency),
  CONSTRAINT positive_balance CHECK (balance >= 0)
);

CREATE INDEX idx_wallets_user ON wallets(user_id);

-- =========================================================
-- Transactions
-- =========================================================

CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  related_wallet_id UUID,
  amount BIGINT NOT NULL,
  type txn_type NOT NULL,
  status txn_status NOT NULL DEFAULT 'pending',
  idempotency_key TEXT,
  provider_reference TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  reference VARCHAR(30),
  CONSTRAINT amount_positive CHECK (amount > 0)
);

CREATE UNIQUE INDEX idx_transactions_idempotency_key_unique ON transactions(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX idx_transactions_reference_unique ON transactions(reference) WHERE reference IS NOT NULL;
CREATE INDEX idx_txn_idempotency ON transactions(idempotency_key);
CREATE UNIQUE INDEX idx_txn_idempotency_unique ON transactions(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX idx_txn_status ON transactions(status);
CREATE INDEX idx_txn_wallet ON transactions(wallet_id);

-- =========================================================
-- Audit logs
-- =========================================================

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  ip_address VARCHAR(100),
  user_agent TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);

-- =========================================================
-- Notifications
-- =========================================================

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(50) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_read ON notifications(is_read);
CREATE INDEX idx_notifications_user ON notifications(user_id);

-- =========================================================
-- Cashback
-- =========================================================

CREATE TABLE cashback_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  transaction_type txn_type NOT NULL,
  percentage NUMERIC(5,2) NOT NULL,
  max_cashback BIGINT NOT NULL,
  min_transaction_amount BIGINT NOT NULL DEFAULT 0,
  daily_user_cap BIGINT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cashback_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  transaction_id UUID REFERENCES transactions(id),
  amount BIGINT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'earned',
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
