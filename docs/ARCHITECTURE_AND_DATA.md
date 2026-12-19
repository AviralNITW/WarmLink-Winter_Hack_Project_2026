# WarmLink architecture and data design

## Logical architecture

```text
Browser (HTML / CSS / JavaScript app)
        |
        v
Static web host (local now; public host TBD)
        |
        | HTTPS API requests
        v
Amazon API Gateway
        |
        v
AWS Lambda function
  - validate input
  - match supplies to needs
  - atomically claim quantity
  - validate delivery state changes
        |
        v
Amazon DynamoDB
  - supply records
  - need records
  - delivery records
  - status/event history
```

This is a proposed shape. The README and demo must describe the actual implementation, not this diagram if the implementation changes.

## Data design principles

- Store only information needed to coordinate a delivery.
- Prefer approximate areas over exact addresses for the MVP.
- Keep personal contact information out of public list and impact responses.
- Label sample data so it cannot be mistaken for real aid activity.
- Validate and authorize state changes in the backend.
- Use conditional writes or transactions for claims and quantity adjustments.
- Record status history so changes can be explained.

## Suggested entities

### Supply

| Attribute | Meaning |
| --- | --- |
| `supplyId` | Random unique identifier |
| `category` | Blanket, jacket, thermal wear, etc. |
| `quantityAvailable` | Quantity not reserved or delivered |
| `sizeGroup` | Optional category/size compatibility hint |
| `condition` | New, gently used, or other agreed values |
| `pickupArea` | Broad location label for matching |
| `status` | Available, reserved, in transit, delivered, withdrawn |
| `availableUntil` | Optional pickup deadline |
| `demo` | Boolean marking synthetic demo records |
| `createdAt`, `updatedAt` | ISO timestamps |

### Need

| Attribute | Meaning |
| --- | --- |
| `needId` | Random unique identifier |
| `category` | Requested supply category |
| `quantityRequested` | Total amount requested |
| `quantityFulfilled` | Amount allocated and confirmed delivered |
| `sizeGroup` | Optional matching hint |
| `priority` | Small, documented set of values; avoid opaque scoring |
| `deliveryArea` | Broad location label |
| `neededBy` | Requested date |
| `status` | Open, partially fulfilled, fulfilled, cancelled |
| `demo` | Boolean marking synthetic demo records |
| `createdAt`, `updatedAt` | ISO timestamps |

### Delivery

| Attribute | Meaning |
| --- | --- |
| `deliveryId` | Random unique identifier |
| `supplyId`, `needId` | Linked records |
| `quantity` | Quantity allocated in this delivery |
| `volunteerId` | Opaque ID or demo role ID; avoid public personal details |
| `status` | Reserved, picked up, delivered, cancelled |
| `statusHistory` | Timestamped state events and actor role |
| `demo` | Boolean marking synthetic demo records |
| `createdAt`, `updatedAt` | ISO timestamps |

## Matching logic

Start with inspectable rules:

1. Exclude withdrawn, expired, or unavailable supply.
2. Require category compatibility.
3. If both sides specify size/age group, require compatibility.
4. Require an open need and positive unfulfilled quantity.
5. Prefer matching broad locations and nearer needed-by dates.
6. Return the reasons with the candidate, not just a mysterious score.

The score can rank candidates, but it must not decide a person's deservingness. Priority values should be transparent, and coordinators should retain control.

## Atomic claim behavior

The backend should verify and update inventory and need quantities as one transaction or conditional operation:

- supply is still available;
- requested quantity remains available;
- need remains open and has unfulfilled quantity;
- delivery is created exactly once for the claim request;
- reserved quantity is deducted from the available amount.

If any condition fails, return a conflict response and refresh the UI. A disabled frontend button alone cannot prevent concurrent claims.

## DynamoDB layout

The current SAM template uses one table with partition keys `SUPPLY`, `NEED`, and `DELIVERY` and sort keys prefixed by `S#`, `N#`, and `D#`. This keeps the demo deployable as one resource and lets the API query each record type. If access patterns change, document partition and sort key changes explicitly.

Likely access patterns:

- list available supplies by status and area;
- list open needs by status and area;
- fetch a record by ID;
- list deliveries by status or need;
- retrieve aggregate demo counts.

Add secondary indexes only when needed by implemented queries. Never scan a large production table for every page request.

## Security and privacy checklist

- No AWS credentials in frontend code or repository.
- Backend validates all values and allowed state transitions.
- Production routes require authentication and role checks before real people or organizations use them.
- Demo role selection is not authentication.
- Avoid exact recipient addresses, health status, or sensitive personal data.
- Logs exclude secrets, contact details, and private delivery notes.
- Aggregate impact view cannot expose individuals.
- Add retention and deletion behavior before collecting real user records.

