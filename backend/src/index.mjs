import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.TABLE_NAME;
const iso = () => new Date().toISOString();
const response = (statusCode, payload) => ({ statusCode, headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(payload) });
const parseBody = event => {
  try { return JSON.parse(event.body || '{}'); }
  catch { throw Object.assign(new Error('Request body must be valid JSON.'), { statusCode: 400 }); }
};
const getPath = event => event.rawPath || event.path || '/';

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
  const result = await client.send(new QueryCommand({
    TableName: tableName,
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
    ExpressionAttributeValues: { ':pk': pk, ':prefix': prefix }
  }));
  return result.Items || [];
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
    deliveryItem({ id: 'd-1', supplyId: 's-2', needId: 'n-3', quantity: 3, status: 'IN_TRANSIT', volunteer: 'Volunteer A', updatedAt: now - 22 * 60000, demo: true }),
    deliveryItem({ id: 'd-2', supplyId: 's-3', needId: 'n-2', quantity: 4, status: 'RESERVED', volunteer: 'Volunteer B', updatedAt: now - 65 * 60000, demo: true })
  ];
  for (const item of seed) {
    try { await client.send(new PutCommand({ TableName: tableName, Item: item, ConditionExpression: 'attribute_not_exists(PK)' })); }
    catch (error) { if (error.name !== 'ConditionalCheckFailedException') throw error; }
  }
}

async function dashboard() {
  await seedDemoData();
  const [supplies, needs, deliveries] = await Promise.all([
    listPartition('SUPPLY', 'S#'), listPartition('NEED', 'N#'), listPartition('DELIVERY', 'D#')
  ]);
  return response(200, { supplies, needs, deliveries });
}

async function createSupply(input) {
  const quantity = Number(input.quantity);
  if (!input.category || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || !input.area?.trim()) {
    return response(400, { message: 'Add a category, a valid quantity from 1 to 100, and a general pickup area.' });
  }
  const item = supplyItem({ id: randomUUID(), category: String(input.category).slice(0, 50), quantity, reserved: 0,
    condition: input.condition === 'New' ? 'New' : 'Gently used', area: String(input.area).trim().slice(0, 60),
    sizeGroup: String(input.sizeGroup || 'Any').slice(0, 30), status: 'AVAILABLE', demo: true, createdAt: iso() });
  await client.send(new PutCommand({ TableName: tableName, Item: item }));
  return dashboard();
}

async function createNeed(input) {
  const quantity = Number(input.quantity);
  if (!input.name?.trim() || !input.category || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || !input.area?.trim()) {
    return response(400, { message: 'Add a group name, category, quantity from 1 to 100, and a general delivery area.' });
  }
  const priorities = ['Normal', 'High', 'Urgent'];
  const item = needItem({ id: randomUUID(), name: String(input.name).trim().slice(0, 60), category: String(input.category).slice(0, 50),
    quantity, fulfilled: 0, area: String(input.area).trim().slice(0, 60), sizeGroup: String(input.sizeGroup || 'Any').slice(0, 30),
    priority: priorities.includes(input.priority) ? input.priority : 'Normal', neededBy: String(input.neededBy || 'Tomorrow').slice(0, 30),
    status: 'OPEN', demo: true, createdAt: iso() });
  await client.send(new PutCommand({ TableName: tableName, Item: item }));
  return dashboard();
}

