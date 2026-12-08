"""Patient accommodation API: find a clinic bed, see the cost, book, pay (demo).

Reading clinics and quotes is public. Booking, paying and cancelling need a
login and are scoped to the booking's owner. Bed counts are always derived
from bookings (see services/accommodation.py), never stored.
"""

from datetime import UTC, datetime, timedelta

from flask import Blueprint, jsonify, request
from sqlalchemy import func

from ...extensions import db
from ...models.accommodation import (
    CATEGORIES,
    AccommodationBooking,
    AccommodationPayment,
    Clinic,
    Ward,
)
from ...models.notification import Notification
from ...services import accommodation as rules
from ...services.accommodation import RuleError
from ...utils.security import admin_required, current_user, login_required

accommodation_bp = Blueprint("accommodation", __name__, url_prefix="/api/accommodation")

CATEGORY_LABELS = {
    "general": "General bed",
    "shared": "Shared room",
    "cabin": "Private cabin",
    "vip": "VIP cabin",
    "icu": "ICU bed",
    "dialysis": "Dialysis chair",
}


@accommodation_bp.errorhandler(RuleError)
def _rule_error(error: RuleError):
    return jsonify({"error": error.message}), error.status


# ---------------------------------------------------------------- helpers


def _stay_from(source, ward: Ward | None = None):
    """Read check_in / check_out / beds from query args or a JSON body."""
    today = rules.today_bd()
    raw_in = source.get("check_in") or today.isoformat()
    check_in = rules.parse_date(raw_in, "Check-in")
    raw_out = source.get("check_out")
    if raw_out:
        check_out = rules.parse_date(raw_out, "Check-out")
    else:
        try:
            nights = int(source.get("nights") or 1)
        except (TypeError, ValueError):
            raise RuleError("Nights must be a whole number.") from None
        check_out = check_in + timedelta(days=nights)
    try:
        beds = int(source.get("beds") or 1)
    except (TypeError, ValueError):
        raise RuleError("Beds must be a whole number.") from None
    nights = rules.validate_stay(check_in, check_out, beds, ward)
    return check_in, check_out, beds, nights


def _ward_dict(ward: Ward, check_in, check_out) -> dict:
    free = rules.available_beds(ward, check_in, check_out)
    return {
        "id": ward.id,
        "category": ward.category,
        "category_label": CATEGORY_LABELS.get(ward.category, ward.category.title()),
        "name": ward.name,
        "total_beds": ward.total_beds,
        "available_beds": free,
        "state": rules.availability_state(free, ward.total_beds),
        "price_per_night": float(ward.price_per_night),
        "max_beds_per_booking": ward.max_beds_per_booking,
        "amenities": ward.amenity_list,
        "is_active": ward.is_active,
    }


def _clinic_dict(clinic: Clinic, check_in, check_out, *, category=None, max_price=None) -> dict:
    wards = [w for w in clinic.wards if w.is_active]
    if category:
        wards = [w for w in wards if w.category == category]
    if max_price is not None:
        wards = [w for w in wards if float(w.price_per_night) <= max_price]
    ward_rows = [_ward_dict(w, check_in, check_out) for w in wards]
    return {
        "id": clinic.id,
        "name": clinic.name,
        "area": clinic.area,
        "address": clinic.address,
        "phone": clinic.phone,
        "description": clinic.description,
        "facilities": clinic.facility_list,
        "rating": clinic.rating,
        "review_count": clinic.review_count,
        "open_24h": clinic.open_24h,
        "admission_fee": float(clinic.admission_fee),
        "wards": ward_rows,
        "total_available": sum(w["available_beds"] for w in ward_rows),
        "total_beds": sum(w["total_beds"] for w in ward_rows),
        "from_price": min((w["price_per_night"] for w in ward_rows), default=None),
    }


def _money_dict(q: dict) -> dict:
    return {
        "price_per_night": float(q["price_per_night"]),
        "beds": q["beds"],
        "nights": q["nights"],
        "bed_charge": float(q["bed_charge"]),
        "service_charge_percent": float(q["service_charge_percent"]),
        "service_charge": float(q["service_charge"]),
        "admission_fee": float(q["admission_fee"]),
        "total": float(q["total"]),
    }


def _payment_dict(payment: AccommodationPayment) -> dict:
    return {
        "id": payment.id,
        "method": payment.method,
        "bank_name": payment.bank_name,
        "account": payment.account_masked,
        "amount": float(payment.amount),
        "status": payment.status,
        "trx_id": payment.trx_id,
        "failure_reason": payment.failure_reason,
        "created_at": payment.created_at.isoformat() if payment.created_at else None,
    }


