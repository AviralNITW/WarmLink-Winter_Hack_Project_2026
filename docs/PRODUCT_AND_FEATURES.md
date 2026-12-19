# WarmLink product and feature plan

## Product summary

WarmLink coordinates winter clothing and blanket deliveries between donors, collection points, community organizations, and volunteers. It makes available supplies and outstanding needs visible, helps find suitable matches, and tracks a delivery through completion.

## Target users

- **Coordinator:** manages a community group's supply needs and confirms deliveries.
- **Donor / collection point:** lists available bundles and pickup instructions.
- **Volunteer:** claims a delivery and updates its progress.
- **Public viewer:** sees aggregate impact without seeing personal or sensitive information.

For the hackathon build, these can be simulated roles in one browser session. Avoid implying real organizations participate without their consent.

## MVP feature set

### 1. Supply inventory

- Create a bundle with item category, quantity, condition, size/age group where applicable, and pickup area.
- View bundle status: available, reserved, in transit, delivered, or withdrawn.
- Edit or withdraw an available bundle.
- Validate required fields and reject impossible quantities.

### 2. Community needs

- Create a need with item category, quantity, priority, broad location, and needed-by date.
- View open, partially fulfilled, fulfilled, and cancelled needs.
- Allow a coordinator to update or cancel a need.

### 3. Matching

- Match only compatible categories and sizes.
- Prefer nearby pickup/delivery areas when location information is available.
- Respect required quantity and due date.
- Explain the match with simple reasons such as “same item category”, “size fits”, and “pickup area is nearby”.
- Label sample/demo records clearly.

### 4. Claim and delivery tracking

- A volunteer can claim an eligible match.
- Claim operation must be atomic so two volunteers cannot reserve the same inventory.
- Show volunteer-facing delivery status and coordinator-facing progress.
- Support status changes: reserved → picked up → delivered; allow cancellation back to available when the pickup has not happened.
- Record timestamps for status changes.

### 5. Impact summary

- Show counts of bundles listed, needs fulfilled, and deliveries completed.
- Clearly label all metrics as demo/sample when they are generated from sample data.
- Do not expose recipient names, phone numbers, or exact addresses in public metrics.

### 6. Accessibility and usability

- Responsive layout, usable on a phone.
- Clear status labels, readable contrast, keyboard focus, and form validation.
- Plain language, concise error messages, and confirmation for irreversible actions.

## Suggested MVP acceptance criteria

- A user can create a sample need and a matching supply bundle.
- The app displays why the bundle matches the need.
- A volunteer can claim the match and see the changed status.
- A second claim attempt cannot reserve the same bundle.
- A delivery can be marked picked up and delivered.
- The key action is persisted through the chosen backend, and failure is shown honestly.
- The full flow is understandable without a teammate explaining the interface.

## Explicitly out of scope for the hackathon MVP

- Real payment or donation collection.
- Publicly listing exact addresses or sensitive recipient identities.
- Automated eligibility decisions about who deserves assistance.
- Live GPS tracking, routing optimization, or delivery guarantees.
- Multi-organization production access control unless the core flow is finished.
- Generative AI as the matching authority. Matching rules should be inspectable and deterministic.

## Possible extensions (only after MVP works)

- Organization accounts and role-based access.
- SMS/email notifications with consent.
- Local language interface.
- Expiry reminders for unclaimed items and needs.
- Geospatial distance estimates based on approximate areas.
- Analytics on unmet needs and inventory gaps.