async function claim(input) {
  const { needId, supplyId } = input;
  const quantity = Number(input.quantity);
  if (!needId || !supplyId || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) return response(400, { message: 'A valid need, supply, and quantity are required.' });
  const [supplyResult, needResult] = await Promise.all([
    client.send(new GetCommand({ TableName: tableName, Key: { PK: 'SUPPLY', SK: `S#${needSafeId(supplyId)}` } })),
    client.send(new GetCommand({ TableName: tableName, Key: { PK: 'NEED', SK: `N#${needSafeId(needId)}` } }))
  ]);
  const supply = supplyResult.Item, need = needResult.Item;
  if (!supply || !need) return response(404, { message: 'That supply or need could not be found.' });
  if (supply.category !== need.category || (need.sizeGroup && need.sizeGroup !== 'Any' && supply.sizeGroup !== 'Any' && supply.sizeGroup !== need.sizeGroup)) return response(409, { message: 'This bundle is not compatible with that need.' });
  const deliveryId = randomUUID(), now = iso();
  const oldReserved = Number(supply.reserved || 0), oldFulfilled = Number(need.fulfilled || 0);
  const newReserved = oldReserved + quantity, newFulfilled = oldFulfilled + quantity;
  try {
    await client.send(new TransactWriteCommand({
      TransactItems: [
        { Update: { TableName: tableName, Key: { PK: 'SUPPLY', SK: supply.SK },
          UpdateExpression: 'SET reserved = :newReserved, updatedAt = :now',
          ConditionExpression: '#status = :available AND quantity >= :newReserved AND (attribute_not_exists(reserved) OR reserved = :oldReserved)',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { ':oldReserved': oldReserved, ':newReserved': newReserved, ':now': now, ':available': 'AVAILABLE' } } },
        { Update: { TableName: tableName, Key: { PK: 'NEED', SK: need.SK },
          UpdateExpression: 'SET fulfilled = :newFulfilled, updatedAt = :now',
          ConditionExpression: '#status = :open AND quantity >= :newFulfilled AND (attribute_not_exists(fulfilled) OR fulfilled = :oldFulfilled)',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { ':oldFulfilled': oldFulfilled, ':newFulfilled': newFulfilled, ':now': now, ':open': 'OPEN' } } },
        { Put: { TableName: tableName, Item: deliveryItem({ id: deliveryId, supplyId, needId, quantity, status: 'RESERVED', volunteer: 'Demo volunteer', updatedAt: Date.now(), demo: true }), ConditionExpression: 'attribute_not_exists(PK)' } }
      ]
    }));
    const [supplies, needs, deliveries] = await Promise.all([listPartition('SUPPLY', 'S#'), listPartition('NEED', 'N#'), listPartition('DELIVERY', 'D#')]);
    const updatedNeed = needs.find(n => n.id === needId);
    if (updatedNeed && updatedNeed.fulfilled >= updatedNeed.quantity) await client.send(new UpdateCommand({ TableName: tableName, Key: { PK: 'NEED', SK: updatedNeed.SK }, UpdateExpression: 'SET #status = :fulfilled', ExpressionAttributeNames: { '#status': 'status' }, ExpressionAttributeValues: { ':fulfilled': 'FULFILLED' } }));
    return response(200, { supplies, needs: await listPartition('NEED', 'N#'), deliveries });
  } catch (error) {
    if (error.name === 'TransactionCanceledException') return response(409, { message: 'Availability changed. Refresh the page and choose a current match.' });
    throw error;
  }
}

function needSafeId(value) { return String(value).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 80); }

async function updateStatus(input) {
  const deliveryId = needSafeId(input.deliveryId || '');
  const next = input.status;
  const previousByNext = { IN_TRANSIT: 'RESERVED', DELIVERED: 'IN_TRANSIT' };
  if (!deliveryId || !previousByNext[next]) return response(400, { message: 'Unsupported delivery status transition.' });
  try {
    await client.send(new UpdateCommand({ TableName: tableName, Key: { PK: 'DELIVERY', SK: `D#${deliveryId}` },
      UpdateExpression: 'SET #status = :next, updatedAt = :now',
      ConditionExpression: '#status = :previous', ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':next': next, ':previous': previousByNext[next], ':now': Date.now() }, ReturnValues: 'ALL_NEW' }));
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') return response(409, { message: 'Delivery status changed. Refresh the page.' });
    throw error;
  }
  return dashboard();
}

export const handler = async event => {
  try {
    const method = event.requestContext?.http?.method || event.httpMethod || 'GET';
    if (method === 'OPTIONS') return { statusCode: 204, body: '' };
    const path = getPath(event).replace(/\/$/, '') || '/';
    if (method === 'GET' && path.endsWith('/dashboard')) return await dashboard();
    if (method === 'POST' && path.endsWith('/supplies')) return await createSupply(parseBody(event));
    if (method === 'POST' && path.endsWith('/needs')) return await createNeed(parseBody(event));
    if (method === 'POST' && path.endsWith('/claim')) return await claim(parseBody(event));
    if (method === 'POST' && path.endsWith('/status')) return await updateStatus(parseBody(event));
    return response(404, { message: 'Route not found.' });
  } catch (error) {
    console.error('WarmLink request failed', { name: error.name, message: error.message });
    return response(error.statusCode || 500, { message: error.statusCode ? error.message : 'The service could not complete that request.' });
  }
};