def _hold_seconds_left(booking: AccommodationBooking) -> int:
    if booking.status != AccommodationBooking.STATUS_PENDING:
        return 0
    created = booking.created_at.replace(tzinfo=None)
    expires = created + timedelta(minutes=rules.HOLD_MINUTES)
    left = (expires - datetime.now(UTC).replace(tzinfo=None)).total_seconds()
    return max(int(left), 0)


def _can_cancel(booking: AccommodationBooking) -> bool:
    if booking.status == AccommodationBooking.STATUS_PENDING:
        return True
    if booking.status != AccommodationBooking.STATUS_CONFIRMED:
        return False
    check_in = datetime.combine(booking.check_in, datetime.min.time())
    now_bd = datetime.now(UTC).replace(tzinfo=None) + timedelta(hours=6)
    return check_in - now_bd >= timedelta(hours=rules.FREE_CANCELLATION_HOURS)


def _booking_dict(booking: AccommodationBooking, *, with_payments=False) -> dict:
    ward = booking.ward
    clinic = ward.clinic
    data = {
        "id": booking.id,
        "reference": booking.reference,
        "status": booking.status,
        "payment_status": booking.payment_status,
        "payment_method": booking.payment_method,
        "transaction_id": booking.transaction_id,
        "clinic": {
            "id": clinic.id,
            "name": clinic.name,
            "area": clinic.area,
            "address": clinic.address,
            "phone": clinic.phone,
        },
        "ward": {"id": ward.id, "name": ward.name, "category": ward.category},
        "patient_name": booking.patient_name,
        "patient_age": booking.patient_age,
        "contact_phone": booking.contact_phone,
        "note": booking.note,
        "check_in": booking.check_in.isoformat(),
        "check_out": booking.check_out.isoformat(),
        "beds": booking.beds,
        "nights": booking.nights,
        "price_per_night": float(booking.price_per_night),
        "bed_charge": float(booking.bed_charge),
        "service_charge": float(booking.service_charge),
        "admission_fee": float(booking.admission_fee),
        "total": float(booking.total),
        "hold_seconds_left": _hold_seconds_left(booking),
        "can_cancel": _can_cancel(booking),
        "created_at": booking.created_at.isoformat() if booking.created_at else None,
        "paid_at": booking.paid_at.isoformat() if booking.paid_at else None,
    }
    if with_payments:
        data["payments"] = [_payment_dict(p) for p in booking.payments]
    return data


def _own_booking(booking_id: int) -> AccommodationBooking:
    booking = db.session.get(AccommodationBooking, booking_id)
    user = current_user()
    # 404 for someone else's booking, not 403: do not confirm it exists.
    if booking is None or booking.user_id != user.id:
        raise RuleError("Booking not found.", 404)
    return booking


# -------------------------------------------------------------- read-only


@accommodation_bp.get("/meta")
def meta():
    return jsonify(
        {
            "categories": [{"id": c, "label": CATEGORY_LABELS[c]} for c in CATEGORIES],
            "areas": [
                row[0]
                for row in db.session.query(Clinic.area)
                .filter(Clinic.is_active.is_(True))
                .distinct()
                .order_by(Clinic.area)
                .all()
            ],
            "methods": rules.public_methods(),
            "banks": list(rules.BANKS),
            "rules": {
                "hold_minutes": rules.HOLD_MINUTES,
                "max_nights": rules.MAX_NIGHTS,
                "max_advance_days": rules.MAX_ADVANCE_DAYS,
                "service_charge_percent": float(rules.SERVICE_CHARGE_PERCENT),
                "free_cancellation_hours": rules.FREE_CANCELLATION_HOURS,
                "demo_otp": rules.DEMO_OTP,
            },
            "today": rules.today_bd().isoformat(),
        }
    )


