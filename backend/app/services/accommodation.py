"""Accommodation rules: dates, pricing and the demo payment gateway.

Pure functions where possible - no Flask, no request - so they can be tested
directly. The two that touch the database (`occupied_beds`, `available_beds`)
take the ward and the dates and nothing else.

THE PAYMENT GATEWAY HERE IS A DEMONSTRATION. No bKash, Nagad, Rocket or bank
API is called and no money moves. It reproduces the *shape* of those flows
(choose a method, enter the account, confirm with an OTP and a PIN) so the
product can be demonstrated end to end. Replace `demo_gateway` with a real
merchant integration before any production use.
"""

import re
import secrets
from datetime import UTC, date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func

from ..extensions import db
from ..models.accommodation import AccommodationBooking, Ward

# ------------------------------------------------------------------ rules

#: Unpaid bookings keep their beds this long. Short enough that an abandoned
#: checkout does not block a bed someone else urgently needs.
HOLD_MINUTES = 15
MAX_NIGHTS = 30
MAX_ADVANCE_DAYS = 90
#: Hospital service charge on the bed charge, as a percentage.
SERVICE_CHARGE_PERCENT = Decimal("5")
#: A paid booking can be cancelled with a full refund up to this long before
#: check-in. Closer than that, the clinic has already held the bed.
FREE_CANCELLATION_HOURS = 24

CENT = Decimal("0.01")


class RuleError(Exception):
    """A request the rules refuse. The message is shown to the patient."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


def money(value) -> Decimal:
    return Decimal(str(value)).quantize(CENT, rounding=ROUND_HALF_UP)


def today_bd() -> date:
    """Today's date in Bangladesh (UTC+6, no daylight saving)."""
    return (datetime.now(UTC) + timedelta(hours=6)).date()


def parse_date(value, field: str) -> date:
    try:
        return date.fromisoformat(str(value))
    except (TypeError, ValueError):
        raise RuleError(f"{field} must be a date like 2026-12-31.") from None


def validate_stay(check_in: date, check_out: date, beds: int, ward: Ward | None = None) -> int:
    """Return the number of nights, or raise RuleError."""
    today = today_bd()
    if check_in < today:
        raise RuleError("Check-in cannot be in the past.")
    if check_in > today + timedelta(days=MAX_ADVANCE_DAYS):
        raise RuleError(f"You can book at most {MAX_ADVANCE_DAYS} days ahead.")
    nights = (check_out - check_in).days
    if nights < 1:
        raise RuleError("Check-out must be after check-in.")
    if nights > MAX_NIGHTS:
        raise RuleError(f"A single booking can cover at most {MAX_NIGHTS} nights.")
    if beds < 1:
        raise RuleError("Choose at least one bed.")
    if ward is not None and beds > ward.max_beds_per_booking:
        raise RuleError(
            f"{ward.name} allows at most {ward.max_beds_per_booking} bed(s) per booking."
        )
    return nights


def quote(ward: Ward, nights: int, beds: int) -> dict:
    """Itemised cost. All Decimal, rounded once per line."""
    rate = money(ward.price_per_night)
    bed_charge = money(rate * beds * nights)
    service = money(bed_charge * SERVICE_CHARGE_PERCENT / 100)
    admission = money(ward.clinic.admission_fee)
    total = money(bed_charge + service + admission)
    return {
        "price_per_night": rate,
        "beds": beds,
        "nights": nights,
        "bed_charge": bed_charge,
        "service_charge_percent": SERVICE_CHARGE_PERCENT,
        "service_charge": service,
        "admission_fee": admission,
        "total": total,
    }


# ------------------------------------------------------------ availability


def hold_cutoff() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None) - timedelta(minutes=HOLD_MINUTES)


def expire_stale_holds() -> int:
    """Mark unpaid bookings whose hold ran out. Called lazily, on reads."""
    stale = AccommodationBooking.query.filter(
        AccommodationBooking.status == AccommodationBooking.STATUS_PENDING,
        AccommodationBooking.created_at < hold_cutoff(),
    ).all()
    for booking in stale:
        booking.status = AccommodationBooking.STATUS_EXPIRED
    if stale:
        db.session.commit()
    return len(stale)


def occupied_beds(ward_id: int, night: date) -> int:
    """Beds in use on the night that starts on `night`."""
    live = (AccommodationBooking.status == AccommodationBooking.STATUS_CONFIRMED) | (
        (AccommodationBooking.status == AccommodationBooking.STATUS_PENDING)
        & (AccommodationBooking.created_at >= hold_cutoff())
    )
    used = (
        db.session.query(func.coalesce(func.sum(AccommodationBooking.beds), 0))
        .filter(
            AccommodationBooking.ward_id == ward_id,
            live,
            AccommodationBooking.check_in <= night,
            AccommodationBooking.check_out > night,
        )
        .scalar()
    )
    return int(used or 0)


