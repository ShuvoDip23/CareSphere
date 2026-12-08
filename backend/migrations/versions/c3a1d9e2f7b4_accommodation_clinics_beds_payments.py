"""accommodation: clinics, wards, bookings and demo payments

Revision ID: c3a1d9e2f7b4
Revises: 1a2b3c4d5e6f
Create Date: 2026-12-08 12:00:00.000000

"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "c3a1d9e2f7b4"
down_revision = "1a2b3c4d5e6f"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "clinics",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=140), nullable=False),
        sa.Column("area", sa.String(length=120), nullable=False),
        sa.Column("address", sa.String(length=240), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("description", sa.String(length=600), nullable=False),
        sa.Column("facilities", sa.String(length=400), nullable=False),
        sa.Column("rating", sa.Float(), nullable=False),
        sa.Column("review_count", sa.Integer(), nullable=False),
        sa.Column("open_24h", sa.Boolean(), nullable=False),
        sa.Column("admission_fee", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_clinics_name"), "clinics", ["name"], unique=False)

    op.create_table(
        "wards",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("clinic_id", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(length=20), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("total_beds", sa.Integer(), nullable=False),
        sa.Column("price_per_night", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("max_beds_per_booking", sa.Integer(), nullable=False),
        sa.Column("amenities", sa.String(length=400), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.CheckConstraint("total_beds >= 0", name="ck_ward_total_beds"),
        sa.CheckConstraint("price_per_night >= 0", name="ck_ward_price"),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_wards_clinic_id"), "wards", ["clinic_id"], unique=False)
    op.create_index(op.f("ix_wards_category"), "wards", ["category"], unique=False)

    op.create_table(
        "accommodation_bookings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("reference", sa.String(length=20), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("ward_id", sa.Integer(), nullable=False),
        sa.Column("patient_name", sa.String(length=100), nullable=False),
        sa.Column("patient_age", sa.Integer(), nullable=False),
        sa.Column("contact_phone", sa.String(length=30), nullable=False),
        sa.Column("note", sa.String(length=300), nullable=True),
        sa.Column("check_in", sa.Date(), nullable=False),
        sa.Column("check_out", sa.Date(), nullable=False),
        sa.Column("beds", sa.Integer(), nullable=False),
        sa.Column("nights", sa.Integer(), nullable=False),
        sa.Column("price_per_night", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("bed_charge", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("service_charge", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("admission_fee", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("total", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("payment_status", sa.String(length=20), nullable=False),
        sa.Column("payment_method", sa.String(length=30), nullable=True),
        sa.Column("transaction_id", sa.String(length=40), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("paid_at", sa.DateTime(), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["ward_id"], ["wards.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_accommodation_bookings_reference"),
        "accommodation_bookings",
        ["reference"],
        unique=True,
    )
    op.create_index(
        op.f("ix_accommodation_bookings_user_id"), "accommodation_bookings", ["user_id"]
    )
    op.create_index(
        op.f("ix_accommodation_bookings_ward_id"), "accommodation_bookings", ["ward_id"]
    )
    op.create_index(
        op.f("ix_accommodation_bookings_check_in"), "accommodation_bookings", ["check_in"]
    )
    op.create_index(
        op.f("ix_accommodation_bookings_status"), "accommodation_bookings", ["status"]
    )

    op.create_table(
        "accommodation_payments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("booking_id", sa.Integer(), nullable=False),
        sa.Column("method", sa.String(length=20), nullable=False),
        sa.Column("bank_name", sa.String(length=60), nullable=True),
        sa.Column("account_masked", sa.String(length=30), nullable=False),
        sa.Column("amount", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("otp_attempts", sa.Integer(), nullable=False),
        sa.Column("trx_id", sa.String(length=40), nullable=False),
        sa.Column("failure_reason", sa.String(length=200), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("settled_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["booking_id"], ["accommodation_bookings.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("trx_id"),
    )
    op.create_index(
        op.f("ix_accommodation_payments_booking_id"), "accommodation_payments", ["booking_id"]
    )
    op.create_index(
        op.f("ix_accommodation_payments_status"), "accommodation_payments", ["status"]
    )


def downgrade():
    op.drop_table("accommodation_payments")
    op.drop_table("accommodation_bookings")
    op.drop_table("wards")
    op.drop_table("clinics")
