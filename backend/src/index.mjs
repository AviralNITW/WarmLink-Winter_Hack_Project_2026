import { randomUUID } from 'node:crypto';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const bedrockRegion = process.env.BEDROCK_REGION || 'us-east-1';
const bedrockModelId = process.env.BEDROCK_MODEL_ID || 'amazon.nova-micro-v1:0';
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const geminiModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const bedrock = new BedrockRuntimeClient({ region: bedrockRegion });

async function callGemini(prompt, maxOutputTokens = 320, temperature = 0) {
  if (!geminiApiKey) throw new Error('GEMINI_API_KEY not configured.');
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens, temperature }
      })
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Gemini HTTP ${res.status}`);
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  if (!text) throw new Error('Gemini returned empty output.');
  return text;
}

const tableName = process.env.TABLE_NAME;
const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'unknown';
const iso = () => new Date().toISOString();
const cleanText = (value, max) => String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const response = (statusCode, payload) => ({
  statusCode,
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload)
});
const logEvent = (event, details = {}) => {
  console.log(JSON.stringify({ service: 'warmlink-api', event, region, at: iso(), ...details }));
};
const parseBody = event => {
  try { return JSON.parse(event.body || '{}'); }
  catch { throw Object.assign(new Error('Request body must be valid JSON.'), { statusCode: 400 }); }
};
const getPath = event => event.rawPath || event.path || '/';

const ALLOWED_CATEGORIES = new Set(['Blankets', 'Warm jackets', 'Thermal wear', 'Winter kits']);
const ALLOWED_SIZES = new Set(['Any', 'Adult', 'Child', 'Infant']);
const ALLOWED_PRIORITIES = new Set(['Normal', 'High', 'Urgent']);
const ALLOWED_DEADLINES = new Set(['Today', 'Tomorrow', 'This week', 'Dec 22']);
const PRIORITY_RANK = { Urgent: 0, High: 1, Normal: 2 };
const DEADLINE_RANK = { Today: 0, Tomorrow: 1, 'This week': 2, 'Dec 22': 3 };

function safeId(value) { return String(value ?? '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 80); }
function normalizeWorkspace(value) {
  const cleaned = String(value ?? '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 28);
  return cleaned.length >= 2 ? cleaned : 'demo';
}
function pkFor(ws, entity) {
  return ws === 'demo' ? entity : `WS#${ws}#${entity}`;
}
function getWorkspace(event, body = {}) {
  const raw = body?.workspace || event?.queryStringParameters?.ws || event?.headers?.['x-warmlink-workspace'] || 'demo';
  return normalizeWorkspace(raw);
}
function normalizeCategory(value) {
  const c = cleanText(value, 50);
  return ALLOWED_CATEGORIES.has(c) ? c : 'Blankets';
}
function normalizeSize(value) {
  const cleaned = cleanText(value || 'Any', 30);
  return ALLOWED_SIZES.has(cleaned) ? cleaned : 'Any';
}
function supplyItem(input, ws = 'demo') {
  return { PK: pkFor(ws, 'SUPPLY'), SK: `S#${input.id}`, entity: 'SUPPLY', workspace: ws, ...input };
}
function needItem(input, ws = 'demo') {
  return { PK: pkFor(ws, 'NEED'), SK: `N#${input.id}`, entity: 'NEED', workspace: ws, ...input };
}
function deliveryItem(input, ws = 'demo') {
  return { PK: pkFor(ws, 'DELIVERY'), SK: `D#${input.id}`, entity: 'DELIVERY', workspace: ws, ...input };
}

async function listPartition(pk, prefix) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const result = await client.send(new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
      ExpressionAttributeValues: { ':pk': pk, ':prefix': prefix },
      ExclusiveStartKey
    }));
    if (result.Items) items.push(...result.Items);
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

