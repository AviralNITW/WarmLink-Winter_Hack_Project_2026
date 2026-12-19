# WarmLink

**WarmLink helps community volunteers coordinate winter clothing and blanket deliveries.** A donor or collection point lists available items, a community organization posts a need, and a volunteer claims a delivery. The app keeps the inventory and delivery status visible so the same bundle is not promised twice.

> **Project status:** Live frontend hosted via GitHub Pages (`https://aviralnitw.github.io/WarmLink-Winter_Hack_Project_2026/`) and connected to the deployed AWS serverless API (`ap-south-1`) in `config.js`. All names and records shown by default are synthetic demo data; no real community partner is represented.

## The problem

During cold weather, useful blankets and warm clothing may be available while nearby people still need them. Informal coordination through chats and spreadsheets can make it difficult to know what is available, what is needed, and whether a delivery has already been claimed.

## The solution

WarmLink provides one simple coordination flow:

1. A donor or collection point lists an item bundle and pickup location.
2. A shelter or community worker records a need.
3. WarmLink matches suitable available bundles to open needs.
4. A volunteer claims a delivery, and the status updates so another volunteer cannot claim the same bundle.
5. The volunteer marks the delivery complete, making the outcome visible.

The hackathon demo should use clearly labelled sample data unless the team has permission to represent real organizations or deliveries.

## Intended users

- Community organizations or shelters that need winter supplies
- Donation and collection point coordinators
- Volunteers who can pick up and deliver supplies

## AWS architecture

Implemented and deployed AWS architecture (`ap-south-1`):

```mermaid
flowchart LR
    U["Volunteer / Shelter / Donor<br/>(Mobile & Desktop Web App)"] -->|"HTTPS (GitHub Pages)"| UI["WarmLink Frontend<br/>(HTML / CSS / JS)"]
    UI -->|"REST JSON + CORS"| APIGW["Amazon API Gateway<br/>HTTP API (Throttled)"]
    APIGW --> LMB["AWS Lambda<br/>Node.js 22"]
    LMB -->|"ConverseCommand +<br/>Deterministic Fallback"| BRK["Amazon Bedrock<br/>(Nova Micro · us-east-1)"]
    LMB -->|"TransactWriteCommand<br/>(200 OK vs 409 Conflict)"| DDB["Amazon DynamoDB<br/>On-Demand + SSE"]
    LMB --> CW["Amazon CloudWatch Logs<br/>Structured Telemetry"]
```

- **HTML, CSS, and JavaScript** — responsive web interface with `EN | हिं` toggle, **AI Request Intelligence** (with human review + clarification flags), **Smart Allocation Planner**, **Impact Simulator** ("What if +X blankets arrive?"), **Claim Modal**, and a live **Double-Claim Race Test**
- **Amazon API Gateway HTTP API** — throttled API routes (`GET /health`, `GET /dashboard`, `POST /interpret`, `POST /plan`, `POST /supplies`, `POST /needs`, `POST /claim`, `POST /status`, `POST /cancel`)
- **AWS Lambda (Node.js 22)** — input validation, deterministic allocation math, delivery timeline tracking (`RESERVED` → `IN_TRANSIT` → `DELIVERED` / `CANCELLED`), and structured JSON telemetry
- **Amazon Bedrock (with deterministic fallback)** — extracts structured fields and clarification questions from Hindi/Hinglish/English requests without inventing missing quantities, and explains allocation plans in English or Hindi (clearly labelled `Bedrock` vs `Deterministic Fallback`)
- **Amazon DynamoDB** — demo supplies, needs, and delivery records with `TransactWriteCommand` atomic claim enforcement and cancellation rollback
- **AWS SAM / CloudFormation** — infrastructure template in `backend/template.yaml`

The browser uses the AWS API only after `config.js` is set to the deployed API URL. With an empty URL it runs a clearly labelled sample-data demo stored in the browser. The browser finds candidate matches by item category and size and shows whether the broad areas are the same. The AWS-backed claim endpoint revalidates compatibility and uses a DynamoDB transaction to prevent overselling inventory or overfilling a need. The API template has no authentication and is for synthetic demo data only; do not put real people's information into it.

