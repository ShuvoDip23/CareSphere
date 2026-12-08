"""Patient accommodation: clinics, their ward types, bookings and demo payments.

A *clinic* offers one or more *wards* (a general bed, a shared room, a private
cabin, an ICU bed...). Each ward has a fixed number of beds and a price per
night. A *booking* reserves some of those beds for a date range.

Availability is never stored. It is computed from the bookings that overlap the
requested nights, so there is no counter to drift out of sync when a booking is
cancelled, expires or is refunded.
"""

from datetime import UTC, datetime

from ..extensions import db

CATEGORIES = (
    "general",  # open ward bed
    "shared",  # 2-4 bed room
    "cabin",  # private cabin
    "vip",  # VIP / deluxe cabin
    "icu",  # intensive care
    "dialysis",  # dialysis / day-care chair
)


def _split(value: str | None) -> list[str]:
    return [item.strip() for item in (value or "").split(",") if item.strip()]


class Clinic(db.Model):
    __tablename__ = "clinics"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(140), nullable=False, index=True)
    area = db.Column(db.String(120), nullable=False)
    address = db.Column(db.String(240), nullable=False)
    phone = db.Column(db.String(30), nullable=False)
    description = db.Column(db.String(600), nullable=False, default="")
    #: Comma separated: "Pharmacy, Pathology lab, Generator backup"
    facilities = db.Column(db.String(400), nullable=False, default="")
    rating = db.Column(db.Float, nullable=False, default=0.0)
    review_count = db.Column(db.Integer, nullable=False, default=0)
    open_24h = db.Column(db.Boolean, nullable=False, default=False)
    #: Flat, one-off charge added to every admission at this clinic.
    admission_fee = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    wards = db.relationship(
        "Ward",
        backref="clinic",
        lazy="select",
        order_by="Ward.price_per_night",
        cascade="all, delete-orphan",
    )

    @property
    def facility_list(self) -> list[str]:
        return _split(self.facilities)


class Ward(db.Model):
    __tablename__ = "wards"
    __table_args__ = (
        db.CheckConstraint("total_beds >= 0", name="ck_ward_total_beds"),
        db.CheckConstraint("price_per_night >= 0", name="ck_ward_price"),
    )

    id = db.Column(db.Integer, primary_key=True)
    clinic_id = db.Column(db.Integer, db.ForeignKey("clinics.id"), nullable=False, index=True)
    category = db.Column(db.String(20), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)
    total_beds = db.Column(db.Integer, nullable=False)
    price_per_night = db.Column(db.Numeric(10, 2), nullable=False)
    #: Most beds one booking may take. An ICU bed is one patient, one bed.
    max_beds_per_booking = db.Column(db.Integer, nullable=False, default=2)
    amenities = db.Column(db.String(400), nullable=False, default="")
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    @property
    def amenity_list(self) -> list[str]:
        return _split(self.amenities)


class AccommodationBooking(db.Model):
    __tablename__ = "accommodation_bookings"

    STATUS_PENDING = "pending_payment"  # beds are held, nothing paid yet
    STATUS_CONFIRMED = "confirmed"
    STATUS_CANCELLED = "cancelled"
    STATUS_EXPIRED = "expired"  # the hold ran out before payment
    #: Statuses that occupy beds. A pending booking only counts while its hold
    #: is still alive; the availability query applies that cut-off.
    OCCUPYING = (STATUS_PENDING, STATUS_CONFIRMED)

    PAY_UNPAID = "unpaid"
    PAY_PAID = "paid"
    PAY_REFUNDED = "refunded"

    id = db.Column(db.Integer, primary_key=True)
    reference = db.Column(db.String(20), nullable=False, unique=True, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    ward_id = db.Column(db.Integer, db.ForeignKey("wards.id"), nullable=False, index=True)

    patient_name = db.Column(db.String(100), nullable=False)
    patient_age = db.Column(db.Integer, nullable=False)
    contact_phone = db.Column(db.String(30), nullable=False)
    note = db.Column(db.String(300), nullable=True)

    check_in = db.Column(db.Date, nullable=False, index=True)
    check_out = db.Column(db.Date, nullable=False)
    beds = db.Column(db.Integer, nullable=False, default=1)
    nights = db.Column(db.Integer, nullable=False)

    # Price snapshot. Editing a ward's price later must not change what a
    # patient was quoted - the same reason appointments keep fee_at_booking.
    price_per_night = db.Column(db.Numeric(10, 2), nullable=False)
    bed_charge = db.Column(db.Numeric(10, 2), nullable=False)
    service_charge = db.Column(db.Numeric(10, 2), nullable=False)
    admission_fee = db.Column(db.Numeric(10, 2), nullable=False)
    total = db.Column(db.Numeric(10, 2), nullable=False)

    status = db.Column(db.String(20), nullable=False, default=STATUS_PENDING, index=True)
    payment_status = db.Column(db.String(20), nullable=False, default=PAY_UNPAID)
    payment_method = db.Column(db.String(30), nullable=True)
    transaction_id = db.Column(db.String(40), nullable=True)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)
    paid_at = db.Column(db.DateTime, nullable=True)
    cancelled_at = db.Column(db.DateTime, nullable=True)

    patient = db.relationship("User", backref=db.backref("accommodation_bookings", lazy="dynamic"))
    ward = db.relationship("Ward", backref=db.backref("bookings", lazy="dynamic"))
    payments = db.relationship(
        "AccommodationPayment", backref="booking", lazy="select", order_by="AccommodationPayment.id"
    )

    @property
    def is_paid(self) -> bool:
        return self.payment_status == self.PAY_PAID


class AccommodationPayment(db.Model):
    """One row per payment attempt. Demo gateway only - no real money moves."""

    __tablename__ = "accommodation_payments"

    STATUS_INITIATED = "initiated"
    STATUS_PAID = "paid"
    STATUS_FAILED = "failed"

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(
        db.Integer, db.ForeignKey("accommodation_bookings.id"), nullable=False, index=True
    )
    method = db.Column(db.String(20), nullable=False)
    bank_name = db.Column(db.String(60), nullable=True)
    #: Masked on arrival ("017****5678"). The full number is never stored.
    account_masked = db.Column(db.String(30), nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    currency = db.Column(db.String(3), nullable=False, default="BDT")
    status = db.Column(db.String(20), nullable=False, default=STATUS_INITIATED, index=True)
    otp_attempts = db.Column(db.Integer, nullable=False, default=0)
    trx_id = db.Column(db.String(40), nullable=False, unique=True)
    failure_reason = db.Column(db.String(200), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)
    settled_at = db.Column(db.DateTime, nullable=True)
