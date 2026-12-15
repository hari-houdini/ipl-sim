# Cloud pricing research (ipl-sim)

Research date: 2026-12-14. All "accessed" dates are 2026-12-14. Every price and allowance below was read from a vendor source fetched that day. Where a vendor's HTML pricing page rendered without numbers (Azure shows "$-"; AWS and Cloudflare tables did not render in the fetch tool), I read the vendor's own machine-readable price list instead and name it. Anything I derived is labelled "Inference" or "Assumption". Anything I could not confirm is labelled "unverified" and excluded from totals.

Workload priced (from `docs/research/spike-05-findings.md`, local 3-minute run, scaled linearly, not a deployed measurement): per Lobby-hour about 1,180 Worker requests, 1,300 Durable Object requests, 1,230 rows written, 450 GB-s of Durable Object duration (spike assumption: 128 MB, always awake). This file adds the assumptions listed in "Cost model".

## Summary

- **Cheapest by a wide margin at every scale tested: Cloudflare.** Free plan at 1 and 10 Lobbies a day ($0, no card stated), Paid plan at $5 a month for 1 and 10 Lobbies and about $18 at 100.
- **Per-recipient message billing makes the AWS serverless route the most expensive** (API Gateway WebSocket: $1 per million messages, and each delta sent to each player is a message).
- **Always-on small boxes cost about $5 to $16 a month** (Lightsail, EC2 t4g, Fargate ARM, App Service B1) but carry the single-instance, restart-loses-lobbies risk already described in `stack-and-hosting.md`.
- **Free-tier shapes differ.** Cloudflare Free fails closed. AWS Free plan closes the account. Azure and GCP need a card and bill overage.

## Confirmed

### AWS

Price source for AWS rows: the AWS Price List API files (official bulk price files the pricing pages read from), us-east-1 / "US East (N. Virginia)", on-demand, publication dates in the table. Free-tier text comes from AWS pages and docs.

| Service | Unit price | Free allowance | Billing unit | Source (accessed 2026-12-14) |
|---|---|---|---|---|
| Lambda requests | $0.20 per 1M ($0.0000002 each) | 1M requests per month | per request | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/index.json (published 2026-12-10); free tier text https://aws.amazon.com/lambda/pricing/ |
| Lambda duration x86 | $0.0000166667 per GB-s (first 6B GB-s), then $0.0000150000, then $0.0000133334 | 400,000 GB-s per month | GB-second (128 MB to 10,240 MB); rounding step for standard functions not stated on the page | same two URLs |
| Lambda duration Arm | $0.0000133334 per GB-s (first 7.5B GB-s), then $0.0000120001, then $0.0000106667 | shares the 400,000 GB-s | GB-second | price file above |
| API Gateway WebSocket messages | $1.00 per 1M (first 1B per month), $0.80 per 1M above | 1M messages per month for up to 12 months, new customers only | message, metered in 32 KB increments (max 128 KB); ping/pong not metered | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonApiGateway/current/index.json (2026-12-10); https://aws.amazon.com/api-gateway/pricing/ |
| API Gateway WebSocket connection minutes | $0.25 per 1M minutes | 750,000 minutes per month for up to 12 months, new customers only | connection minute | same |
| DynamoDB on-demand writes | $0.625 per 1M write request units | none on on-demand (see note) | 1 WRU per 1 KB written (2 for transactional) | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/index.json (2026-12-10); https://aws.amazon.com/dynamodb/pricing/on-demand/ |
| DynamoDB on-demand reads | $0.125 per 1M read request units | none on on-demand | 1 RRU per 4 KB strongly consistent read (0.5 eventually consistent, 2 transactional) | same |
| DynamoDB free tier | n/a | 25 WCU, 25 RCU, 25 GB storage per month. Page says it "uses provisioned capacity and the DynamoDB Standard table class" | | https://aws.amazon.com/dynamodb/pricing/ |
| ECS Fargate Linux/ARM | $0.03238 per vCPU-hour; $0.00356 per GB-hour | none stated | per second, 1-minute minimum; 20 GB ephemeral storage included | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/index.json (2026-12-10); https://aws.amazon.com/fargate/pricing/ |
| ECS Fargate Linux/x86 | $0.04048 per vCPU-hour; $0.004445 per GB-hour | none stated | same | same |
| App Runner (active) | $0.064 per vCPU-hour; $0.007 per GB-hour | none stated | per second, 1-minute minimum vCPU charge per instance that starts processing | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSAppRunner/current/index.json (2026-09-11); https://aws.amazon.com/apprunner/pricing/ |
| App Runner (provisioned/idle memory) | $0.007 per GB-hour | none | GB-hour | same |
| App Runner build / auto-deploy | $0.005 per build minute; $1 per pipeline per month | none | | price file |
| Lightsail instances (public IPv4, Linux) | $5 (0.5 GB, 2 vCPU, 1 TB), $7 (1 GB, 2 TB), $12 (2 GB, 3 TB) per month; IPv6-only $3.50 (512 MB) | none stated | monthly bundle; overage on outbound transfer only | https://aws.amazon.com/lightsail/pricing/ |
| Lightsail container service | Nano $7 (0.25 shared vCPU, 512 MB), Micro $10 (1 GB), Small $15 (0.5 vCPU, 1 GB), Medium $40 (1 vCPU, 2 GB) per node per month | 500 GB transfer per service per month; overage from $0.09 per GB | per node per month | same |
| EC2 t4g on-demand, Linux, shared | nano $0.0042/h (2 vCPU, 0.5 GiB); micro $0.0084/h (1 GiB); small $0.0168/h (2 GiB); medium $0.0336/h (4 GiB) | free trial: "t4g.small ... free for up to 750 hours / month until Dec 31st 2026" | per second (Linux) | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/us-east-1/index.json (2026-12-11); https://aws.amazon.com/ec2/instance-types/t4/ |
| Public IPv4 address | $0.005 per hour (about $3.65 per 730-hour month) | none stated | per address-hour | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.json (2026-12-14) |
| Application Load Balancer | $0.0225 per hour plus $0.008 per LCU-hour | none stated | per hour | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSELB/current/index.json (2026-12-10) |
| Data transfer out to internet | n/a | 100 GB per month free, aggregated across services | | https://aws.amazon.com/ec2/pricing/on-demand/ |