@accommodation_bp.get("/clinics")
def list_clinics():
    rules.expire_stale_holds()
    check_in, check_out, _beds, _nights = _stay_from(request.args)

    category = request.args.get("category") or None
    if category and category not in CATEGORIES:
        raise RuleError("Unknown room category.")
    area = (request.args.get("area") or "").strip()
    q = (request.args.get("q") or "").strip().lower()
    try:
        max_price = float(request.args["max_price"]) if request.args.get("max_price") else None
    except ValueError:
        raise RuleError("Maximum price must be a number.") from None
    only_available = request.args.get("available") in ("1", "true", "yes")
    open_24h = request.args.get("open_24h") in ("1", "true", "yes")
    min_beds = _beds

    query = Clinic.query.filter(Clinic.is_active.is_(True))
    if area:
        query = query.filter(Clinic.area == area)
    if open_24h:
        query = query.filter(Clinic.open_24h.is_(True))
    if q:
        like = f"%{q}%"
        query = query.filter(
            func.lower(Clinic.name).like(like)
            | func.lower(Clinic.area).like(like)
            | func.lower(Clinic.facilities).like(like)
        )

    clinics = []
    for clinic in query.all():
        row = _clinic_dict(clinic, check_in, check_out, category=category, max_price=max_price)
        if not row["wards"]:
            continue
        if only_available:
            row["wards"] = [w for w in row["wards"] if w["available_beds"] >= min_beds]
            if not row["wards"]:
                continue
            row["total_available"] = sum(w["available_beds"] for w in row["wards"])
        clinics.append(row)

    sort = request.args.get("sort") or "rating"
    if sort == "price":
        clinics.sort(key=lambda c: (c["from_price"] is None, c["from_price"]))
    elif sort == "availability":
        clinics.sort(key=lambda c: -c["total_available"])
    else:
        clinics.sort(key=lambda c: (-c["rating"], c["name"]))

    return jsonify(
        {
            "check_in": check_in.isoformat(),
            "check_out": check_out.isoformat(),
            "nights": (check_out - check_in).days,
            "clinics": clinics,
            "summary": {
                "clinics": len(clinics),
                "beds_free": sum(c["total_available"] for c in clinics),
                "cheapest": min(
                    (c["from_price"] for c in clinics if c["from_price"]), default=None
                ),
            },
        }
    )


@accommodation_bp.get("/clinics/<int:clinic_id>")
def get_clinic(clinic_id: int):
    rules.expire_stale_holds()
    clinic = db.session.get(Clinic, clinic_id)
    if clinic is None or not clinic.is_active:
        raise RuleError("Clinic not found.", 404)
    check_in, check_out, _beds, _nights = _stay_from(request.args)
    return jsonify(_clinic_dict(clinic, check_in, check_out))


@accommodation_bp.get("/quote")
def get_quote():
    rules.expire_stale_holds()
    ward = db.session.get(Ward, request.args.get("ward_id", type=int) or 0)
    if ward is None or not ward.is_active or not ward.clinic.is_active:
        raise RuleError("Room not found.", 404)
    check_in, check_out, beds, nights = _stay_from(request.args, ward)
    free = rules.available_beds(ward, check_in, check_out)
    return jsonify(
        {
            "ward": _ward_dict(ward, check_in, check_out),
            "check_in": check_in.isoformat(),
            "check_out": check_out.isoformat(),
            "bookable": free >= beds,
            "available_beds": free,
            "cost": _money_dict(rules.quote(ward, nights, beds)),
        }
    )


# --------------------------------------------------------------- bookings


def _clean_booking_fields(data: dict) -> dict:
    name = str(data.get("patient_name") or "").strip()
    if len(name) < 2 or len(name) > 100:
        raise RuleError("Enter the patient's full name.")
    try:
        age = int(data.get("patient_age"))
    except (TypeError, ValueError):
        raise RuleError("Enter the patient's age.") from None
    if not 0 <= age <= 120:
        raise RuleError("Enter a valid age.")
    phone = "".join(ch for ch in str(data.get("contact_phone") or "") if ch.isdigit() or ch == "+")
    digits = phone.lstrip("+")
    if not (10 <= len(digits) <= 15):
        raise RuleError("Enter a contact phone number the clinic can call.")
    note = str(data.get("note") or "").strip()[:300] or None
    return {"patient_name": name, "patient_age": age, "contact_phone": phone, "note": note}


@accommodation_bp.post("/bookings")
@login_required
def create_booking():
    rules.expire_stale_holds()
    data = request.get_json(silent=True) or {}
    fields = _clean_booking_fields(data)

    # Lock the ward row where the database supports it, so two requests for
    # the last bed are checked one after the other. SQLite ignores this and
    # serialises writes itself.
    ward = Ward.query.filter_by(id=int(data.get("ward_id") or 0)).with_for_update().one_or_none()
    if ward is None or not ward.is_active or not ward.clinic.is_active:
        raise RuleError("Room not found.", 404)

    check_in, check_out, beds, nights = _stay_from(data, ward)
    free = rules.available_beds(ward, check_in, check_out)
    if free < beds:
        left = "No beds are" if free == 0 else f"Only {free} bed(s) are"
        raise RuleError(f"{left} free for those dates. Try other dates or another room.", 409)

    cost = rules.quote(ward, nights, beds)
    booking = AccommodationBooking(
        reference=rules.new_reference(),
        user_id=current_user().id,
        ward_id=ward.id,
        check_in=check_in,
        check_out=check_out,
        beds=beds,
        nights=nights,
        price_per_night=cost["price_per_night"],
        bed_charge=cost["bed_charge"],
        service_charge=cost["service_charge"],
        admission_fee=cost["admission_fee"],
        total=cost["total"],
        **fields,
    )
    db.session.add(booking)
    db.session.commit()
    return jsonify({"booking": _booking_dict(booking)}), 201


