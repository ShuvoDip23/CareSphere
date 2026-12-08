"""Clinic bed booking: availability, pricing, holds, demo payment, cancellation."""

from datetime import UTC, datetime, timedelta

import pytest

from app.extensions import db
from app.models.accommodation import AccommodationBooking, Clinic, Ward
from app.models.notification import Notification
from app.models.user import User
from app.services import accommodation as rules


def _day(offset: int) -> str:
    return (rules.today_bd() + timedelta(days=offset)).isoformat()


@pytest.fixture
def ward(app):
    clinic = Clinic(
        name="Test Clinic",
        area="Rajshahi",
        address="1 Test Road",
        phone="+8801700000000",
        admission_fee=300,
        open_24h=True,
        rating=4.5,
    )
    db.session.add(clinic)
    db.session.flush()
    room = Ward(
        clinic_id=clinic.id,
        category="cabin",
        name="Private cabin",
        total_beds=3,
        price_per_night=2000,
        max_beds_per_booking=2,
        amenities="AC, TV",
    )
    db.session.add(room)
    db.session.commit()
    return room


@pytest.fixture
def signed_in(client, patient):
    client.post("/api/login", json={"email": patient.email, "password": "correct-horse"})
    return client


def _book(client, ward, **overrides):
    body = {
        "ward_id": ward.id,
        "check_in": _day(2),
        "check_out": _day(4),
        "beds": 1,
        "patient_name": "Rahim Uddin",
        "patient_age": 54,
        "contact_phone": "01711112222",
    }
    body.update(overrides)
    return client.post("/api/accommodation/bookings", json=body)


def _pay(
    client, booking_id, *, method="bkash", account="01711112233", otp="123456", pin="12345", **extra
):
    start = client.post(
        f"/api/accommodation/bookings/{booking_id}/pay/start",
        json={"method": method, "account": account, **extra},
    )
    assert start.status_code == 201, start.get_json()
    return client.post(
        f"/api/accommodation/bookings/{booking_id}/pay/confirm",
        json={
            "payment_id": start.get_json()["payment"]["id"],
            "account": account,
            "otp": otp,
            "pin": pin,
        },
    )


# ---------------------------------------------------------------- pricing


def test_quote_is_itemised(client, ward):
    r = client.get(
        f"/api/accommodation/quote?ward_id={ward.id}&check_in={_day(1)}&check_out={_day(4)}&beds=2"
    )
    cost = r.get_json()["cost"]
    assert cost["bed_charge"] == 2000 * 2 * 3
    assert cost["service_charge"] == 600  # 5% of 12000
    assert cost["admission_fee"] == 300
    assert cost["total"] == 12900


def test_quote_uses_decimals_not_floats(app):
    clinic = Clinic(name="C", area="A", address="x", phone="1", admission_fee=0)
    db.session.add(clinic)
    db.session.flush()
    room = Ward(
        clinic_id=clinic.id, category="general", name="W", total_beds=1, price_per_night="333.33"
    )
    db.session.add(room)
    db.session.commit()
    q = rules.quote(room, nights=3, beds=1)
    assert str(q["bed_charge"]) == "999.99"
    assert str(q["service_charge"]) == "50.00"


@pytest.mark.parametrize(
    "check_in,check_out,beds,message",
    [
        (-1, 1, 1, "past"),
        (3, 3, 1, "after check-in"),
        (3, 2, 1, "after check-in"),
        (1, 40, 1, "at most 30 nights"),
        (200, 201, 1, "ahead"),
        (1, 2, 0, "at least one bed"),
        (1, 2, 3, "at most 2"),
    ],
)
def test_invalid_stays_are_refused(client, ward, check_in, check_out, beds, message):
    r = client.get(
        f"/api/accommodation/quote?ward_id={ward.id}&check_in={_day(check_in)}"
        f"&check_out={_day(check_out)}&beds={beds}"
    )
    assert r.status_code == 400
    assert message in r.get_json()["error"]


# ----------------------------------------------------------- availability


def test_listing_shows_seats_and_filters(client, ward):
    r = client.get(f"/api/accommodation/clinics?check_in={_day(2)}&check_out={_day(3)}")
    clinic = r.get_json()["clinics"][0]
    assert clinic["wards"][0]["available_beds"] == 3
    assert clinic["wards"][0]["state"] == "available"
    assert clinic["from_price"] == 2000

    none = client.get("/api/accommodation/clinics?max_price=100")
    assert none.get_json()["clinics"] == []
    assert client.get("/api/accommodation/clinics?category=icu").get_json()["clinics"] == []
    assert client.get("/api/accommodation/clinics?category=nonsense").status_code == 400


