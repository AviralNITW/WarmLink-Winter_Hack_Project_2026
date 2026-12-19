# WarmLink

**WarmLink helps community volunteers coordinate winter clothing and blanket deliveries.** A donor or collection point lists available items, a community organization posts a need, and a volunteer claims a delivery. The app keeps the inventory and delivery status visible so the same bundle is not promised twice.

> **Project status:** Interactive demo and deployed AWS serverless API (`ap-south-1`) are in this repository, with `config.js` pointing to the deployed API Gateway URL. All names and records shown by default are synthetic demo data; no real community partner is represented.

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

- **HTML, CSS, and JavaScript** — responsive web interface with local sample-data mode
- **Amazon API Gateway HTTP API** — API routes
- **AWS Lambda (Node.js)** — input validation, supply/need creation, delivery state changes, and transactional claim enforcement
- **Amazon DynamoDB** — demo supplies, needs, and delivery records
- **AWS SAM** — infrastructure template in `backend/template.yaml`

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
- [ ] Host the frontend at a shareable public URL
- [ ] Screenshots or a short GIF of the working flow
- [ ] Credits and licenses for third-party code, assets, APIs, and datasets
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

**VibeCoders** — add each contributor's name and their contribution before submission.

## Tools and credits

AI coding tool: OpenAI Codex. No external datasets or image assets are used. The visual interface uses Google Fonts (DM Sans and Manrope) when a network connection is available, with sans-serif fallbacks. Credit and license any additional code/assets introduced before submission.

## Hackathon submission

- Event: [Winter Hacks — Bharat Builds Tour](https://www.wemakedevs.org/aws/winter)
- Rules: [Winter Hacks rules](https://www.wemakedevs.org/aws/winter/rules)
- Problem theme: Make winter easier for someone or bring festive cheer.
- Submission: Public repository, YouTube demo video up to 3 minutes, and a short write-up covering the problem, solution, and AWS integration.