async function seedDemoData(ws = 'demo') {
  if (ws !== 'demo' || process.env.SEED_DEMO_DATA !== 'true') return;
  const [supplies, needs, deliveries] = await Promise.all([
    listPartition(pkFor(ws, 'SUPPLY'), 'S#'), listPartition(pkFor(ws, 'NEED'), 'N#'), listPartition(pkFor(ws, 'DELIVERY'), 'D#')
  ]);
  if (supplies.length || needs.length || deliveries.length) return;
  const now = Date.now();
  const seed = [
    supplyItem({ id: 's-1', category: 'Blankets', quantity: 12, reserved: 0, condition: 'New', area: 'North Campus', sizeGroup: 'Any', status: 'AVAILABLE', demo: true, createdAt: iso() }, ws),
    supplyItem({ id: 's-2', category: 'Warm jackets', quantity: 8, reserved: 3, condition: 'Gently used', area: 'Riverside', sizeGroup: 'Adult', status: 'AVAILABLE', demo: true, createdAt: iso() }, ws),
    supplyItem({ id: 's-3', category: 'Thermal wear', quantity: 20, reserved: 4, condition: 'New', area: 'Old Town', sizeGroup: 'Child', status: 'AVAILABLE', demo: true, createdAt: iso() }, ws),
    needItem({ id: 'n-1', name: 'Evening Shelter', category: 'Blankets', quantity: 15, fulfilled: 0, area: 'North Campus', sizeGroup: 'Any', priority: 'Urgent', neededBy: 'Today', status: 'OPEN', demo: true, createdAt: iso() }, ws),
    needItem({ id: 'n-2', name: 'Little Steps Center', category: 'Thermal wear', quantity: 12, fulfilled: 4, area: 'Old Town', sizeGroup: 'Child', priority: 'High', neededBy: 'Tomorrow', status: 'OPEN', demo: true, createdAt: iso() }, ws),
    needItem({ id: 'n-3', name: 'Riverside Night Team', category: 'Warm jackets', quantity: 10, fulfilled: 3, area: 'Riverside', sizeGroup: 'Adult', priority: 'High', neededBy: 'Tomorrow', status: 'OPEN', demo: true, createdAt: iso() }, ws),
    needItem({ id: 'n-4', name: 'Community Care Point', category: 'Blankets', quantity: 6, fulfilled: 0, area: 'North Campus', sizeGroup: 'Any', priority: 'Normal', neededBy: 'Dec 22', status: 'OPEN', demo: true, createdAt: iso() }, ws),
    deliveryItem({
      id: 'd-1', supplyId: 's-2', needId: 'n-3', quantity: 3, status: 'IN_TRANSIT', volunteer: 'Volunteer A', updatedAt: now - 22 * 60000, demo: true,
      events: [
        { status: 'RESERVED', at: now - 75 * 60000, actor: 'Volunteer A' },
        { status: 'IN_TRANSIT', at: now - 22 * 60000, actor: 'Volunteer A' }
      ]
    }, ws),
    deliveryItem({
      id: 'd-2', supplyId: 's-3', needId: 'n-2', quantity: 4, status: 'RESERVED', volunteer: 'Volunteer B', updatedAt: now - 65 * 60000, demo: true,
      events: [{ status: 'RESERVED', at: now - 65 * 60000, actor: 'Volunteer B' }]
    }, ws)
  ];
  for (const item of seed) {
    try { await client.send(new PutCommand({ TableName: tableName, Item: item, ConditionExpression: 'attribute_not_exists(PK)' })); }
    catch (error) { if (error.name !== 'ConditionalCheckFailedException') throw error; }
  }
}

async function fetchSnapshot(ws = 'demo') {
  const [supplies, needs, deliveries] = await Promise.all([
    listPartition(pkFor(ws, 'SUPPLY'), 'S#'), listPartition(pkFor(ws, 'NEED'), 'N#'), listPartition(pkFor(ws, 'DELIVERY'), 'D#')
  ]);
  return { supplies, needs, deliveries, workspace: ws, meta: { service: 'warmlink-api', region, workspace: ws, bedrockModelId, bedrockRegion, timestamp: iso() } };
}

async function dashboard(ws = 'demo') {
  await seedDemoData(ws);
  return response(200, await fetchSnapshot(ws));
}

async function health() {
  return response(200, { ok: true, service: 'warmlink-api', region, bedrockModelId, bedrockRegion, timestamp: iso() });
}

// Deterministic fallback parser — never invents quantities or areas
function deterministicInterpret(rawText) {
  const text = cleanText(rawText, 400);
  const low = text.toLowerCase();
  const supplyCue = /\b(have|available|donating|donate|giving|extra|spare|offering|bundle|de rahe|hai mere|available hai)\b/.test(low);
  const needCue = /\b(need|needed|needs|chahiye|chahie|require|required|looking for|shortage|shelter|urgent|lagengi|lagenge|arrange)\b/.test(low);
  const kind = needCue && !supplyCue ? 'need' : supplyCue && !needCue ? 'supply' : (low.includes('chahiye') || low.includes('need') || low.includes('arrange') ? 'need' : 'supply');

  let category = null;
  if (/(jacket|coat|hoodie|blazer)/.test(low)) category = 'Warm jackets';
  else if (/(thermal|inner|warmer|sweater|woollen|woolen)/.test(low)) category = 'Thermal wear';
  else if (/(kit|glove|cap|muffler|sock|beanie|winter kit)/.test(low)) category = 'Winter kits';
  else if (/(blanket|kambal|razai|quilt|shawl)/.test(low)) category = 'Blankets';

  const numbers = [...text.matchAll(/\b([1-9]\d?|100)\b/g)].map(m => Number(m[1]));
  const quantity = numbers.length ? numbers[0] : null;

  let priority = 'Normal';
  if (/(urgent|asap|turant|emergency|tonight|aaj raat|freezing|immediately)/.test(low)) priority = 'Urgent';
  else if (/(high|soon|jaldi|tomorrow|kal|priority)/.test(low)) priority = 'High';

  let neededBy = 'Tomorrow';
  if (/(tonight|aaj|today|turant|immediately)/.test(low)) neededBy = 'Today';
  else if (/(tomorrow|kal)/.test(low)) neededBy = 'Tomorrow';
  else if (/(week|hafte|weekend)/.test(low)) neededBy = 'This week';

  let sizeGroup = 'Any';
  if (/(infant|baby|newborn|toddler)/.test(low)) sizeGroup = 'Infant';
  else if (/(child|kid|kids|bachh|bachch|children|boy|girl)/.test(low)) sizeGroup = 'Child';
  else if (/(adult|men|women|gents|ladies|bade)/.test(low)) sizeGroup = 'Adult';

  let area = null;
  const knownAreas = ['North Campus', 'Riverside', 'Old Town', 'East Market', 'South Gate', 'Central Station', 'City Center'];
  const knownHit = knownAreas.find(a => low.includes(a.toLowerCase()));
  if (knownHit) {
    area = knownHit;
  } else {
    const m = text.match(/\b(?:in|at|near|from)\s+([A-Za-z][A-Za-z\s]{2,26})/i) || text.match(/([A-Za-z][A-Za-z\s]{2,24})\s+(?:mein|me|ke paas)\b/i);
    if (m) {
      const cleaned = m[1].replace(/\b(bhai|ji|urgent|today|tomorrow|tonight|aaj|kal|please|pls|for|need|have|blankets|jackets|thermal|kits|adult|child|new|gently|used)\b.*/i, '').trim();
      if (cleaned.length >= 3) area = cleaned.replace(/\b\w/g, c => c.toUpperCase()).slice(0, 40);
    }
  }

  const missingFields = [];
  if (!category) missingFields.push('category');
  if (quantity === null) missingFields.push('quantity');
  if (!area) missingFields.push('area');

  const clarifications = [];
  if (numbers.length > 1 && /(bach|child|kid|adult|family|log)/.test(low)) {
    clarifications.push(`Are the ${numbers[1]} mentioned (e.g. children) included inside the ${numbers[0]} items, or needed in addition?`);
  }
  if (quantity === null) clarifications.push('Quantity was not specified in the message — confirm exact count before posting.');
  if (!area) clarifications.push('General neighborhood/area is missing — add an area (no home address).');

  return {
    kind,
    name: area ? `${area} Community Request` : null,
    category: category || 'Blankets',
    quantity,
    area,
    sizeGroup,
    priority,
    neededBy,
    condition: /(used|old|second hand|pre-loved|puran|gently)/.test(low) ? 'Gently used' : 'New',
    missingFields,
    clarifications
  };
}

