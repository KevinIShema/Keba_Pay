-- =========================================================
-- Keba Pay Company Onboarding
-- Migration: 002_company_onboarding.sql
-- Purpose: approval workflow for self-serve gas company signup
-- Default 'approved' preserves today's behavior for existing rows
-- and the existing admin-created-company flow (still auto-approved).
-- =========================================================

ALTER TABLE gas_companies
  ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'approved'
    CHECK (status IN ('pending', 'approved', 'suspended', 'rejected')),
  ADD COLUMN approved_at TIMESTAMPTZ,
  ADD COLUMN approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN rejection_reason TEXT;
