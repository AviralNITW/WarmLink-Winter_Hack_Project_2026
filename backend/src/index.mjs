import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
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
const ALLOWED_SIZES = new Set(['Any', 'Adult', 'Child', 'Infant']);
const ALLOWED_PRIORITIES = new Set(['Normal', 'High', 'Urgent']);

function safeId(value) { return String(value ?? '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 80); }
function normalizeSize(value) {
  const cleaned = cleanText(value || 'Any', 30);
  return ALLOWED_SIZES.has(cleaned) ? cleaned : 'Any';
}
function supplyItem(input) {
  return { PK: 'SUPPLY', SK: `S#${input.id}`, entity: 'SUPPLY', ...input };
}
function needItem(input) {
  return { PK: 'NEED', SK: `N#${input.id}`, entity: 'NEED', ...input };
}
function deliveryItem(input) {
  return { PK: 'DELIVERY', SK: `D#${input.id}`, entity: 'DELIVERY', ...input };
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

async function seedDemoData() {
  if (process.env.SEED_DEMO_DATA !== 'true') return;
  const [supplies, needs, deliveries] = await Promise.all([
    listPartition('SUPPLY', 'S#'), listPartition('NEED', 'N#'), listPartition('DELIVERY', 'D#')
  ]);
  if (supplies.length || needs.length || deliveries.length) return;
  const now = Date.now();
  const seed = [
    supplyItem({ id: 's-1', category: 'Blankets', quantity: 12, reserved: 0, condition: 'New', area: 'North Campus', sizeGroup: 'Any', status: 'AVAILABLE', demo: true, createdAt: iso() }),
    supplyItem({ id: 's-2', category: 'Warm jackets', quantity: 8, reserved: 3, condition: 'Gently used', area: 'Riverside', sizeGroup: 'Adult', status: 'AVAILABLE', demo: true, createdAt: iso() }),
    supplyItem({ id: 's-3', category: 'Thermal wear', quantity: 20, reserved: 4, condition: 'New', area: 'Old Town', sizeGroup: 'Child', status: 'AVAILABLE', demo: true, createdAt: iso() }),
    needItem({ id: 'n-1', name: 'Evening Shelter', category: 'Blankets', quantity: 15, fulfilled: 0, area: 'North Campus', sizeGroup: 'Any', priority: 'Urgent', neededBy: 'Today', status: 'OPEN', demo: true, createdAt: iso() }),
    needItem({ id: 'n-2', name: 'Little Steps Center', category: 'Thermal wear', quantity: 12, fulfilled: 4, area: 'Old Town', sizeGroup: 'Child', priority: 'High', neededBy: 'Tomorrow', status: 'OPEN', demo: true, createdAt: iso() }),
    needItem({ id: 'n-3', name: 'Riverside Night Team', category: 'Warm jackets', quantity: 10, fulfilled: 3, area: 'Riverside', sizeGroup: 'Adult', priority: 'High', neededBy: 'Tomorrow', status: 'OPEN', demo: true, createdAt: iso() }),
    needItem({ id: 'n-4', name: 'Community Care Point', category: 'Blankets', quantity: 6, fulfilled: 0, area: 'North Campus', sizeGroup: 'Any', priority: 'Normal', neededBy: 'Dec 22', status: 'OPEN', demo: true, createdAt: iso() }),
    deliveryItem({
      id: 'd-1', supplyId: 's-2', needId: 'n-3', quantity: 3, status: 'IN_TRANSIT', volunteer: 'Volunteer A', updatedAt: now - 22 * 60000, demo: true,
      events: [
        { status: 'RESERVED', at: now - 75 * 60000, actor: 'Volunteer A' },
        { status: 'IN_TRANSIT', at: now - 22 * 60000, actor: 'Volunteer A' }
      ]
    }),
    deliveryItem({
      id: 'd-2', supplyId: 's-3', needId: 'n-2', quantity: 4, status: 'RESERVED', volunteer: 'Volunteer B', updatedAt: now - 65 * 60000, demo: true,
      events: [{ status: 'RESERVED', at: now - 65 * 60000, actor: 'Volunteer B' }]
    })
  ];
  for (const item of seed) {
    try { await client.send(new PutCommand({ TableName: tableName, Item: item, ConditionExpression: 'attribute_not_exists(PK)' })); }
    catch (error) { if (error.name !== 'ConditionalCheckFailedException') throw error; }
  }
}

async function fetchSnapshot() {
  const [supplies, needs, deliveries] = await Promise.all([
    listPartition('SUPPLY', 'S#'), listPartition('NEED', 'N#'), listPartition('DELIVERY', 'D#')
  ]);
  return { supplies, needs, deliveries, meta: { service: 'warmlink-api', region, timestamp: iso() } };
}

async function dashboard() {
  await seedDemoData();
  return response(200, await fetchSnapshot());
}

async function health() {
  return response(200, { ok: true, service: 'warmlink-api', region, timestamp: iso() });
}

async function createSupply(input) {
  const quantity = Number(input.quantity);
  const category = cleanText(input.category, 50);
  const area = cleanText(input.area, 60);
  if (!category || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || !area) {
    return response(400, { message: 'Add a category, a valid quantity from 1 to 100, and a general pickup area.' });
  }
  const item = supplyItem({
    id: randomUUID(),
    category,
    quantity,
    reserved: 0,
    condition: input.condition === 'New' ? 'New' : 'Gently used',
    area,
    sizeGroup: normalizeSize(input.sizeGroup),
    status: 'AVAILABLE',
    demo: true,
    createdAt: iso()
  });
  await client.send(new PutCommand({ TableName: tableName, Item: item }));
  logEvent('SUPPLY_CREATED', { supplyId: item.id, category, quantity, area });
  return dashboard();
}

async function createNeed(input) {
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
    category,
    quantity,
    fulfilled: 0,
    area,
    sizeGroup: normalizeSize(input.sizeGroup),
    priority,
    neededBy,
    status: 'OPEN',
    demo: true,
    createdAt: iso()
  });
  await client.send(new PutCommand({ TableName: tableName, Item: item }));
  logEvent('NEED_CREATED', { needId: item.id, category, quantity, priority, area });
  return dashboard();
}

async function claim(input) {
  const needId = safeId(input.needId);
  const supplyId = safeId(input.supplyId);
  const quantity = Number(input.quantity);
  const volunteer = cleanText(input.volunteer || 'Demo volunteer', 40) || 'Demo volunteer';
  if (!needId || !supplyId || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    return response(400, { message: 'A valid need, supply, and quantity are required.' });
  }
  const [supplyResult, needResult] = await Promise.all([
    client.send(new GetCommand({ TableName: tableName, Key: { PK: 'SUPPLY', SK: `S#${supplyId}` } })),
    client.send(new GetCommand({ TableName: tableName, Key: { PK: 'NEED', SK: `N#${needId}` } }))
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
            Key: { PK: 'SUPPLY', SK: supply.SK },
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
            Key: { PK: 'NEED', SK: need.SK },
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
              demo: true,
              events: [{ status: 'RESERVED', at: nowMs, actor: volunteer }]
            }),
            ConditionExpression: 'attribute_not_exists(PK)'
          }
        }
      ]
    }));
    logEvent('CLAIM_ACCEPTED', { deliveryId, supplyId, needId, quantity, volunteer, nextSupplyStatus, nextNeedStatus });
    const snapshot = await fetchSnapshot();
    return response(200, { ...snapshot, claim: { deliveryId, supplyId, needId, quantity, volunteer, status: 'RESERVED' } });
  } catch (error) {
    if (error.name === 'TransactionCanceledException') {
      const reasons = (error.CancellationReasons || []).map(r => r.Code).filter(Boolean);
      logEvent('CLAIM_CONFLICT_PREVENTED', { supplyId, needId, quantity, volunteer, reasons });
      return response(409, {
        message: 'Availability changed. Another volunteer claimed this bundle first.',
        code: 'CONFLICT_PREVENTED',
        reasons
      });
    }
    throw error;
  }
}