function sanitizeExtracted(raw, fallback) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const kind = obj.kind === 'supply' ? 'supply' : obj.kind === 'need' ? 'need' : fallback.kind;
  const qtyNum = obj.quantity === null || obj.quantity === undefined || obj.quantity === '' ? null : Number(obj.quantity);
  const quantity = qtyNum !== null && Number.isInteger(qtyNum) && qtyNum >= 1 && qtyNum <= 100 ? qtyNum : null;
  const area = obj.area && cleanText(obj.area, 60) && !/^(unknown|missing|n\/a|none)$/i.test(cleanText(obj.area, 60))
    ? cleanText(obj.area, 60)
    : null;
  const name = obj.name && cleanText(obj.name, 60) && !/^(unknown|missing|n\/a|none)$/i.test(cleanText(obj.name, 60))
    ? cleanText(obj.name, 60)
    : (area ? `${area} Community Request` : null);
  const category = ALLOWED_CATEGORIES.has(obj.category) ? obj.category : fallback.category;
  const sizeGroup = ALLOWED_SIZES.has(obj.sizeGroup) ? obj.sizeGroup : fallback.sizeGroup;
  const priority = ALLOWED_PRIORITIES.has(obj.priority) ? obj.priority : fallback.priority;
  const neededBy = ALLOWED_DEADLINES.has(obj.neededBy) ? obj.neededBy : fallback.neededBy;
  const condition = obj.condition === 'Gently used' ? 'Gently used' : 'New';
  const missingFields = Array.isArray(obj.missingFields) ? obj.missingFields.map(x => cleanText(x, 30)).filter(Boolean).slice(0, 6) : [];
  if (quantity === null && !missingFields.includes('quantity')) missingFields.push('quantity');
  if (!area && !missingFields.includes('area')) missingFields.push('area');
  const clarifications = Array.isArray(obj.clarifications) ? obj.clarifications.map(x => cleanText(x, 180)).filter(Boolean).slice(0, 4) : [];
  return { kind, name, category, quantity, area, sizeGroup, priority, neededBy, condition, missingFields, clarifications };
}