def available_beds(ward: Ward, check_in: date, check_out: date) -> int:
    """Beds free on EVERY night of the stay - the tightest night decides."""
    if not ward.is_active:
        return 0
    tightest = ward.total_beds
    night = check_in
    while night < check_out:
        tightest = min(tightest, ward.total_beds - occupied_beds(ward.id, night))
        night += timedelta(days=1)
    return max(tightest, 0)


def availability_state(available: int, total: int) -> str:
    if total <= 0 or available <= 0:
        return "full"
    if available / total <= 0.25 or available <= 2:
        return "limited"
    return "available"


# ---------------------------------------------------------- demo gateway

DEMO_OTP = "123456"
MAX_OTP_ATTEMPTS = 3
#: An account that ends with these digits is told it has too little balance,
#: so the failure path can be demonstrated on purpose.
DEMO_LOW_BALANCE_SUFFIX = "00"
#: A PIN made only of zeros (0000 / 00000) is rejected as wrong, for the same reason.

BANKS = (
    "Sonali Bank",
    "Janata Bank",
    "Agrani Bank",
    "Rupali Bank",
    "Islami Bank Bangladesh",
    "Dutch-Bangla Bank",
    "BRAC Bank",
    "City Bank",
    "Eastern Bank",
    "Rajshahi Krishi Unnayan Bank",
)

_WALLET_NUMBER = re.compile(r"^01[3-9]\d{8}$")
_ROCKET_NUMBER = re.compile(r"^01[3-9]\d{8,9}$")  # Rocket appends a check digit
_BANK_ACCOUNT = re.compile(r"^\d{8,17}$")

METHODS = {
    "bkash": {
        "label": "bKash",
        "kind": "wallet",
        "color": "#e2136e",
        "pin_digits": "5",
        "account_label": "bKash account number",
        "placeholder": "01XXXXXXXXX",
        "pattern": _WALLET_NUMBER,
    },
    "nagad": {
        "label": "Nagad",
        "kind": "wallet",
        "color": "#f6921e",
        "pin_digits": "4",
        "account_label": "Nagad account number",
        "placeholder": "01XXXXXXXXX",
        "pattern": _WALLET_NUMBER,
    },
    "rocket": {
        "label": "Rocket",
        "kind": "wallet",
        "color": "#8c3494",
        "pin_digits": "4",
        "account_label": "Rocket account number",
        "placeholder": "01XXXXXXXXX or 01XXXXXXXXXX",
        "pattern": _ROCKET_NUMBER,
    },
    "bank": {
        "label": "Bank transfer",
        "kind": "bank",
        "color": "#0369a1",
        "pin_digits": None,
        "account_label": "Bank account number",
        "placeholder": "8 to 17 digits",
        "pattern": _BANK_ACCOUNT,
    },
}


def public_methods() -> list[dict]:
    return [
        {
            "id": key,
            "label": spec["label"],
            "kind": spec["kind"],
            "color": spec["color"],
            "pin_digits": spec["pin_digits"],
            "account_label": spec["account_label"],
            "placeholder": spec["placeholder"],
        }
        for key, spec in METHODS.items()
    ]


def validate_account(method: str, account: str, bank_name: str | None) -> tuple[str, str | None]:
    """Return (digits, bank) or raise RuleError."""
    spec = METHODS.get(method)
    if spec is None:
        raise RuleError("Choose bKash, Nagad, Rocket or bank transfer.")
    digits = re.sub(r"[\s-]", "", str(account or ""))
    if not spec["pattern"].match(digits):
        raise RuleError(f"Enter a valid {spec['account_label'].lower()}.")
    bank = None
    if spec["kind"] == "bank":
        if bank_name not in BANKS:
            raise RuleError("Choose your bank from the list.")
        bank = bank_name
    return digits, bank


def mask_account(digits: str) -> str:
    if len(digits) <= 6:
        return "*" * len(digits)
    return f"{digits[:3]}{'*' * (len(digits) - 7)}{digits[-4:]}"


def new_trx_id(method: str) -> str:
    prefix = {"bkash": "BK", "nagad": "NG", "rocket": "RK", "bank": "BN"}[method]
    return f"{prefix}{secrets.token_hex(4).upper()}"


def new_reference() -> str:
    # No 0/O/1/I so it can be read out over the phone.
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "CB-" + "".join(secrets.choice(alphabet) for _ in range(6))


def check_credentials(method: str, account_digits: str, otp: str, pin: str | None) -> str | None:
    """Return a failure reason, or None when the demo gateway would approve.

    Wrong OTPs are handled by the caller (they count attempts); this returns
    reasons for the other outcomes only.
    """
    spec = METHODS[method]
    if str(otp or "").strip() != DEMO_OTP:
        return "otp"
    if spec["kind"] == "wallet":
        pin = str(pin or "")
        if not pin.isdigit() or len(pin) != int(spec["pin_digits"]):
            return f"Enter your {spec['pin_digits']}-digit {spec['label']} PIN."
        if set(pin) == {"0"}:  # 0000 / 00000: the demo "wrong PIN"
            return "Incorrect PIN."
    if account_digits.endswith(DEMO_LOW_BALANCE_SUFFIX):
        return "Insufficient balance in this account."
    return None