async function updateStatus(input) {
  const deliveryId = safeId(input.deliveryId);
  const next = input.status;
  const previousByNext = { IN_TRANSIT: 'RESERVED', DELIVERED: 'IN_TRANSIT' };
  if (!deliveryId || !previousByNext[next]) return response(400, { message: 'Unsupported delivery status transition.' });

  const deliveryResult = await client.send(new GetCommand({ TableName: tableName, Key: { PK: 'DELIVERY', SK: `D#${deliveryId}` } }));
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
            Key: { PK: 'DELIVERY', SK: `D#${deliveryId}` },
            UpdateExpression: 'SET #status = :next, updatedAt = :now, events = :events',
            ConditionExpression: '#status = :previous',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':next': next, ':previous': previousByNext[next], ':now': nowMs, ':events': updatedEvents }
          }
        }
      ]
    }));
    logEvent('DELIVERY_STATUS_UPDATED', { deliveryId, from: previousByNext[next], to: next, actor });
  } catch (error) {
    if (error.name === 'TransactionCanceledException' || error.name === 'ConditionalCheckFailedException') {
      return response(409, { message: 'Delivery status changed. Refresh the page.' });
    }
    throw error;
  }
  return dashboard();
}

async function cancelDelivery(input) {
  const deliveryId = safeId(input.deliveryId);
  if (!deliveryId) return response(400, { message: 'A valid deliveryId is required.' });

  const deliveryResult = await client.send(new GetCommand({ TableName: tableName, Key: { PK: 'DELIVERY', SK: `D#${deliveryId}` } }));
  const delivery = deliveryResult.Item;
  if (!delivery) return response(404, { message: 'Delivery record could not be found.' });
  if (!['RESERVED', 'IN_TRANSIT'].includes(delivery.status)) {
    return response(409, { message: 'Only active deliveries can be cancelled.' });
  }

  const [supplyResult, needResult] = await Promise.all([
    client.send(new GetCommand({ TableName: tableName, Key: { PK: 'SUPPLY', SK: `S#${safeId(delivery.supplyId)}` } })),
    client.send(new GetCommand({ TableName: tableName, Key: { PK: 'NEED', SK: `N#${safeId(delivery.needId)}` } }))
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
            Key: { PK: 'SUPPLY', SK: supply.SK },
            UpdateExpression: 'SET reserved = :newReserved, #status = :available, updatedAt = :now',
            ConditionExpression: 'attribute_not_exists(reserved) OR reserved = :oldReserved',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':oldReserved': oldReserved, ':newReserved': newReserved, ':available': 'AVAILABLE', ':now': nowIso }
          }
        },
        {
          Update: {
            TableName: tableName,
            Key: { PK: 'NEED', SK: need.SK },
            UpdateExpression: 'SET fulfilled = :newFulfilled, #status = :open, updatedAt = :now',
            ConditionExpression: 'attribute_not_exists(fulfilled) OR fulfilled = :oldFulfilled',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':oldFulfilled': oldFulfilled, ':newFulfilled': newFulfilled, ':open': 'OPEN', ':now': nowIso }
          }
        },
        {
          Update: {
            TableName: tableName,
            Key: { PK: 'DELIVERY', SK: delivery.SK },
            UpdateExpression: 'SET #status = :cancelled, updatedAt = :nowMs, events = :events',
            ConditionExpression: '#status = :expected',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':cancelled': 'CANCELLED', ':expected': delivery.status, ':nowMs': nowMs, ':events': updatedEvents }
          }
        }
      ]
    }));
    logEvent('DELIVERY_CANCELLED', { deliveryId, supplyId: delivery.supplyId, needId: delivery.needId, quantity: qty, actor });
    return dashboard();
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
    if (method === 'GET' && path.endsWith('/dashboard')) return await dashboard();
    if (method === 'POST' && path.endsWith('/supplies')) return await createSupply(parseBody(event));
    if (method === 'POST' && path.endsWith('/needs')) return await createNeed(parseBody(event));
    if (method === 'POST' && path.endsWith('/claim')) return await claim(parseBody(event));
    if (method === 'POST' && path.endsWith('/status')) return await updateStatus(parseBody(event));
    if (method === 'POST' && path.endsWith('/cancel')) return await cancelDelivery(parseBody(event));
    return response(404, { message: 'Route not found.' });
  } catch (error) {
    logEvent('REQUEST_FAILED', { name: error.name, message: error.message });
    return response(error.statusCode || 500, { message: error.statusCode ? error.message : 'The service could not complete that request.' });
  }
};