async function interpretRequest(input) {
  const message = cleanText(input.message, 400);
  const lang = input.lang === 'hi' ? 'hi' : 'en';
  if (!message || message.length < 3) {
    return response(400, { message: 'Enter a short English, Hindi, or Hinglish message to interpret.' });
  }
  const fallback = deterministicInterpret(message);
  const started = Date.now();
  const prompt = [
    'You extract structured winter relief coordination requests from English, Hindi, or Hinglish WhatsApp-style messages.',
    'STRICT RULES:',
    '1. NEVER invent or guess a missing quantity, area, or deadline. If quantity is not explicitly stated, set quantity to null and include "quantity" in missingFields.',
    '2. If area/location is not explicitly stated, set area to null and include "area" in missingFields. If deadline is not stated, include "neededBy" in missingFields.',
    '3. If the message is incomplete (e.g. "Bachchon ke liye jackets chahiye"), list concise, practical clarification questions in clarifications (e.g. quantity, age group, general area, and deadline).',
    '4. If the message mentions two numbers or an ambiguity (e.g. "18 blankets chahiye, 6 bachche bhi hain"), ask a clarification question in clarifications (e.g. "Are the 6 children included in the 18 blankets, or are 6 child-sized blankets needed in addition?").',
    `5. Write clarifications in ${lang === 'hi' ? 'simple Hindi (Devanagari or Hinglish)' : 'clear English'}.`,
    '6. Allowed categories: "Blankets", "Warm jackets", "Thermal wear", "Winter kits".',
    '7. Allowed sizeGroup: "Any", "Adult", "Child", "Infant". Allowed priority: "Normal", "High", "Urgent". Allowed neededBy: "Today", "Tomorrow", "This week", "Dec 22". Allowed condition: "New", "Gently used".',
    'Return ONLY valid JSON matching: {"kind":"need"|"supply","name":string|null,"category":string,"quantity":number|null,"area":string|null,"sizeGroup":string,"priority":string,"neededBy":string,"condition":string,"missingFields":string[],"clarifications":string[]}.',
    `Message: ${JSON.stringify(message)}`
  ].join('\n');

  try {
    let rawText = '';
    let mode = 'bedrock';
    let modelUsed = bedrockModelId;
    if (geminiApiKey) {
      rawText = await callGemini(prompt, 320, 0);
      mode = 'gemini';
      modelUsed = geminiModel;
    } else {
      const out = await bedrock.send(new ConverseCommand({
        modelId: bedrockModelId,
        messages: [{ role: 'user', content: [{ text: prompt }] }],
        inferenceConfig: { maxTokens: 320, temperature: 0 }
      }));
      rawText = out.output?.message?.content?.[0]?.text || '';
    }
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('AI response did not contain JSON.');
    const parsed = JSON.parse(jsonMatch[0]);
    const extracted = sanitizeExtracted(parsed, fallback);
    const latencyMs = Date.now() - started;
    logEvent('REQUEST_INTERPRETED_AI', { mode, modelUsed, latencyMs, kind: extracted.kind, category: extracted.category, missingCount: extracted.missingFields.length });
    return response(200, { mode, model: modelUsed, region, latencyMs, extracted });
  } catch (error) {
    const latencyMs = Date.now() - started;
    logEvent('REQUEST_INTERPRETED_FALLBACK', { latencyMs, reason: error.message });
    return response(200, { mode: 'deterministic-fallback', reason: error.message, latencyMs, extracted: fallback });
  }
}

function computeAllocationPlan(supplies, needs, sim = {}) {
  const extraQty = Number.isInteger(Number(sim.extraQuantity)) ? Math.max(0, Math.min(100, Number(sim.extraQuantity))) : 0;
  const extraCategory = sim.extraCategory && ALLOWED_CATEGORIES.has(sim.extraCategory) ? sim.extraCategory : 'Blankets';
  const extraArea = cleanText(sim.extraArea || 'All', 60) || 'All';

  const pool = supplies
    .map(s => ({
      id: s.id,
      category: s.category,
      area: s.area,
      sizeGroup: s.sizeGroup || 'Any',
      condition: s.condition || 'New',
      remaining: Math.max(0, Number(s.quantity) - Number(s.reserved || 0)),
      simulated: false
    }))
    .filter(s => s.remaining > 0);

  if (extraQty > 0) {
    pool.push({
      id: 'sim-incoming',
      category: extraCategory,
      area: extraArea === 'All' ? 'Incoming Stock' : extraArea,
      sizeGroup: 'Any',
      condition: 'New',
      remaining: extraQty,
      simulated: true
    });
  }

  const openNeeds = needs
    .map(n => ({ ...n, remainingNeed: Math.max(0, Number(n.quantity) - Number(n.fulfilled || 0)) }))
    .filter(n => n.remainingNeed > 0)
    .sort((a, b) =>
      (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3) ||
      (DEADLINE_RANK[a.neededBy] ?? 4) - (DEADLINE_RANK[b.neededBy] ?? 4) ||
      a.remainingNeed - b.remainingNeed
    );

  const rows = [];
  let totalNeeded = 0;
  let totalSuggested = 0;
  let simulatedFulfilled = 0;

  for (const n of openNeeds) {
    totalNeeded += n.remainingNeed;
    let left = n.remainingNeed;
    const allocations = [];

    const candidates = pool
      .filter(s =>
        s.remaining > 0 &&
        s.category === n.category &&
        (!n.sizeGroup || n.sizeGroup === 'Any' || !s.sizeGroup || s.sizeGroup === 'Any' || s.sizeGroup === n.sizeGroup)
      )
      .sort((a, b) => {
        const areaScoreA = (a.area === n.area || (a.simulated && extraArea === 'All')) ? 1 : 0;
        const areaScoreB = (b.area === n.area || (b.simulated && extraArea === 'All')) ? 1 : 0;
        return Number(a.simulated) - Number(b.simulated) || areaScoreB - areaScoreA || (b.sizeGroup === n.sizeGroup ? 1 : 0) - (a.sizeGroup === n.sizeGroup ? 1 : 0) || b.remaining - a.remaining;
      });

    for (const s of candidates) {
      if (left <= 0) break;
      const take = Math.min(left, s.remaining);
      if (take <= 0) continue;
      s.remaining -= take;
      left -= take;
      totalSuggested += take;
      if (s.simulated) simulatedFulfilled += take;
      allocations.push({
        supplyId: s.id,
        supplyArea: s.area,
        qty: take,
        simulated: s.simulated,
        reason: s.simulated
          ? `Projected from +${extraQty} simulated ${extraCategory.toLowerCase()}`
          : (s.area === n.area ? `Same area (${s.area})` : `Cross-area (${s.area} → ${n.area})`)
      });
    }

    const suggestedTotal = allocations.reduce((sum, a) => sum + a.qty, 0);
    const reasonParts = [`${n.priority} priority`, `by ${n.neededBy || 'Tomorrow'}`];
    if (allocations.length) reasonParts.push(allocations[0].reason);
    else reasonParts.push('No compatible stock left');

    rows.push({
      needId: n.id,
      name: n.name,
      category: n.category,
      area: n.area,
      sizeGroup: n.sizeGroup || 'Any',
      priority: n.priority,
      neededBy: n.neededBy || 'Tomorrow',
      remainingNeed: n.remainingNeed,
      suggestedTotal,
      unmetAfterPlan: Math.max(0, n.remainingNeed - suggestedTotal),
      allocations,
      reasonSummary: reasonParts.join(' · ')
    });
  }

  const areaShortages = {};
  for (const r of rows) {
    if (r.unmetAfterPlan > 0) areaShortages[r.area] = (areaShortages[r.area] || 0) + r.unmetAfterPlan;
  }

  return {
    rows,
    summary: {
      totalAvailable: supplies.reduce((sum, s) => sum + Math.max(0, Number(s.quantity) - Number(s.reserved || 0)), 0) + extraQty,
      totalNeeded,
      totalSuggested,
      unmetTotal: Math.max(0, totalNeeded - totalSuggested),
      simulatedFulfilled,
      needsFullyCovered: rows.filter(r => r.unmetAfterPlan === 0).length,
      needsPartiallyCovered: rows.filter(r => r.suggestedTotal > 0 && r.unmetAfterPlan > 0).length,
      needsUnmet: rows.filter(r => r.suggestedTotal === 0).length,
      unmetByArea: Object.entries(areaShortages).map(([area, shortage]) => ({ area, shortage }))
    }
  };
}