def test_booking_reduces_availability_only_for_its_nights(signed_in, ward):
    assert _book(signed_in, ward, beds=2).status_code == 201

    def free(check_in, check_out):
        r = signed_in.get(
            f"/api/accommodation/clinics?check_in={_day(check_in)}&check_out={_day(check_out)}"
        )
        return r.get_json()["clinics"][0]["wards"][0]["available_beds"]

    assert free(2, 4) == 1  # the booked nights
    assert free(3, 5) == 1  # overlaps night 3
    assert free(4, 6) == 3  # starts the day the first guest leaves
    assert free(0 + 1, 2) == 3  # ends the day the first guest arrives


def test_cannot_book_more_than_is_free(signed_in, ward):
    assert _book(signed_in, ward, beds=2).status_code == 201
    r = _book(signed_in, ward, beds=2)
    assert r.status_code == 409
    assert "Only 1" in r.get_json()["error"]


def test_last_bed_goes_to_one_booking(signed_in, ward):
    assert _book(signed_in, ward, beds=2).status_code == 201
    assert _book(signed_in, ward, beds=1).status_code == 201
    assert _book(signed_in, ward, beds=1).status_code == 409


def test_expired_hold_frees_the_beds(signed_in, ward):
    assert _book(signed_in, ward, beds=2).status_code == 201
    booking = AccommodationBooking.query.one()
    booking.created_at = datetime.now(UTC) - timedelta(minutes=rules.HOLD_MINUTES + 1)
    db.session.commit()

    r = signed_in.get(f"/api/accommodation/clinics?check_in={_day(2)}&check_out={_day(4)}")
    assert r.get_json()["clinics"][0]["wards"][0]["available_beds"] == 3
    assert db.session.get(AccommodationBooking, booking.id).status == "expired"


def test_booking_requires_login(client, ward):
    assert _book(client, ward).status_code == 401


def test_booking_validates_patient_details(signed_in, ward):
    assert _book(signed_in, ward, patient_name="").status_code == 400
    assert _book(signed_in, ward, patient_age="abc").status_code == 400
    assert _book(signed_in, ward, patient_age=200).status_code == 400
    assert _book(signed_in, ward, contact_phone="12").status_code == 400


def test_inactive_ward_cannot_be_booked(signed_in, ward):
    ward.is_active = False
    db.session.commit()
    assert _book(signed_in, ward).status_code == 404


def test_price_is_snapshotted_at_booking(signed_in, ward):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    ward.price_per_night = 9999
    db.session.commit()
    got = signed_in.get(f"/api/accommodation/bookings/{booking_id}").get_json()["booking"]
    assert got["price_per_night"] == 2000
    assert got["total"] == 2 * 2000 + 200 + 300


# --------------------------------------------------------------- payment


@pytest.mark.parametrize(
    "method,account,pin,extra",
    [
        ("bkash", "01711112233", "12345", {}),
        ("nagad", "01811112233", "1234", {}),
        ("rocket", "017111122334", "1234", {}),
        ("bank", "1234567890123", None, {"bank_name": "Sonali Bank"}),
    ],
)
def test_every_method_can_pay(signed_in, ward, patient, method, account, pin, extra):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    r = _pay(signed_in, booking_id, method=method, account=account, pin=pin, **extra)
    body = r.get_json()
    assert r.status_code == 200 and body["ok"]
    booking = body["booking"]
    assert booking["status"] == "confirmed" and booking["payment_status"] == "paid"
    assert booking["payment_method"] == method
    assert booking["transaction_id"] == body["payment"]["trx_id"]
    assert Notification.query.filter_by(patient_id=patient.id, kind="accommodation").count() == 1


def test_full_account_number_is_never_stored(signed_in, ward):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    _pay(signed_in, booking_id, account="01711112233")
    got = signed_in.get(f"/api/accommodation/bookings/{booking_id}").get_json()["booking"]
    assert got["payments"][0]["account"] == "017****2233"
    assert "01711112233" not in str(got)


def test_wrong_otp_counts_attempts_then_locks(signed_in, ward):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    start = signed_in.post(
        f"/api/accommodation/bookings/{booking_id}/pay/start",
        json={"method": "bkash", "account": "01711112233"},
    ).get_json()
    body = {
        "payment_id": start["payment"]["id"],
        "account": "01711112233",
        "otp": "000000",
        "pin": "12345",
    }
    url = f"/api/accommodation/bookings/{booking_id}/pay/confirm"
    assert "2 attempt" in signed_in.post(url, json=body).get_json()["error"]
    assert "1 attempt" in signed_in.post(url, json=body).get_json()["error"]
    assert signed_in.post(url, json=body).status_code == 429
    # Even the right OTP is refused once the attempt is finished.
    assert signed_in.post(url, json={**body, "otp": "123456"}).status_code == 409


def test_wrong_pin_and_low_balance_fail_but_booking_stays_open(signed_in, ward):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    r = _pay(signed_in, booking_id, pin="00000")
    assert r.status_code == 402 and "PIN" in r.get_json()["error"]
    r = _pay(signed_in, booking_id, account="01711112200")
    assert r.status_code == 402 and "balance" in r.get_json()["error"]
    booking = db.session.get(AccommodationBooking, booking_id)
    assert booking.status == "pending_payment" and not booking.is_paid
    assert _pay(signed_in, booking_id).status_code == 200  # retry succeeds