## Core demo flow

1. Open the app on a phone-sized screen.
2. Show a sample winter supply need.
3. Show a matching available bundle and why it matches.
4. Claim the delivery as a volunteer.
5. Show the status change and that the bundle is no longer available to claim.
6. Briefly show the AWS component processing or storing that action.

## Repository status

This repository contains the initial project implementation. Before submission, complete and verify:

- [x] Interactive application and source code
- [x] Local run instructions
- [x] Deploy the AWS template and configure the API URL
- [x] Host the frontend at a shareable public URL (`https://aviralnitw.github.io/WarmLink-Winter_Hack_Project_2026/`)
- [ ] Screenshots or a short GIF of the working flow
- [x] Credits and licenses for third-party code, assets, APIs, and datasets (`LICENSE` added — MIT)
- [ ] Link to the public YouTube demo (maximum 3 minutes)

## Design documents

- [Product, features, and MVP acceptance criteria](docs/PRODUCT_AND_FEATURES.md)
- [User workflows and state transitions](docs/WORKFLOWS.md)
- [Proposed technical stack](docs/TECH_STACK.md)
- [Architecture, data model, and privacy design](docs/ARCHITECTURE_AND_DATA.md)
- [Index of design documents](docs/README.md)

## Run the local demo

The frontend has no build step. From the repository root, run a static server:

```powershell
py -m http.server 5173
```

Open `http://localhost:5173`. If the Python launcher is unavailable, use any static file server. Leave `apiBaseUrl` empty in `config.js` to use sample records. This mode demonstrates the user flow but is **not** AWS integration and must not be presented as such.

## Deploy the AWS API

Prerequisites: an AWS account with access to API Gateway, Lambda, and DynamoDB; AWS CLI configured locally; AWS SAM CLI; and Node.js 22. Do not share account credentials with anyone.

From the repository root:

```powershell
sam build --template-file backend/template.yaml
sam deploy --guided --template-file .aws-sam/build/template.yaml
```

Follow SAM's prompts, review the resources and cost implications, and let SAM create the stack. Copy the `ApiUrl` stack output into `config.js`:

```js
window.WARMLINK_CONFIG = { apiBaseUrl: "https://YOUR_API_ID.execute-api.YOUR_REGION.amazonaws.com" };
```

Reload the app and confirm the header says **AWS connected**. The backend creates clearly labelled synthetic sample records on its first dashboard request. Never use real recipient details in this demo. To host the frontend, publish the static root files with a service the team has actually configured; update this README with the real public URL.

## Privacy and safety

- Use sample records for the public demo unless real participants have agreed to be represented.
- Avoid storing personal details that are not needed to coordinate a delivery.
- Do not publish sensitive addresses or information about vulnerable people.
- Treat the app as a coordination tool, not as proof that a donation reached someone unless the delivery is confirmed.

## Team

**Team VibeCoders** (Winter Hacks 2026):
- **Aviral Mishra** (`@aviralmishra`, Lead) — AWS serverless architecture, DynamoDB transactional locking, deployment & integration
- **Suman Kumar** (`@suman296`) — Frontend coordination flows, mobile responsiveness & QA
- **Shravan Kumar** (`@shravan2357`) — Documentation, demo walkthrough & submission write-up

## Tools and credits

- **License:** [MIT License](LICENSE)
- **AI coding tools:** OpenAI Codex and Google Antigravity
- **Fonts & SDKs:** Google Fonts (`DM Sans` and `Manrope`, with sans-serif fallbacks), `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`, and `@aws-sdk/client-bedrock-runtime`. No external datasets or third-party image assets are used.

## Hackathon submission

- Event: [Winter Hacks — Bharat Builds Tour](https://www.wemakedevs.org/aws/winter)
- Rules: [Winter Hacks rules](https://www.wemakedevs.org/aws/winter/rules)
- Problem theme: Make winter easier for someone or bring festive cheer.
- Submission: Public repository, YouTube demo video up to 3 minutes, and a short write-up covering the problem, solution, and AWS integration.