async function planAllocations(input, ws = 'demo') {
  await seedDemoData(ws);
  const snapshot = await fetchSnapshot(ws);
  const lang = input.lang === 'hi' ? 'hi' : 'en';
  const sim = input.simulation || {};
  const baseline = computeAllocationPlan(snapshot.supplies, snapshot.needs, {});
  const hasSim = Number(sim.extraQuantity || 0) > 0;
  const projected = hasSim ? computeAllocationPlan(snapshot.supplies, snapshot.needs, sim) : baseline;

  let explanation = '';
  let explanationMode = 'deterministic';
  let modelUsed = null;
  const firstRow = projected.rows[0];
  const coveredList = projected.rows.filter(r => r.unmetAfterPlan === 0 && r.suggestedTotal > 0).map(r => `${r.name} (${r.suggestedTotal}/${r.remainingNeed} ${r.category}, ${r.area})`);
  const pendingList = projected.rows.filter(r => r.unmetAfterPlan > 0).map(r => `${r.name} (${r.suggestedTotal}/${r.remainingNeed} ${r.category} suggested, ${r.unmetAfterPlan} still needed in ${r.area})`);
  const alertAreas = projected.summary.unmetByArea.map(a => `${a.area}: ${a.shortage} needed`);

  let briefing = {
    summary: lang === 'hi'
      ? `प्राथमिकता (Urgent → High → Normal) और समयसीमा के आधार पर ${projected.summary.totalSuggested} आइटम आवंटित करने का सुझाव है (${projected.summary.unmetTotal} की कमी शेष है)।`
      : `Deterministic plan allocates ${projected.summary.totalSuggested} of ${projected.summary.totalNeeded} needed items by urgency, deadline, and area compatibility (${projected.summary.unmetTotal} remaining shortage).`,
    dispatchFirst: firstRow
      ? `${firstRow.name} (${firstRow.area}) — ${firstRow.priority} priority, needed by ${firstRow.neededBy}. ${firstRow.suggestedTotal > 0 ? `Assign ${firstRow.suggestedTotal} ${firstRow.category.toLowerCase()} first.` : 'Needs immediate donation match.'}`
      : 'No open needs right now.',
    coveredByStock: coveredList.length ? coveredList.join('; ') : 'No requests are fully covered by the proposed allocation.',
    stillPending: pendingList.length ? pendingList.join('; ') : 'All open needs are covered by current stock.',
    donationAlerts: alertAreas.length ? `Additional donations needed in: ${alertAreas.join(', ')}.` : 'No area shortages remaining.'
  };
  let guidance = null;

  if (input.explain || input.briefing) {
    try {
      const prompt = [
        `You are a winter relief coordinator assistant. Respond in ${lang === 'hi' ? 'simple Hindi/Hinglish' : 'clear, concise English'}.`,
        'Use ONLY these exact verified numbers (do not invent numbers):',
        `Available stock: ${projected.summary.totalAvailable}, Total needed: ${projected.summary.totalNeeded}, Suggested allocated: ${projected.summary.totalSuggested}, Remaining shortage: ${projected.summary.unmetTotal}.`,
        `Top priority request: ${firstRow ? `${firstRow.name} in ${firstRow.area} (${firstRow.priority}, by ${firstRow.neededBy}, suggested ${firstRow.suggestedTotal}/${firstRow.remainingNeed} ${firstRow.category})` : 'None'}.`,
        `Covered by stock: ${coveredList.join('; ') || 'None'}.`,
        `Still pending: ${pendingList.join('; ') || 'None'}.`,
        `Area shortages: ${alertAreas.join(', ') || 'None'}.`,
        'Return ONLY valid JSON: {"guidance":string}. Give one short practical coordination tip. Do not mention names, areas, quantities, deadlines, or claim that any delivery has happened. The app displays verified figures separately.'
      ].join('\n');

      let raw = '';
      if (geminiApiKey) {
        raw = await callGemini(prompt, 360, 0.2);
        explanationMode = 'gemini';
        modelUsed = geminiModel;
      } else {
        const out = await bedrock.send(new ConverseCommand({
          modelId: bedrockModelId,
          messages: [{ role: 'user', content: [{ text: prompt }] }],
          inferenceConfig: { maxTokens: 320, temperature: 0.2 }
        }));
        raw = out.output?.message?.content?.[0]?.text || '';
        if (raw) { explanationMode = 'bedrock'; modelUsed = bedrockModelId; }
      }
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const parsed = JSON.parse(m[0]);
        guidance = cleanText(parsed.guidance || '', 240) || null;
      }
      if (!guidance) {
        explanationMode = 'deterministic';
        modelUsed = null;
      }
    } catch (error) {
      explanationMode = 'deterministic';
      modelUsed = null;
      logEvent('PLAN_BRIEFING_FALLBACK', { reason: error.message });
    }
  }
  explanation = briefing.summary;

  logEvent('ALLOCATION_PLAN_GENERATED', {
    totalNeeded: projected.summary.totalNeeded,
    totalSuggested: projected.summary.totalSuggested,
    hasSim,
    explanationMode
  });

  return response(200, {
    baseline,
    projected,
    hasSimulation: hasSim,
    explanation,
    briefing,
    guidance,
    explanationMode,
    model: modelUsed
  });
}