@accommodation_bp.get("/bookings")
@login_required
def my_bookings():
    rules.expire_stale_holds()
    rows = (
        AccommodationBooking.query.filter_by(user_id=current_user().id)
        .order_by(AccommodationBooking.created_at.desc())
        .all()
    )
    return jsonify({"bookings": [_booking_dict(b) for b in rows]})


@accommodation_bp.get("/bookings/<int:booking_id>")
@login_required
def get_booking(booking_id: int):
    rules.expire_stale_holds()
    return jsonify({"booking": _booking_dict(_own_booking(booking_id), with_payments=True)})


@accommodation_bp.post("/bookings/<int:booking_id>/cancel")
@login_required
def cancel_booking(booking_id: int):
    booking = _own_booking(booking_id)
    if not _can_cancel(booking):
        raise RuleError(
            "This booking can no longer be cancelled online. "
            f"Free cancellation closes {rules.FREE_CANCELLATION_HOURS} hours before check-in; "
            "please call the clinic.",
            409,
        )
    was_paid = booking.is_paid
    booking.status = AccommodationBooking.STATUS_CANCELLED
    booking.cancelled_at = datetime.now(UTC)
    if was_paid:
        booking.payment_status = AccommodationBooking.PAY_REFUNDED
        Notification.enqueue(
            booking.user_id,
            kind="accommodation",
            title="Bed booking cancelled - refund started",
            message=(
                f"{booking.reference}: your booking at {booking.ward.clinic.name} was cancelled. "
                f"৳{float(booking.total):,.0f} will be returned to your "
                f"{booking.payment_method} account (demo)."
            ),
            dedupe_key=f"acc-cancel-{booking.id}",
        )
    db.session.commit()
    return jsonify({"booking": _booking_dict(booking, with_payments=True)})


# ------------------------------------------------------- demo payment flow


@accommodation_bp.post("/bookings/<int:booking_id>/pay/start")
@login_required
def pay_start(booking_id: int):
    rules.expire_stale_holds()
    booking = _own_booking(booking_id)
    if booking.is_paid:
        raise RuleError("This booking is already paid.", 409)
    if booking.status != AccommodationBooking.STATUS_PENDING:
        raise RuleError("This booking is no longer open for payment. Please book again.", 409)

    data = request.get_json(silent=True) or {}
    method = str(data.get("method") or "")
    digits, bank = rules.validate_account(method, data.get("account"), data.get("bank_name"))

    payment = AccommodationPayment(
        booking_id=booking.id,
        method=method,
        bank_name=bank,
        account_masked=rules.mask_account(digits),
        amount=booking.total,
        trx_id=rules.new_trx_id(method),
    )
    db.session.add(payment)
    db.session.commit()
    # The account number is not stored, so the confirm step re-sends it and it
    # is checked again. Nothing sensitive is kept between the two calls.
    return (
        jsonify(
            {
                "payment": _payment_dict(payment),
                "step": "otp",
                "demo_hint": (
                    f"DEMO: no SMS is sent. Use OTP {rules.DEMO_OTP}. "
                    "An account ending in 00 shows an insufficient-balance failure; "
                    "a PIN of all zeros shows a wrong-PIN failure."
                ),
            }
        ),
        201,
    )


