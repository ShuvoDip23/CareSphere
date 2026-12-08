# Patient accommodation (clinic beds) and demo payments

Added in this release: patients can see which clinics have beds free for their
dates, compare the full cost, reserve a bed and pay through a **demonstration**
checkout (bKash, Nagad, Rocket, bank transfer).

## Pages

| Page | What it does |
| --- | --- |
| `accommodation.html` | Search clinics by date, nights, beds, room type, area, price, 24-hour opening. Live seat meter per room ("12 of 40 beds free"), per-night price, estimated stay total. Book button opens the booking form with a live itemised quote. Admins also see a **Manage beds** panel. |
| `my-bookings.html` | Your bookings: pay a held bed (with countdown), view/print a receipt, cancel. |
| `assets/js/ui/payment-modal.js` | The checkout: choose method, enter account, OTP + PIN, success / failure. |

## Rules

* **Availability is derived, never stored.** Free beds on a night = ward beds minus
  beds in confirmed bookings and in unpaid bookings whose hold is still alive.
  A stay is bookable only if *every* night has enough beds. Check-out day is free.
* **Hold:** an unpaid booking keeps its beds for 15 minutes, then expires.
* **Cost:** `price/night x beds x nights` + 5 % service charge + the clinic's one-off
  admission fee. Money is `Decimal`, rounded per line. The price is **snapshotted**
  on the booking, so later price edits do not change what a patient was quoted.
* **Limits:** 1-30 nights, up to 90 days ahead, per-room bed cap (an ICU bed is 1).
* **Cancellation:** unpaid: any time. Paid: full (demo) refund until 24 h before check-in.
* **Ownership:** another user's booking returns 404.

## API (`/api/accommodation`)

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/meta` | public: categories, areas, payment methods, banks, rules |
| GET | `/clinics?check_in&nights\|check_out&beds&category&area&q&max_price&sort&available&open_24h` | public |
| GET | `/clinics/<id>` | public |
| GET | `/quote?ward_id&check_in&nights&beds` | public |
| POST | `/bookings` | login: creates a held booking |
| GET | `/bookings`, `/bookings/<id>` | login, owner only |
| POST | `/bookings/<id>/cancel` | login, owner only |
| POST | `/bookings/<id>/pay/start` | login: `{method, account, bank_name?}` |
| POST | `/bookings/<id>/pay/confirm` | login: `{payment_id, account, otp, pin?}` |
| GET | `/admin/overview` | admin: occupancy per room, demo revenue |
| PATCH | `/admin/wards/<id>` | admin: `total_beds`, `price_per_night`, `is_active` |

## The demo payment gateway

**No real money moves and no bKash, Nagad, Rocket or bank API is called.** It copies
the shape of those flows so the product can be demonstrated end to end:

1. Choose a method and enter the account (`01[3-9]xxxxxxxx` for bKash/Nagad; Rocket may
   have a trailing digit; banks take a bank name and an 8-17 digit account).
2. The server "sends" an OTP. **The demo OTP is `123456`.** Three wrong OTPs end the attempt.
3. Wallets also ask for a PIN (bKash 5 digits, Nagad/Rocket 4). Banks need only the OTP.

Failure cases you can trigger on purpose:

* an account number ending in **00** -> "Insufficient balance"
* a PIN of only zeros (`0000` / `00000`) -> "Incorrect PIN"
* a wrong OTP -> attempts counter, then locked

A failed attempt never confirms the booking and the beds stay held, so the patient can retry.
Only a masked account (`017****2233`) is stored; the full number is never written to the database.

**Before production:** replace `services/accommodation.py::check_credentials` and the two
`pay/*` routes with a real merchant integration (bKash/Nagad/Rocket merchant APIs or an
aggregator such as SSLCommerz, which the appointment payments already use), verify the
result server-to-server, and remove `demo_otp` from `/meta`.

## Data

`flask --app wsgi db upgrade` creates `clinics`, `wards`, `accommodation_bookings`,
`accommodation_payments` (migration `c3a1d9e2f7b4`). `flask --app wsgi seed` loads six
**invented** Rajshahi clinics with 20 room types. Replace with verified data before a public deployment.

## Known limits

* Concurrency: the ward row is locked with `SELECT ... FOR UPDATE` where the database supports
  it (PostgreSQL). SQLite serialises writes itself.
* Expiry of holds is lazy (done when beds are read), like appointment holds - no scheduler.
* Refunds are a status change only; there is no gateway refund call.