async function createSupply(input, ws = 'demo') {
  const quantity = Number(input.quantity);
  const category = cleanText(input.category, 50);
  const area = cleanText(input.area, 60);
  if (!category || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || !area) {
    return response(400, { message: 'Add a category, a valid quantity from 1 to 100, and a general pickup area.' });
  }
  const item = supplyItem({
    id: randomUUID(),
    category: normalizeCategory(category),
    quantity,
    reserved: 0,
    condition: input.condition === 'New' ? 'New' : 'Gently used',
    area,
    sizeGroup: normalizeSize(input.sizeGroup),
    status: 'AVAILABLE',
    demo: ws === 'demo',
    createdAt: iso()
  }, ws);
  await client.send(new PutCommand({ TableName: tableName, Item: item }));
  logEvent('SUPPLY_CREATED', { ws, supplyId: item.id, category: item.category, quantity, area });
  return dashboard(ws);
}

async function createNeed(input, ws = 'demo') {
  const quantity = Number(input.quantity);
  const name = cleanText(input.name, 60);
  const category = cleanText(input.category, 50);
  const area = cleanText(input.area, 60);
  if (!name || !category || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || !area) {
    return response(400, { message: 'Add a group name, category, quantity from 1 to 100, and a general delivery area.' });
  }
  const priority = ALLOWED_PRIORITIES.has(input.priority) ? input.priority : 'Normal';
  const neededBy = cleanText(input.neededBy || 'Tomorrow', 30) || 'Tomorrow';
  const item = needItem({
    id: randomUUID(),
    name,
    category: normalizeCategory(category),
    quantity,
    fulfilled: 0,
    area,
    sizeGroup: normalizeSize(input.sizeGroup),
    priority,
    neededBy,
    status: 'OPEN',
    demo: ws === 'demo',
    createdAt: iso()
  }, ws);
  await client.send(new PutCommand({ TableName: tableName, Item: item }));
  logEvent('NEED_CREATED', { ws, needId: item.id, category: item.category, quantity, priority, area });
  return dashboard(ws);
}

