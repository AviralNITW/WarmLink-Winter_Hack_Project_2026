# WarmLink technical stack

This is the current implementation stack. AWS resources are described in `backend/template.yaml` and still need deployment to become a live integration.

## Recommended MVP stack

| Layer | Recommendation | Responsibility |
| --- | --- | --- |
| Web app | HTML, CSS, and browser JavaScript | Responsive donor, coordinator, and volunteer workflows |
| Hosting | Static web server for local demo; public AWS hosting still to be configured | Publish the web client and provide a shareable demo URL |
| API | Amazon API Gateway HTTP API | HTTP endpoints for listings, needs, matching, and delivery actions |
| Business logic | AWS Lambda (Node.js, JavaScript) | Validation, deterministic matching, transactional claims, status transitions |
| Persistence | Amazon DynamoDB | Supplies, needs, deliveries, and event history |
| Infrastructure | AWS SAM | Reproducible API and DynamoDB resources in `backend/template.yaml` |
| Local demo | Static HTTP server and browser `localStorage` | Demonstrate the flow with labelled sample data; not AWS proof |

## AWS service responsibilities

- **Static frontend hosting:** the current app runs on any static server; choose and configure a public host before claiming cloud hosting.
- **API Gateway:** routes browser requests to backend functions.
- **Lambda:** validates input and applies business rules. The browser must not write directly to the database for critical claim operations.
- **DynamoDB:** stores application state. Use conditional writes or transactions to prevent duplicate claims.
- **CloudWatch:** inspect Lambda logs during development and record AWS proof for the demo. Never show credentials or personal data.

## Keep optional services out of the critical path

- **Cognito:** add only if real login/authorization is needed and the team can configure it in time. A demo-only role selector must be labelled as a demo and must not be mistaken for security.
- **SNS / email / SMS:** defer; notification setup and recipient consent add time and privacy concerns.
- **Bedrock or another generative AI service:** unnecessary for core matching. If used for optional plain-language summaries, keep deterministic eligibility and allocation in Lambda and show the actual service integration.
- **Maps/geocoding:** defer unless the app truly needs it; broad locations are safer for a demo.

## Suggested API shape

Illustrative contract; adapt to the actual implementation:

- `GET /dashboard`
- `POST /supplies`
- `POST /needs`
- `POST /claim` — atomic claim request
- `POST /status` — validated delivery status transition

Do not expose table names, internal identifiers, private notes, or exact recipient details unnecessarily.

## Local configuration

The browser API URL is set in `config.js`. The Lambda table name is injected by SAM. Never commit AWS credentials, access keys, session tokens, or private user data.

## Cost and deployment notes

The event page describes up to $200 in AWS Free Tier credits for eligible new AWS accounts, with the option to request more from organizers. Account plans and service access differ; verify the account console and set cost controls before deployment. Tear down resources that are no longer needed after the event if they can generate costs.

## When this document is ready for submission

Replace the proposal language with the actual services and resource flow. Add the deployed URL and exact deployment steps only after they have been checked by a teammate who is not the author.