AWS free-tier and card terms (https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html, https://aws.amazon.com/free/free-tier-faqs/):

- New accounts choose a **Free plan** or a **Paid plan**. Both get $100 credit, plus up to $100 more for activities. The Free plan "ends after six months or when your credits are fully used - whichever occurs first"; then the account closes, content is kept 90 days, and you can upgrade to Paid within that window. The Free plan "won't incur any charges" (access to a restricted service list).
- 30+ services have "always free" limits on both plans. The pages I read did not list which ones, so I could not confirm Lambda or API Gateway as always free (the Lambda page calls its allowance "monthly" and says nothing about the 12-month window; the API Gateway page puts its WebSocket allowance on a 12-month new-customer term).
- **Card:** FAQ Q4: "A payment method isn't required to sign up for most new customers", with possible identity verification asks.
- **Always-free VM:** none found. The EC2 free offers I found are the t4g.small trial (ends 2026-12-31) and credits. The free-tier landing text lists EC2 as "available on both plans" without hours. Inference: AWS has no always-free VM.
- DynamoDB's free tier is expressed in provisioned capacity units and storage. Inference: on-demand request units get no free allowance (the page ties the free tier to provisioned capacity); I did not find an on-demand free request allowance.

### Azure

Price source: Azure Retail Prices API (https://prices.azure.com/api/retail/prices, official Microsoft price API), region `eastus`, USD, queried 2026-12-14, because the azure.microsoft.com pricing pages rendered "$-" for prices. Allowances are from the HTML pricing pages and Microsoft Learn.

| Service | Unit price | Free allowance | Billing unit | Source |
|---|---|---|---|---|
| Container Apps Consumption, active | vCPU $0.000024 per second; memory $0.000003 per GiB-second | 180,000 vCPU-s, 360,000 GiB-s, 2M requests per subscription per calendar month ("Free usage doesn't appear on your bill") | per second | Retail Prices API (serviceName 'Azure Container Apps'); https://learn.microsoft.com/en-us/azure/container-apps/billing (updated 2026-03-25) |
| Container Apps idle (min replicas > 0 and idle) | vCPU $0.000003 per second; memory $0.000003 per GiB-second | same grant | per second | same |
| Container Apps requests | $0.40 per 1M | 2M per month | per million; only requests from outside the environment; health probes free | same |
| Container Apps Dedicated | vCPU $0.057077 per hour; memory $0.004978 per GiB-hour; plan management $0.10 per hour | none | | Retail Prices API |
| App Service Free (F1) | $0 | shared CPU, 60 CPU minutes per day, 1 GB RAM, 1 GB storage; max 5 WebSockets per instance; no Always On listed | | Retail Prices API; https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/azure-subscription-service-limits ; pricing page says "Use of free plan for production workloads is not supported" (https://azure.microsoft.com/en-us/pricing/details/app-service/linux/) |
| App Service Basic B1 (Linux) | $0.017 per hour (about $12.41 per 730-hour month); 1 core, 1.75 GB, Always On supported; WebSockets about 50K per instance on Linux | none | per hour | Retail Prices API (productName 'Azure App Service Basic Plan - Linux'); limits page above |
| Functions Flex Consumption (on demand) | $0.0000004 per execution ($4e-6 per 10); $0.000026 per GB-s | 250,000 executions and 100,000 GB-s per month (the price rows start charging at those tiers) | execution; GB-s | Retail Prices API (serviceName 'Functions') |
| Functions legacy Consumption (Windows only for new use) | $0.0000002 per execution; $0.000016 per GB-s | 1M executions and 400,000 GB-s | | same; https://learn.microsoft.com/en-us/azure/azure-functions/functions-scale (Linux Consumption "Retired"; retiring 2028-09-30; HTTP-triggered functions cap at 230 s) |
| Web PubSub Standard | $1.61 per unit per day (about $48.30 for 30 days); extra messages $1 per 1M | Free tier: 20 concurrent connections and 20,000 messages per unit per day, max 1 unit. Standard: 1,000 concurrent connections per unit; "unlimited (free for the first 1,000,000 messages)" | unit-day | Retail Prices API (serviceName 'Web PubSub'); https://azure.microsoft.com/en-us/pricing/details/web-pubsub/ |
| SignalR Service Standard | $1.61 per unit per day; extra messages $1 per 1M | Free: 20 connections, 20,000 messages per unit per day, 1 unit; Standard 1,000 connections per unit | unit-day | Retail Prices API (serviceName 'SignalR'); https://azure.microsoft.com/en-us/pricing/details/signalr-service/ |

Azure free account (https://azure.microsoft.com/en-us/free/): $200 credit that must be spent within 30 days; **card required** (non-prepaid credit or debit card, phone, Microsoft or GitHub account; temporary $1 hold may appear); 12-month 750 hours each of B1s, B2pts v2 (Arm) and B2ats v2 (AMD) burstable VMs; always-free includes Container Apps (the grant above), Functions 1M requests, App Service 10 apps. At 30 days or when credit is spent, "your account and services will be disabled" unless you upgrade to pay-as-you-go; after upgrading you pay only above the monthly free amounts (so the free tier **bills on overage** once upgraded).

### GCP

Sources: https://docs.cloud.google.com/run/pricing, https://docs.cloud.google.com/firestore/pricing, https://docs.cloud.google.com/free/docs/free-cloud-features, https://docs.cloud.google.com/run/docs/triggering/websockets. All accessed 2026-12-14. I read the page text with `curl` after the fetch tool returned only a truncation notice and fell back to memory, which I discarded. Prices below are the Iowa (us-central1) column; the page lists the first column with Iowa and others (Tier 1 regions).

| Service | Unit price | Free allowance | Billing unit | Notes |
|---|---|---|---|---|
| Cloud Run request-based billing | vCPU $0.000024 per second (active), $0.0000025 idle (min instance); memory $0.0000025 per GiB-second; requests $0.40 per 1M | 180,000 vCPU-s, 360,000 GiB-s, 2M requests per month (aggregated per billing account) | rounded up to the nearest 100 ms | free tier applied as a spend discount using Tier 1 pricing |
| Cloud Run instance-based billing | vCPU $0.000018 per second; memory $0.000002 per GiB-second; no per-request charge | 240,000 vCPU-s and 450,000 GiB-s per month | whole instance lifetime, 1-minute minimum | |
| WebSockets on Cloud Run | n/a | n/a | "A Cloud Run instance that has any open WebSocket connection is considered active, so CPU is allocated and the service is billed as instance-based billing." | each connection is also limited by the request timeout (up to 60 minutes) so clients must reconnect; up to 1,000 connections per container |
| Firestore Standard (us-central1) | reads $0.03 per 100,000 documents; writes $0.09 per 100,000; deletes $0.01 per 100,000; storage $0.000205479 per GiB (the page's unit; daily) | per day: 50,000 reads, 20,000 writes, 20,000 deletes; 1 GiB stored; 10 GiB per month outbound; "if you need more quota, you must enable billing" | per document operation | one free database per project; named databases get no free quota |
| Compute Engine free tier | e2-micro | 1 non-preemptible e2-micro per month in us-west1, us-central1 or us-east1, 30 GB-months standard persistent disk, 1 GB outbound from North America per month; limit is by hours (hours in the month) | | |

GCP card and trial terms (free-cloud-features page): the **$300 Free Trial** lasts 90 days and needs a credit card or other payment method; when 90 days pass or credit is spent, the trial billing account is closed and its resources stopped unless upgraded to Paid. "To use products that have a Free Tier, you need a Google Cloud billing account"; usage over Free Tier limits "is billed at standard rates" (billing is not a hard stop). The Free Tier "has no end date" but Google reserves the right to change it.

### Cloudflare

Sources (accessed 2026-12-14): https://developers.cloudflare.com/workers/platform/pricing/, https://developers.cloudflare.com/durable-objects/platform/pricing/.

| Item | Free plan | Paid plan ($5 per month minimum per account) |
|---|---|---|
| Workers requests | 100,000 per day; 10 ms CPU per invocation; no duration charge | 10M per month included, then $0.30 per 1M |
| Workers CPU time | included above | 30M CPU-ms per month included, then $0.02 per 1M CPU-ms |
| Static asset requests | free and unlimited | free and unlimited |
| Durable Object requests | 100,000 per day | 1M per month included, then $0.15 per 1M (HTTP, RPC sessions, WebSocket messages, alarm invocations) |
| Durable Object duration | 13,000 GB-s per day | 400,000 GB-s per month included, then $12.50 per 1M GB-s; billed at 128 MB regardless of use |
| SQLite rows read | 5M per day | 25B per month included, then $0.001 per 1M |
| SQLite rows written | 100,000 per day (a `setAlarm()` and deletes each count as a row) | 50M per month included, then $1.00 per 1M |
| SQLite stored data | 5 GB total | 5 GB-month included, then $0.20 per GB-month (the page says storage billing was to start from 7 January 2026) |
| WebSocket billing | connection creation is 1 request; incoming messages billed 20:1 (100 messages = 5 requests); outgoing messages free; pings free | same |
| Hibernation | idle objects eligible for hibernation are not billed for duration; an open WebSocket accepted with `accept()` or a pending `setTimeout` keeps billing | same |
| Over the allowance | operations "may fail with an error"; resets 00:00 UTC | billed at the rates above. Both pages describe optional spending limits that block usage after included allowance |
| Rounding | | billable usage is rounded up to the next billable unit before the rate applies (the page's example: 500,000 billable GB-s is billed as 1,000,000 GB-s) |
| Egress | no charge for data transfer or throughput on the plan | "There are no additional charges for data transfer (egress) or throughput (bandwidth)" |

Card: Cloudflare's Durable Objects page says the Free plan can be started with no credit card (via search-result summary of the page; I did not walk the sign-up flow). The Paid plan has a $5 minimum charge (Inference: needs a payment method).

## Card and overage summary

| Option | Payment card needed for the free route? | At the free limit |
|---|---|---|
| Cloudflare Workers Free | Not stated as needed (docs summary; sign-up flow not read) | Fails closed: operations error until 00:00 UTC. No bill. |
| Cloudflare Workers Paid | Yes (Inference) | Bills overage; optional spending limit blocks usage |
| AWS Free plan | No for most new customers (FAQ Q4) | Credits apply, then you must upgrade; account closes at 6 months or when credits run out |
| AWS Paid plan | Yes (Inference) | Bills overage |
| Azure free account | Yes (non-prepaid card) | Services disabled at 30 days or when credit spent unless upgraded; after upgrading to pay-as-you-go, overage is billed |
| GCP Free Trial and Free Tier | Yes (billing account needed) | Trial: resources stopped at 90 days or when spent. Free Tier on a paid account: overage billed at standard rates |

## Cost model

### Assumptions (all labelled)

1. **Lobby-hour** = one Lobby active for one hour with 10 players. Monthly Lobby-hours: 1 Lobby x 1 h x 30 days = 30; 10 Lobbies = 300; 100 Lobbies = 3,000. Month = 30 days for metered use; 730 hours for always-on boxes.
2. **Cloudflare per Lobby-hour** (spike-05, not deployed): 1,180 Worker requests; 1,300 DO requests; 1,230 rows written; 450 GB-s duration (128 MB x 3,600 s). Rows read not measured; priced at $0.001 per 1M it is negligible and ignored. Worker CPU: **Assumption 5 ms per request** (not measured; the Free plan cap is 10 ms).
3. **Fan-out messages** (Assumption, from the brief "roughly 1 message/s per lobby at peak"): 3,600 deltas per Lobby-hour x 10 recipients = 36,000 outbound messages, plus about 1,100 inbound commands (spike: 553 commands per 3 minutes across 10 Lobbies, scaled) = about 37,100 messages. Each message under 32 KB.
4. **Message size** for egress estimates: Assumption 300 bytes, so 36,000 messages are about 10.8 MB per Lobby-hour: 0.3 GB, 3.2 GB, 32 GB a month at the three levels.
5. **Always-on box sizing is not benchmarked.** No Node or container capacity test exists. The sizes below (smallest for 1 and 10 Lobbies, one step up for 100) are guesses. Treat these rows as a floor.
6. **Peak overlap:** for per-instance billing (Container Apps, Cloud Run, App Runner) I assume all Lobbies play in the same hour, so instance-hours per month are 30 for a one-instance level and 60 for a two-instance level at 100 Lobbies. For the JSON `perLobbyHourUsd` of those options I divide the instance-hour price by an assumed 10 Lobbies per instance.
7. Free allowances are applied only where stated. Free-tier credits (AWS $200, Azure $200, GCP $300) are ignored, since they run out.
8. Excluded from totals because unverified or not priced here: AWS timer service for the Lambda route (the pricing of EventBridge Scheduler or Step Functions was not fetched), CloudWatch logs, Route 53, TLS certificate and DNS costs, Azure and GCP egress above their free amounts, ALB LCU charges.

### Arithmetic

**Cloudflare Paid, marginal rates per Lobby-hour:** duration 450 x $12.50/1M = $0.005625; DO requests 1,300 x $0.15/1M = $0.000195; Worker requests 1,180 x $0.30/1M = $0.000354; rows written 1,230 x $1.00/1M = $0.00123; CPU 1,180 x 5 ms x $0.02/1M = $0.000118. Sum = **$0.007522** per Lobby-hour beyond the included allowances.

- 1 Lobby (30 Lobby-hours): duration 13,500 GB-s, DO requests 39,000, Worker requests 35,400, CPU 177,000 ms, rows 36,900. All under the included amounts. Total = $5.00.
- 10 Lobbies (300): 135,000 GB-s, 390,000 DO requests, 354,000 Worker requests, 1.77M CPU-ms, 369,000 rows. All under the included amounts. Total = $5.00.
- 100 Lobbies (3,000): 1,350,000 GB-s, minus 400,000 included = 950,000, rounded up to 1,000,000 x $12.50/1M = $12.50. DO requests 3.9M minus 1M = 2.9M, rounded up to 3M x $0.15/1M = $0.45. Worker requests 3.54M, CPU 17.7M ms, rows 3.69M, all under included. Total = $5 + $12.50 + $0.45 = $17.95.

**Cloudflare Free:** per day, 1 Lobby-hour a day uses 450 GB-s, 10 Lobby-hours a day 4,500 GB-s (both under 13,000), so $0. 100 a day needs 45,000 GB-s, well over 13,000 (the spike's ceiling is about 29 Lobby-hours a day), so the Free plan fails at that level.

**AWS Lambda + API Gateway WebSocket + DynamoDB, per Lobby-hour (Assumptions: 1 Lambda invocation per delta = 3,600; 256 MB, 100 ms each; state document 4 KB so 4 WRU per persisted write; 1 strongly consistent 4 KB read (1 RRU) per delta):**
messages 37,100 x $1/1M = $0.0371; connection minutes 10 x 60 = 600 x $0.25/1M = $0.00015; Lambda requests 3,600 x $0.20/1M = $0.00072; Lambda duration 3,600 x 0.25 GB x 0.1 s = 90 GB-s x $0.0000166667 = $0.0015; DynamoDB writes 1,230 x 4 WRU x $0.625/1M = $0.003075; reads 3,600 x $0.125/1M = $0.00045. Sum = **$0.042995**. Monthly: 30 x = $1.29; 300 x = $12.90; 3,000 x = $128.99. This ignores the 12-month and credit allowances and the unpriced timer service. Message billing is 86% of the total.

**Fixed boxes (730 hours):**
- Fargate ARM 0.25 vCPU + 0.5 GB: 0.25 x $0.03238 + 0.5 x $0.00356 = $0.009875 per hour x 730 = $7.21; plus one public IPv4 $0.005 x 730 = $3.65; total $10.86. Step up for 100 Lobbies, Assumption 0.5 vCPU + 1 GB: 0.5 x $0.03238 + 1 x $0.00356 = $0.01975 x 730 = $14.42 + $3.65 = $18.07. An ALB for TLS would add $0.0225 x 730 = $16.43 plus LCU charges (not modelled).
- EC2 t4g on-demand: nano $0.0042 x 730 = $3.07; micro $0.0084 x 730 = $6.13; small $0.0168 x 730 = $12.26; each plus $3.65 public IPv4. Levels: nano $6.72, micro $9.78, small $15.91. The t4g.small free trial ends 2026-12-31, so it does not help a launch after that date.
- Lightsail instance: $5, $7, $12 for the three levels. Lightsail container nano/micro/small: $7, $10, $15.
- App Runner: Assumption smallest 0.25 vCPU + 0.5 GB (not read from the price page). Provisioned memory 0.5 x $0.007 x 730 = $2.56 per instance; active hour 0.25 x $0.064 + 0.5 x $0.007 = $0.0195. 1 and 10 Lobbies: $2.56 + 30 x $0.0195 = $3.14. 100 Lobbies, two instances: 2 x $2.56 + 60 x $0.0195 = $6.28.
- Azure App Service B1 Linux: $0.017 x 730 = $12.41; two instances for 100 Lobbies (Assumption) = $24.82.
- Azure Container Apps scale-to-zero outside play, 0.25 vCPU + 0.5 GiB: 30 instance-hours = 27,000 vCPU-s and 54,000 GiB-s (both under the 180,000 / 360,000 grants) = $0; two replicas for 60 hours = 54,000 vCPU-s and 108,000 GiB-s, still $0. Always-on with active rates for comparison: (0.25 x 2,628,000 s = 657,000 vCPU-s, minus 180,000) x $0.000024 = $11.45 + (1,314,000 GiB-s minus 360,000) x $0.000003 = $2.86 = $14.31 a month.
- Cloud Run, instance-based billing, Assumption 1 vCPU + 0.5 GiB: $0.000018 x 3,600 + 0.5 x $0.000002 x 3,600 = $0.0684 per instance-hour. 30 hours = 108,000 vCPU-s and 54,000 GiB-s, under the 240,000 / 450,000 free amounts = $0. 60 hours (100 Lobbies, two instances) = 216,000 vCPU-s, still under = $0. The 450,000 GiB-s allowance would cover 250 hours at 0.5 GiB; vCPU allowance is the binding one at 66.7 instance-hours.
- GCP e2-micro: $0 for the instance, disk and first 1 GB egress. Egress at 3.2 GB (10 Lobbies) and 32 GB (100 Lobbies) is above the 1 GB allowance, and the overage price was not fetched, so it is **unverified** and excluded.
- Azure Functions Flex + Web PubSub Standard: unit $1.61 x 30 = $48.30 per month, 1 unit for 1 and 10 Lobbies (100 connections of 1,000), 2 units for 100 Lobbies (1,000 connections equals the unit cap; Assumption) = $96.60. Functions on demand per Lobby-hour (Assumptions 3,600 executions, 512 MB, 100 ms): 3,600 x $0.0000004 = $0.00144 + 180 GB-s x $0.000026 = $0.00468 = $0.00612. Totals: 1 Lobby $48.30 + 30 x $0.00612 = $48.48; 10 Lobbies $48.30 + $1.84 = $50.14; 100 Lobbies $96.60 + 3,000 x $0.00612 = $18.36 = $114.96. Message overage is excluded: 37,100 messages per Lobby-hour x 100 Lobby-hours a day is 3.71M a day against "free for the first 1,000,000 messages" per unit (Inference: per unit per day), which would add about $1 per million over; unverified, excluded.
- Firestore as a state store only (no compute): per Lobby-hour 1,230 writes x $0.09/100,000 = $0.001107; Assumption 3,600 reads x $0.03/100,000 = $0.00108; sum $0.002187. Daily free quotas absorb 1 and 10 Lobbies a day (12,300 writes and 36,000 reads a day are under 20,000 and 50,000), so $0. At 100 a day: 123,000 writes minus 20,000 = 103,000 x $0.09/100,000 = $0.0927 a day; 360,000 reads minus 50,000 = 310,000 x $0.03/100,000 = $0.093 a day; $0.1857 x 30 = $5.57 a month. It needs a compute host on top.

### Monthly estimates (USD)

| Option | 1 Lobby/day (30 Lobby-h) | 10 Lobbies/day (300) | 100 Lobbies/day (3,000) | Notes |
|---|---|---|---|---|
| Cloudflare Workers Free (Worker + SQLite DO) | $0 | $0 | fails (needs 45,000 GB-s a day vs 13,000 cap) | stops, not billed |
| Cloudflare Workers Paid | $5.00 | $5.00 | $17.95 | included allowances absorb all but duration and DO requests at 100 |
| AWS Lambda + API Gateway WS + DynamoDB | $1.29 | $12.90 | $128.99 | excludes timers (unverified), free tiers, logs |
| AWS Fargate ARM (+ IPv4) | $10.86 | $10.86 | $18.07 | no ALB; ALB adds $16.43 |
| AWS EC2 t4g (+ IPv4) | $6.72 (nano) | $9.78 (micro) | $15.91 (small) | on-demand; sizing unbenchmarked |
| AWS Lightsail instance | $5 | $7 | $12 | transfer 1 to 3 TB included |
| AWS Lightsail container service | $7 (Nano) | $10 (Micro) | $15 (Small) | 500 GB transfer included |
| AWS App Runner | $3.14 | $3.14 | $6.28 | WebSocket support not confirmed; smallest size assumed |
| Azure Container Apps Consumption | $0 | $0 | $0 | inside monthly grant; needs card; replica sharing of in-memory state not checked |
| Azure App Service B1 (Linux) | $12.41 | $12.41 | $24.82 | Always On supported |
| Azure App Service Free F1 | $0 | not viable | not viable | 5 WebSockets, 60 CPU minutes a day, no Always On |
| Azure Functions Flex + Web PubSub Standard | $48.48 | $50.14 | $114.96 | Free tier is 20 connections, so cannot hold 100 players; message overage excluded |
| GCP Cloud Run (instance-based) | $0 | $0 | $0 | inside free amounts under the peak-overlap assumption |
| GCP e2-micro always free | $0 | $0 plus unverified egress | $0 plus unverified egress | egress over 1 GB: price unverified |
| GCP Firestore (store only) | $0 | $0 | $5.57 | add a compute host |

Reading: at 100 Lobbies a day the three cheapest options are Azure Container Apps and Cloud Run (free grants, if one or two small instances really hold 1,000 players, which is untested), Cloudflare Paid at $17.95, and always-on boxes at $6 to $25. The message-priced AWS and Azure PubSub routes are 5 to 10 times higher.

## Uncertainties

- **Workload figures are scaled from a 3-minute local run**, not a deployed hour. Duration (450 GB-s) assumes an always-awake 128 MB room.
- **Server capacity is unmeasured.** Every always-on and per-instance estimate assumes a small instance can hold 10 to 100 Lobbies. No Node benchmark exists.
- **AWS always-free coverage:** I could not confirm which services are in the "30+ always free" set; Lambda is described as monthly, API Gateway WebSocket allowances as 12-month new-customer. DynamoDB's free tier is tied to provisioned capacity; on-demand free allowance not found.
- **AWS timer pricing for the Lambda route** (scheduler or Step Functions) was not fetched: unverified, excluded.
- **AWS regions:** all AWS figures are us-east-1; Azure eastus; GCP us-central1; Cloudflare is global. Other regions may differ.
- **Fargate and App Runner minimum sizes** (0.25 vCPU / 0.5 GB) and **App Runner WebSocket support and new-customer availability** were not confirmed from the pages read.
- **Lightsail free trial:** the page names none ("refers you to the AWS Free Tier FAQs").
- **Azure Container Apps "Environment Management Hour" $0.10 per hour** appears in the Retail Prices API with an effective date of 2026-09-01. The billing doc (updated 2026-03-25) does not mention it, and search results about it conflict (a Q&A post reports a $0.10 per hour charge on a consumption-only environment, but docs say a consumption-only environment has none). Unverified. If it applied it would add about $73 a month and change the ranking.
- **Azure Web PubSub message inclusion** ("free for the first 1,000,000 messages") does not say per unit per day or per month on the page text I read. The $1 per 1M extra-message price is from the Retail Prices API.
- **Azure and GCP egress prices** were not fetched.
- **GCP Firestore card requirement:** Firestore's page says billing is needed for more quota; the Free Tier doc says products with a Free Tier need a billing account. Whether a Firestore-only free database needs one was not resolved.
- **GCP Cloud Run price columns:** I took the Iowa (us-central1) column as the first price column in the page text; the other regions appear in lists I could not align to columns.
- **Cloudflare card:** "no credit card required" is from a search-result summary of the DO page, not from the sign-up flow. Cloudflare's own pages disagree on rows-read limits (Workers plans page vs DO pricing page); I used the DO pricing page (5M per day, same as `stack-and-hosting.md`).
- **Cloudflare spending limits** are described on both pricing pages but I did not read their configuration docs.
- **Prices change.** AWS Price List files carry the publication dates in the tables; Azure rows carry effective dates in the API response.

## Sources (all accessed 2026-12-14)

AWS
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonApiGateway/current/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSAppRunner/current/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonLightsail/current/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/us-east-1/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.json
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSELB/current/index.json
- https://aws.amazon.com/lambda/pricing/
- https://aws.amazon.com/api-gateway/pricing/
- https://aws.amazon.com/dynamodb/pricing/ and https://aws.amazon.com/dynamodb/pricing/on-demand/
- https://aws.amazon.com/fargate/pricing/
- https://aws.amazon.com/apprunner/pricing/
- https://aws.amazon.com/lightsail/pricing/
- https://aws.amazon.com/ec2/pricing/on-demand/
- https://aws.amazon.com/ec2/instance-types/t4/
- https://aws.amazon.com/free/ and https://aws.amazon.com/free/free-tier-faqs/
- https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html

Azure
- https://prices.azure.com/api/retail/prices (queries for 'Azure Container Apps', 'Azure App Service', 'Functions', 'Web PubSub', 'SignalR'; region eastus)
- https://azure.microsoft.com/en-us/pricing/details/container-apps/
- https://azure.microsoft.com/en-us/pricing/details/app-service/linux/
- https://azure.microsoft.com/en-us/pricing/details/web-pubsub/
- https://azure.microsoft.com/en-us/pricing/details/signalr-service/
- https://azure.microsoft.com/en-us/free/
- https://learn.microsoft.com/en-us/azure/container-apps/billing (updated 2026-03-25)
- https://learn.microsoft.com/en-us/azure/azure-functions/functions-scale (updated 2026-11-17)
- https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/azure-subscription-service-limits

GCP
- https://docs.cloud.google.com/run/pricing
- https://docs.cloud.google.com/run/docs/triggering/websockets
- https://docs.cloud.google.com/firestore/pricing
- https://docs.cloud.google.com/free/docs/free-cloud-features

Cloudflare
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/pricing/

Repo
- docs/research/spike-05-findings.md (per Lobby-hour figures)
- docs/research/stack-and-hosting.md (style and earlier host verdicts)

## Machine-readable pricing

`perLobbyHourUsd` is the marginal cost per Lobby-hour beyond fixed and included amounts, computed above. For per-instance options it is the instance-hour price divided by an assumed 10 Lobbies per instance. `null` means unverified or not meaningful. `fixedMonthlyUsd` is the monthly figure for the smallest reference size at 1 Lobby; see the notes for size steps. `freeCardRequired` is true when the free route needs a payment card. `billsOverFree` is true when exceeding the free route is billed, false when it stops or fails.

```json
{
  "PRICING": {
    "asOf": "2026-12-14",
    "currency": "USD",
    "workloadPerLobbyHour": {
      "workerRequests": 1180,
      "durableObjectRequests": 1300,
      "rowsWritten": 1230,
      "durableObjectGbSeconds": 450,
      "outboundMessages": 36000,
      "inboundMessages": 1100
    },
    "options": [
      {
        "id": "cloudflare-workers-free",
        "name": "Cloudflare Workers Free + SQLite Durable Object",
        "kind": "serverless-stateful",
        "freeCardRequired": false,
        "billsOverFree": false,
        "fixedMonthlyUsd": 0,
        "perLobbyHourUsd": 0,
        "notes": "Hard cap about 28.9 Lobby-hours a day (13,000 GB-s a day at 450 GB-s per Lobby-hour); fails closed with errors. Card not required per DO page summary (sign-up flow not read).",
        "sourceUrls": [
          "https://developers.cloudflare.com/durable-objects/platform/pricing/",
          "https://developers.cloudflare.com/workers/platform/pricing/"
        ]
      },
      {
        "id": "cloudflare-workers-paid",
        "name": "Cloudflare Workers Paid + SQLite Durable Object",
        "kind": "serverless-stateful",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 5,
        "perLobbyHourUsd": 0.007522,
        "notes": "Per-Lobby-hour rate applies only beyond included allowances (400,000 GB-s, 1M DO requests, 10M Worker requests, 30M CPU-ms, 50M rows written per month); billable units round up. Worker CPU 5 ms per request is an assumption. Estimates: 30 Lobby-h $5.00, 300 $5.00, 3,000 $17.95.",
        "sourceUrls": [
          "https://developers.cloudflare.com/durable-objects/platform/pricing/",
          "https://developers.cloudflare.com/workers/platform/pricing/"
        ]
      },
      {
        "id": "aws-lambda-apigw-websocket-dynamodb",
        "name": "AWS Lambda + API Gateway WebSocket + DynamoDB on-demand",
        "kind": "serverless-stateless",
        "freeCardRequired": false,
        "billsOverFree": true,
        "fixedMonthlyUsd": 0,
        "perLobbyHourUsd": 0.042995,
        "notes": "Message billing is 86% of cost (37,100 messages per Lobby-hour at $1 per 1M). Excludes the timer service (unverified), free-tier allowances, logs. AWS Free plan closes the account at 6 months or when credits run out; Paid plan bills overage. DynamoDB on-demand has no free request allowance (Inference).",
        "sourceUrls": [
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/index.json",
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonApiGateway/current/index.json",
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/index.json",
          "https://aws.amazon.com/free/free-tier-faqs/"
        ]
      },
      {
        "id": "aws-fargate-arm",
        "name": "AWS ECS Fargate ARM 0.25 vCPU / 0.5 GB always-on (+ public IPv4)",
        "kind": "always-on-container",
        "freeCardRequired": false,
        "billsOverFree": true,
        "fixedMonthlyUsd": 10.86,
        "perLobbyHourUsd": 0,
        "notes": "$0.009875 per hour x 730 = $7.21 plus IPv4 $3.65. No ALB (adds $16.43 a month). 100 Lobbies assumes 0.5 vCPU / 1 GB = $18.07. Capacity unbenchmarked. No free allowance for Fargate.",
        "sourceUrls": [
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/index.json",
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.json",
          "https://aws.amazon.com/fargate/pricing/"
        ]
      },
      {
        "id": "aws-ec2-t4g",
        "name": "AWS EC2 t4g on-demand (nano/micro/small) + public IPv4",
        "kind": "always-on-vm",
        "freeCardRequired": false,
        "billsOverFree": true,
        "fixedMonthlyUsd": 6.72,
        "perLobbyHourUsd": 0,
        "notes": "t4g.nano $3.07 + IPv4 $3.65 = $6.72; micro $9.78; small $15.91. t4g.small free trial (750 h a month) ends 2026-12-31. No always-free VM found on AWS (Inference). Sizing unbenchmarked.",
        "sourceUrls": [
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/us-east-1/index.json",
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.json",
          "https://aws.amazon.com/ec2/instance-types/t4/"
        ]
      },
      {
        "id": "aws-lightsail-instance",
        "name": "AWS Lightsail instance (Linux, public IPv4)",
        "kind": "always-on-vm",
        "freeCardRequired": false,
        "billsOverFree": true,
        "fixedMonthlyUsd": 5,
        "perLobbyHourUsd": 0,
        "notes": "$5 (0.5 GB), $7 (1 GB), $12 (2 GB); 1 to 3 TB transfer included, only outbound overage billed. Free trial terms not stated on the page. Sizing unbenchmarked.",
        "sourceUrls": ["https://aws.amazon.com/lightsail/pricing/"]
      },
      {
        "id": "aws-lightsail-container",
        "name": "AWS Lightsail container service (Nano/Micro/Small node)",
        "kind": "always-on-container",
        "freeCardRequired": false,
        "billsOverFree": true,
        "fixedMonthlyUsd": 7,
        "perLobbyHourUsd": 0,
        "notes": "Nano $7 (0.25 shared vCPU, 512 MB), Micro $10 (1 GB), Small $15 (0.5 vCPU, 1 GB); 500 GB transfer included, then from $0.09 per GB. Sizing unbenchmarked.",
        "sourceUrls": ["https://aws.amazon.com/lightsail/pricing/"]
      },
      {
        "id": "aws-app-runner",
        "name": "AWS App Runner (0.25 vCPU / 0.5 GB assumed)",
        "kind": "per-instance-container",
        "freeCardRequired": false,
        "billsOverFree": true,
        "fixedMonthlyUsd": 2.56,
        "perLobbyHourUsd": 0.00195,
        "notes": "Provisioned memory $0.007 per GB-hour x 0.5 GB x 730 = $2.56; active $0.0195 per instance-hour divided by an assumed 10 Lobbies per instance. WebSocket support and new-customer availability not confirmed from the pages read. No free tier.",
        "sourceUrls": [
          "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSAppRunner/current/index.json",
          "https://aws.amazon.com/apprunner/pricing/"
        ]
      },
      {
        "id": "azure-container-apps-consumption",
        "name": "Azure Container Apps Consumption (0.25 vCPU / 0.5 GiB)",
        "kind": "per-instance-container",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 0,
        "perLobbyHourUsd": 0.0027,
        "notes": "Active $0.027 per instance-hour divided by an assumed 10 Lobbies per instance. Monthly grant 180,000 vCPU-s, 360,000 GiB-s, 2M requests absorbs 30 to 60 instance-hours, so estimates are $0 at all three levels. An 'Environment Management Hour' meter ($0.10 per hour, effective 2026-09-01) appears in the price API but is unverified for Consumption-only environments and excluded.",
        "sourceUrls": [
          "https://prices.azure.com/api/retail/prices",
          "https://learn.microsoft.com/en-us/azure/container-apps/billing",
          "https://azure.microsoft.com/en-us/free/"
        ]
      },
      {
        "id": "azure-app-service-b1-linux",
        "name": "Azure App Service Basic B1 (Linux)",
        "kind": "always-on-vm",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 12.41,
        "perLobbyHourUsd": 0,
        "notes": "$0.017 per hour x 730. Always On supported; about 50K WebSockets per Linux instance. 100 Lobbies assumes two instances ($24.82). Azure 12-month free VMs are B1s-class, not App Service.",
        "sourceUrls": [
          "https://prices.azure.com/api/retail/prices",
          "https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/azure-subscription-service-limits"
        ]
      },
      {
        "id": "azure-app-service-free-f1",
        "name": "Azure App Service Free (F1)",
        "kind": "always-on-vm",
        "freeCardRequired": true,
        "billsOverFree": false,
        "fixedMonthlyUsd": 0,
        "perLobbyHourUsd": null,
        "notes": "Not viable: 5 WebSockets per instance, 60 CPU minutes a day, no Always On listed, and the pricing page says production use is not supported.",
        "sourceUrls": [
          "https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/azure-subscription-service-limits",
          "https://azure.microsoft.com/en-us/pricing/details/app-service/linux/"
        ]
      },
      {
        "id": "azure-functions-flex-web-pubsub",
        "name": "Azure Functions Flex Consumption + Web PubSub Standard",
        "kind": "serverless-stateless",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 48.3,
        "perLobbyHourUsd": 0.00612,
        "notes": "Standard unit $1.61 per day x 30 = $48.30; 2 units assumed at 100 Lobbies ($96.60). perLobbyHourUsd is Functions only (3,600 executions, 512 MB, 100 ms, assumptions). Extra messages $1 per 1M beyond the included 1M (unit and period unclear) are excluded. Web PubSub Free tier (20 connections) cannot hold 100 players. Consumption plan on Linux is retired; use Flex.",
        "sourceUrls": [
          "https://prices.azure.com/api/retail/prices",
          "https://azure.microsoft.com/en-us/pricing/details/web-pubsub/",
          "https://learn.microsoft.com/en-us/azure/azure-functions/functions-scale"
        ]
      },
      {
        "id": "azure-functions-flex-signalr",
        "name": "Azure Functions Flex Consumption + SignalR Service Standard",
        "kind": "serverless-stateless",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 48.3,
        "perLobbyHourUsd": 0.00612,
        "notes": "Same unit price and limits as Web PubSub Standard ($1.61 per unit per day, 1,000 connections per unit). Free tier 20 connections and 20,000 messages per unit per day. Message overage excluded as above.",
        "sourceUrls": [
          "https://prices.azure.com/api/retail/prices",
          "https://azure.microsoft.com/en-us/pricing/details/signalr-service/"
        ]
      },
      {
        "id": "gcp-cloud-run-instance-based",
        "name": "GCP Cloud Run, instance-based billing (1 vCPU / 0.5 GiB assumed)",
        "kind": "per-instance-container",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 0,
        "perLobbyHourUsd": 0.00684,
        "notes": "$0.0684 per instance-hour divided by an assumed 10 Lobbies per instance. Free 240,000 vCPU-s and 450,000 GiB-s a month covers about 66 instance-hours, so estimates are $0 at all three levels under the peak-overlap assumption. Open WebSockets are billed as instance-based. 60-minute request timeout forces reconnects. Instances do not share in-memory lobby state.",
        "sourceUrls": [
          "https://docs.cloud.google.com/run/pricing",
          "https://docs.cloud.google.com/run/docs/triggering/websockets",
          "https://docs.cloud.google.com/free/docs/free-cloud-features"
        ]
      },
      {
        "id": "gcp-compute-e2-micro-free",
        "name": "GCP Compute Engine e2-micro (Always Free)",
        "kind": "always-on-vm",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 0,
        "perLobbyHourUsd": null,
        "notes": "1 e2-micro per month in us-west1, us-central1 or us-east1, 30 GB-month disk, 1 GB egress. Egress estimate 0.3, 3.2, 32 GB a month at 300 bytes per message (assumption); overage price not fetched, so unverified and excluded.",
        "sourceUrls": ["https://docs.cloud.google.com/free/docs/free-cloud-features"]
      },
      {
        "id": "gcp-firestore-standard",
        "name": "GCP Firestore Standard (state store only)",
        "kind": "datastore",
        "freeCardRequired": true,
        "billsOverFree": true,
        "fixedMonthlyUsd": 0,
        "perLobbyHourUsd": 0.002187,
        "notes": "1,230 writes x $0.09 per 100,000 plus an assumed 3,600 reads x $0.03 per 100,000. Daily free quota (50,000 reads, 20,000 writes) absorbs 1 and 10 Lobbies a day; about $5.57 a month at 100 a day. Needs a separate compute host. Whether a Firestore-only free database needs a billing account is unresolved.",
        "sourceUrls": [
          "https://docs.cloud.google.com/firestore/pricing",
          "https://docs.cloud.google.com/free/docs/free-cloud-features"
        ]
      }
    ]
  }
}
```