async function claim(input, ws = 'demo') {
  const needId = safeId(input.needId);
  const supplyId = safeId(input.supplyId);
  const quantity = Number(input.quantity);
  const volunteer = cleanText(input.volunteer || 'Demo volunteer', 40) || 'Demo volunteer';
  if (!needId || !supplyId || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    return response(400, { message: 'A valid need, supply, and quantity are required.' });
  }
  const [supplyResult, needResult] = await Promise.all([
    client.send(new GetCommand({ TableName: tableName, Key: { PK: pkFor(ws, 'SUPPLY'), SK: `S#${supplyId}` } })),
    client.send(new GetCommand({ TableName: tableName, Key: { PK: pkFor(ws, 'NEED'), SK: `N#${needId}` } }))
  ]);
  const supply = supplyResult.Item, need = needResult.Item;
  if (!supply || !need) return response(404, { message: 'That supply or need could not be found.' });
  if (supply.category !== need.category || (need.sizeGroup && need.sizeGroup !== 'Any' && supply.sizeGroup && supply.sizeGroup !== 'Any' && supply.sizeGroup !== need.sizeGroup)) {
    return response(409, { message: 'This bundle is not compatible with that need.' });
  }

  const deliveryId = randomUUID();
  const nowIso = iso();
  const nowMs = Date.now();
  const oldReserved = Number(supply.reserved || 0);
  const oldFulfilled = Number(need.fulfilled || 0);
  const newReserved = oldReserved + quantity;
  const newFulfilled = oldFulfilled + quantity;
  const nextSupplyStatus = newReserved >= Number(supply.quantity) ? 'RESERVED_FULL' : 'AVAILABLE';
  const nextNeedStatus = newFulfilled >= Number(need.quantity) ? 'FULFILLED' : 'OPEN';

  try {
    await client.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: tableName,
            Key: { PK: pkFor(ws, 'SUPPLY'), SK: supply.SK },
            UpdateExpression: 'SET reserved = :newReserved, #status = :nextSupplyStatus, updatedAt = :now',
            ConditionExpression: '#status = :available AND quantity >= :newReserved AND (attribute_not_exists(reserved) OR reserved = :oldReserved)',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: {
              ':oldReserved': oldReserved,
              ':newReserved': newReserved,
              ':nextSupplyStatus': nextSupplyStatus,
              ':now': nowIso,
              ':available': 'AVAILABLE'
            }
          }
        },
        {
          Update: {
            TableName: tableName,
            Key: { PK: pkFor(ws, 'NEED'), SK: need.SK },
            UpdateExpression: 'SET fulfilled = :newFulfilled, #status = :nextNeedStatus, updatedAt = :now',
            ConditionExpression: '#status = :open AND quantity >= :newFulfilled AND (attribute_not_exists(fulfilled) OR fulfilled = :oldFulfilled)',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: {
              ':oldFulfilled': oldFulfilled,
              ':newFulfilled': newFulfilled,
              ':nextNeedStatus': nextNeedStatus,
              ':now': nowIso,
              ':open': 'OPEN'
            }
          }
        },
        {
          Put: {
            TableName: tableName,
            Item: deliveryItem({
              id: deliveryId,
              supplyId,
              needId,
              quantity,
              status: 'RESERVED',
              volunteer,
              updatedAt: nowMs,
              demo: ws === 'demo',
              events: [{ status: 'RESERVED', at: nowMs, actor: volunteer }]
            }, ws),
            ConditionExpression: 'attribute_not_exists(PK)'
          }
        }
      ]
    }));
    logEvent('CLAIM_ACCEPTED', { ws, deliveryId, supplyId, needId, quantity, volunteer, nextSupplyStatus, nextNeedStatus });
    const snapshot = await fetchSnapshot(ws);
    return response(200, { ...snapshot, claim: { deliveryId, supplyId, needId, quantity, volunteer, status: 'RESERVED' } });
  } catch (error) {
    if (error.name === 'TransactionCanceledException') {
      const reasons = (error.CancellationReasons || []).map(r => r.Code).filter(Boolean);
      logEvent('CLAIM_CONFLICT_PREVENTED', { ws, supplyId, needId, quantity, volunteer, reasons });
      return response(409, {
        message: 'Availability changed. Another volunteer claimed this bundle first.',
        code: 'CONFLICT_PREVENTED',
        reasons
      });
    }
    throw error;
  }
}

async function updateStatus(input, ws = 'demo') {
  const deliveryId = safeId(input.deliveryId);
  const next = input.status;
  const previousByNext = { IN_TRANSIT: 'RESERVED', DELIVERED: 'IN_TRANSIT' };
  if (!deliveryId || !previousByNext[next]) return response(400, { message: 'Unsupported delivery status transition.' });

  const deliveryResult = await client.send(new GetCommand({ TableName: tableName, Key: { PK: pkFor(ws, 'DELIVERY'), SK: `D#${deliveryId}` } }));
  const delivery = deliveryResult.Item;
  if (!delivery) return response(404, { message: 'Delivery record could not be found.' });

  const nowMs = Date.now();
  const actor = cleanText(input.volunteer || delivery.volunteer || 'Demo volunteer', 40) || 'Demo volunteer';
  const baseEvents = Array.isArray(delivery.events)
    ? delivery.events
    : [{ status: delivery.status, at: Number(delivery.updatedAt || nowMs), actor }];
  const updatedEvents = [...baseEvents, { status: next, at: nowMs, actor }];

  try {
    await client.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: tableName,
            Key: { PK: pkFor(ws, 'DELIVERY'), SK: `D#${deliveryId}` },
            UpdateExpression: 'SET #status = :next, updatedAt = :now, events = :events',
            ConditionExpression: '#status = :previous',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':next': next, ':previous': previousByNext[next], ':now': nowMs, ':events': updatedEvents }
          }
        }
      ]
    }));
    logEvent('DELIVERY_STATUS_UPDATED', { ws, deliveryId, from: previousByNext[next], to: next, actor });
  } catch (error) {
    if (error.name === 'TransactionCanceledException' || error.name === 'ConditionalCheckFailedException') {
      return response(409, { message: 'Delivery status changed. Refresh the page.' });
    }
    throw error;
  }
  return dashboard(ws);
}