@pytest.mark.parametrize(
    "method,account,extra",
    [
        ("bkash", "12345", {}),
        ("bkash", "01011112233", {}),  # 010 is not a mobile prefix
        ("nagad", "abc", {}),
        ("bank", "123", {"bank_name": "Sonali Bank"}),
        ("bank", "12345678", {"bank_name": "Not A Bank"}),
        ("paypal", "01711112233", {}),
    ],
)
def test_bad_accounts_are_refused(signed_in, ward, method, account, extra):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    r = signed_in.post(
        f"/api/accommodation/bookings/{booking_id}/pay/start",
        json={"method": method, "account": account, **extra},
    )
    assert r.status_code == 400


def test_cannot_pay_twice_or_pay_for_someone_elses_booking(client, signed_in, ward):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    assert _pay(signed_in, booking_id).status_code == 200
    again = signed_in.post(
        f"/api/accommodation/bookings/{booking_id}/pay/start",
        json={"method": "bkash", "account": "01711112233"},
    )
    assert again.status_code == 409

    other = User(email="other@example.com", name="Other")
    other.set_password("another-pass-1")
    db.session.add(other)
    db.session.commit()
    stranger = client.application.test_client()
    stranger.post("/api/login", json={"email": "other@example.com", "password": "another-pass-1"})
    assert stranger.get(f"/api/accommodation/bookings/{booking_id}").status_code == 404
    assert stranger.post(f"/api/accommodation/bookings/{booking_id}/cancel").status_code == 404
    assert stranger.get("/api/accommodation/bookings").get_json()["bookings"] == []


def test_expired_booking_cannot_be_paid(signed_in, ward):
    booking_id = _book(signed_in, ward).get_json()["booking"]["id"]
    booking = db.session.get(AccommodationBooking, booking_id)
    booking.created_at = datetime.now(UTC) - timedelta(minutes=rules.HOLD_MINUTES + 5)
    db.session.commit()
    r = signed_in.post(
        f"/api/accommodation/bookings/{booking_id}/pay/start",
        json={"method": "bkash", "account": "01711112233"},
    )
    assert r.status_code == 409


# ---------------------------------------------------------- cancellation


def test_cancel_unpaid_releases_beds(signed_in, ward):
    booking_id = _book(signed_in, ward, beds=2).get_json()["booking"]["id"]
    assert signed_in.post(f"/api/accommodation/bookings/{booking_id}/cancel").status_code == 200
    assert _book(signed_in, ward, beds=2).status_code == 201


def test_cancel_paid_marks_refund(signed_in, ward, patient):
    booking_id = _book(signed_in, ward, check_in=_day(5), check_out=_day(6)).get_json()["booking"][
        "id"
    ]
    _pay(signed_in, booking_id)
    r = signed_in.post(f"/api/accommodation/bookings/{booking_id}/cancel")
    booking = r.get_json()["booking"]
    assert booking["status"] == "cancelled" and booking["payment_status"] == "refunded"
    assert Notification.query.filter_by(patient_id=patient.id).count() == 2


def test_late_cancellation_of_paid_booking_is_refused(signed_in, ward):
    booking_id = _book(signed_in, ward, check_in=_day(0), check_out=_day(1)).get_json()["booking"][
        "id"
    ]
    _pay(signed_in, booking_id)
    assert signed_in.post(f"/api/accommodation/bookings/{booking_id}/cancel").status_code == 409


# ----------------------------------------------------------------- admin


def test_admin_can_change_beds_and_price_others_cannot(client, signed_in, ward, app):
    url = f"/api/accommodation/admin/wards/{ward.id}"
    assert signed_in.patch(url, json={"total_beds": 5}).status_code == 403

    admin = User(email="admin@example.com", name="Admin", role="admin")
    admin.set_password("admin-pass-123")
    db.session.add(admin)
    db.session.commit()
    boss = app.test_client()
    boss.post("/api/login", json={"email": "admin@example.com", "password": "admin-pass-123"})
    r = boss.patch(url, json={"total_beds": 5, "price_per_night": 2500})
    assert r.status_code == 200 and r.get_json()["ward"]["total_beds"] == 5
    assert boss.patch(url, json={"total_beds": -1}).status_code == 400
    assert boss.get("/api/accommodation/admin/overview").status_code == 200
    assert signed_in.get("/api/accommodation/admin/overview").status_code == 403


def test_meta_lists_every_payment_method(client):
    data = client.get("/api/accommodation/meta").get_json()
    assert {m["id"] for m in data["methods"]} == {"bkash", "nagad", "rocket", "bank"}
    assert "Sonali Bank" in data["banks"]


def test_availability_states():
    assert rules.availability_state(0, 10) == "full"
    assert rules.availability_state(2, 40) == "limited"
    assert rules.availability_state(10, 40) == "limited"  # 25% or less
    assert rules.availability_state(20, 40) == "available"