@accommodation_bp.post("/bookings/<int:booking_id>/pay/confirm")
@login_required
def pay_confirm(booking_id: int):
    rules.expire_stale_holds()
    booking = _own_booking(booking_id)
    data = request.get_json(silent=True) or {}

    payment = db.session.get(AccommodationPayment, int(data.get("payment_id") or 0))
    if payment is None or payment.booking_id != booking.id:
        raise RuleError("Payment not found.", 404)
    if payment.status != AccommodationPayment.STATUS_INITIATED:
        raise RuleError("This payment attempt is already finished. Start a new one.", 409)
    if booking.status != AccommodationBooking.STATUS_PENDING:
        payment.status = AccommodationPayment.STATUS_FAILED
        payment.failure_reason = "Booking hold expired."
        db.session.commit()
        raise RuleError("Your bed hold expired before payment. Please book again.", 409)

    digits, _bank = rules.validate_account(payment.method, data.get("account"), payment.bank_name)
    if rules.mask_account(digits) != payment.account_masked:
        raise RuleError("The account number does not match the one you started with.")

    outcome = rules.check_credentials(payment.method, digits, data.get("otp"), data.get("pin"))

    if outcome == "otp":
        payment.otp_attempts += 1
        left = rules.MAX_OTP_ATTEMPTS - payment.otp_attempts
        if left <= 0:
            payment.status = AccommodationPayment.STATUS_FAILED
            payment.failure_reason = "Too many wrong OTP attempts."
            payment.settled_at = datetime.now(UTC)
            db.session.commit()
            raise RuleError("Too many wrong OTP attempts. Please start the payment again.", 429)
        db.session.commit()
        raise RuleError(f"Wrong OTP. {left} attempt(s) left.", 422)

    if outcome:  # PIN or balance problem: this attempt is over, the booking stays open
        payment.status = AccommodationPayment.STATUS_FAILED
        payment.failure_reason = outcome
        payment.settled_at = datetime.now(UTC)
        db.session.commit()
        return jsonify({"ok": False, "error": outcome, "payment": _payment_dict(payment)}), 402

    now = datetime.now(UTC)
    payment.status = AccommodationPayment.STATUS_PAID
    payment.settled_at = now
    booking.status = AccommodationBooking.STATUS_CONFIRMED
    booking.payment_status = AccommodationBooking.PAY_PAID
    booking.payment_method = payment.method
    booking.transaction_id = payment.trx_id
    booking.paid_at = now
    Notification.enqueue(
        booking.user_id,
        kind="accommodation",
        title="Bed booking confirmed",
        message=(
            f"{booking.reference}: {booking.ward.name} at {booking.ward.clinic.name}, "
            f"{booking.check_in:%d %b} - {booking.check_out:%d %b %Y}. "
            f"Paid ৳{float(booking.total):,.0f} via {payment.method} (demo)."
        ),
        dedupe_key=f"acc-paid-{booking.id}",
    )
    db.session.commit()
    return jsonify(
        {
            "ok": True,
            "booking": _booking_dict(booking, with_payments=True),
            "payment": _payment_dict(payment),
        }
    )


# ------------------------------------------------------------------ admin


@accommodation_bp.get("/admin/overview")
@admin_required
def admin_overview():
    rules.expire_stale_holds()
    today = rules.today_bd()
    tomorrow = today + timedelta(days=1)
    rows = []
    for clinic in Clinic.query.order_by(Clinic.name).all():
        wards = []
        for ward in clinic.wards:
            used = rules.occupied_beds(ward.id, today)
            wards.append(
                {
                    **_ward_dict(ward, today, tomorrow),
                    "occupied_today": used,
                    "occupancy_percent": round(100 * used / ward.total_beds)
                    if ward.total_beds
                    else 0,
                }
            )
        rows.append({"id": clinic.id, "name": clinic.name, "area": clinic.area, "wards": wards})
    revenue = (
        db.session.query(func.coalesce(func.sum(AccommodationBooking.total), 0))
        .filter(AccommodationBooking.payment_status == AccommodationBooking.PAY_PAID)
        .scalar()
    )
    return jsonify(
        {
            "clinics": rows,
            "confirmed_bookings": AccommodationBooking.query.filter_by(
                status=AccommodationBooking.STATUS_CONFIRMED
            ).count(),
            "demo_revenue": float(revenue or 0),
        }
    )


@accommodation_bp.patch("/admin/wards/<int:ward_id>")
@admin_required
def admin_update_ward(ward_id: int):
    ward = db.session.get(Ward, ward_id)
    if ward is None:
        raise RuleError("Room not found.", 404)
    data = request.get_json(silent=True) or {}
    if "total_beds" in data:
        try:
            total = int(data["total_beds"])
        except (TypeError, ValueError):
            raise RuleError("Total beds must be a whole number.") from None
        if not 0 <= total <= 500:
            raise RuleError("Total beds must be between 0 and 500.")
        ward.total_beds = total
    if "price_per_night" in data:
        try:
            price = rules.money(data["price_per_night"])
        except Exception:
            raise RuleError("Price must be a number.") from None
        if not 0 <= price <= 1_000_000:
            raise RuleError("Price must be between 0 and 1,000,000.")
        ward.price_per_night = price
    if "is_active" in data:
        ward.is_active = bool(data["is_active"])
    db.session.commit()
    today = rules.today_bd()
    return jsonify({"ward": _ward_dict(ward, today, today + timedelta(days=1))})