async function cancelDelivery(input, ws = 'demo') {
  const deliveryId = safeId(input.deliveryId);
  if (!deliveryId) return response(400, { message: 'A valid deliveryId is required.' });

  const deliveryResult = await client.send(new GetCommand({ TableName: tableName, Key: { PK: pkFor(ws, 'DELIVERY'), SK: `D#${deliveryId}` } }));
  const delivery = deliveryResult.Item;
  if (!delivery) return response(404, { message: 'Delivery record could not be found.' });
  if (!['RESERVED', 'IN_TRANSIT'].includes(delivery.status)) {
    return response(409, { message: 'Only active deliveries can be cancelled.' });
  }

  const [supplyResult, needResult] = await Promise.all([
    client.send(new GetCommand({ TableName: tableName, Key: { PK: pkFor(ws, 'SUPPLY'), SK: `S#${safeId(delivery.supplyId)}` } })),
    client.send(new GetCommand({ TableName: tableName, Key: { PK: pkFor(ws, 'NEED'), SK: `N#${safeId(delivery.needId)}` } }))
  ]);
  const supply = supplyResult.Item, need = needResult.Item;
  if (!supply || !need) return response(404, { message: 'Linked supply or need could not be found.' });

  const qty = Number(delivery.quantity || 0);
  const oldReserved = Number(supply.reserved || 0);
  const oldFulfilled = Number(need.fulfilled || 0);
  const newReserved = Math.max(0, oldReserved - qty);
  const newFulfilled = Math.max(0, oldFulfilled - qty);
  const nowIso = iso();
  const nowMs = Date.now();
  const actor = cleanText(input.actor || delivery.volunteer || 'Coordinator', 40) || 'Coordinator';
  const baseEvents = Array.isArray(delivery.events)
    ? delivery.events
    : [{ status: delivery.status, at: Number(delivery.updatedAt || nowMs), actor }];
  const updatedEvents = [...baseEvents, { status: 'CANCELLED', at: nowMs, actor }];

  try {
    await client.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: tableName,
            Key: { PK: pkFor(ws, 'SUPPLY'), SK: supply.SK },
            UpdateExpression: 'SET reserved = :newReserved, #status = :available, updatedAt = :now',
            ConditionExpression: 'attribute_not_exists(reserved) OR reserved = :oldReserved',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':oldReserved': oldReserved, ':newReserved': newReserved, ':available': 'AVAILABLE', ':now': nowIso }
          }
        },
        {
          Update: {
            TableName: tableName,
            Key: { PK: pkFor(ws, 'NEED'), SK: need.SK },
            UpdateExpression: 'SET fulfilled = :newFulfilled, #status = :open, updatedAt = :now',
            ConditionExpression: 'attribute_not_exists(fulfilled) OR fulfilled = :oldFulfilled',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':oldFulfilled': oldFulfilled, ':newFulfilled': newFulfilled, ':open': 'OPEN', ':now': nowIso }
          }
        },
        {
          Update: {
            TableName: tableName,
            Key: { PK: pkFor(ws, 'DELIVERY'), SK: delivery.SK },
            UpdateExpression: 'SET #status = :cancelled, updatedAt = :nowMs, events = :events',
            ConditionExpression: '#status = :expected',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':cancelled': 'CANCELLED', ':expected': delivery.status, ':nowMs': nowMs, ':events': updatedEvents }
          }
        }
      ]
    }));
    logEvent('DELIVERY_CANCELLED', { ws, deliveryId, supplyId: delivery.supplyId, needId: delivery.needId, quantity: qty, actor });
    return dashboard(ws);
  } catch (error) {
    if (error.name === 'TransactionCanceledException') {
      return response(409, { message: 'Record changed while cancelling. Refresh and try again.' });
    }
    throw error;
  }
}

export const handler = async event => {
  try {
    const method = event.requestContext?.http?.method || event.httpMethod || 'GET';
    if (method === 'OPTIONS') return { statusCode: 204, body: '' };
    const path = getPath(event).replace(/\/$/, '') || '/';
    if (method === 'GET' && path.endsWith('/health')) return await health();
    if (method === 'GET' && path.endsWith('/dashboard')) return await dashboard(getWorkspace(event));
    if (method === 'POST' && path.endsWith('/interpret')) return await interpretRequest(parseBody(event));
    const body = parseBody(event);
    const ws = getWorkspace(event, body);
    if (method === 'POST' && path.endsWith('/plan')) return await planAllocations(body, ws);
    if (method === 'POST' && path.endsWith('/supplies')) return await createSupply(body, ws);
    if (method === 'POST' && path.endsWith('/needs')) return await createNeed(body, ws);
    if (method === 'POST' && path.endsWith('/claim')) return await claim(body, ws);
    if (method === 'POST' && path.endsWith('/status')) return await updateStatus(body, ws);
    if (method === 'POST' && path.endsWith('/cancel')) return await cancelDelivery(body, ws);
    return response(404, { message: 'Route not found.' });
  } catch (error) {
    logEvent('REQUEST_FAILED', { name: error.name, message: error.message });
    return response(error.statusCode || 500, { message: error.statusCode ? error.message : 'The service could not complete that request.' });
  }
};
