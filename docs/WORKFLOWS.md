# WarmLink workflows

This document describes intended product behavior. Screens and services may differ in the implementation; revise this document after building.

## Workflow A: list a supply bundle

1. Donor opens **List supplies**.
2. Donor enters category, quantity, condition, size/age group if relevant, pickup area, and availability window.
3. App validates required information and displays a review step.
4. Donor submits the listing.
5. Backend creates an `AVAILABLE` supply record.
6. App confirms the listing and shows it in inventory.

**Errors:** invalid quantity; missing category; backend unavailable. Preserve entered form data and show a retry action.

## Workflow B: register a community need

1. Coordinator opens **Post a need**.
2. Coordinator enters category, quantity, size/age group if relevant, approximate area, priority, and needed-by date.
3. App validates and reviews the request.
4. Backend creates an `OPEN` need.
5. Matching service finds compatible available supply.
6. App displays candidate bundles and explains each match.

**Privacy:** use broad area names in public/demo views. Restrict any precise pickup or recipient details to the parties who need them.

## Workflow C: claim a match

1. Volunteer opens a match and reviews item, pickup area, delivery area, and deadline.
2. Volunteer chooses **Claim delivery**.
3. Backend performs a conditional/transactional update that verifies the supply is still available and the need still has an open quantity.
4. If successful, backend creates a delivery record and reserves the quantity.
5. App shows **Reserved** and the next instruction.
6. If another volunteer claimed it first, app refreshes and explains that availability changed.

**Invariant:** the same quantity must never be allocated to two active deliveries. Enforce this in the backend, not only by disabling a button in the browser.

## Workflow D: deliver supplies

1. Volunteer changes state to **Picked up**.
2. Backend checks the delivery is currently reserved and records the event timestamp.
3. Volunteer completes the delivery and marks it **Delivered**.
4. Coordinator confirms receipt if the product flow includes that step.
5. Backend updates fulfilled quantities and delivery history.
6. App refreshes the need, inventory, and aggregate impact summary.

If a reservation is cancelled before pickup, return its quantity to available inventory and return the need to an open state as appropriate. After pickup, require coordinator resolution rather than silently returning the item to inventory.

## Workflow E: withdraw or cancel

- A donor may withdraw an unclaimed supply listing.
- A coordinator may cancel an unfulfilled need.
- A claimed delivery cannot be silently deleted; it must be cancelled with a reason and the inventory/need quantities reconciled.
- Every transition should be validated by the backend and included in an audit history.

## Workflow F: demo reset

Provide a predictable, clearly-labelled demo dataset. If a reset action is implemented, it must only affect demo records and must not erase real user submissions. Avoid adding a reset button that points to production data.

## State transitions

Supply: `AVAILABLE → RESERVED → IN_TRANSIT → DELIVERED`

Supply may also move `AVAILABLE → WITHDRAWN`; a reserved supply may return to `AVAILABLE` only after a valid pre-pickup cancellation.

Need: `OPEN → PARTIALLY_FULFILLED → FULFILLED`, or `OPEN/PARTIALLY_FULFILLED → CANCELLED`.

Delivery: `RESERVED → PICKED_UP → DELIVERED`; pre-pickup cancellation is a separate terminal event with an inventory reconciliation action.

