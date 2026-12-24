'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { validateProductIdentifier } = require('../lib/product-identifier');
const { createApp } = require('../server');

test('trims and accepts a product identifier', () => {
  assert.equal(validateProductIdentifier('  SKU-001  '), 'SKU-001');
});

test('rejects empty, non-string, control-character, and overlong identifiers', () => {
  assert.equal(validateProductIdentifier('   '), null);
  assert.equal(validateProductIdentifier(null), null);
  assert.equal(validateProductIdentifier('SKU\n001'), null);
  assert.equal(validateProductIdentifier('x'.repeat(101)), null);
});

test('API stores a valid identifier and rejects duplicates', async (t) => {
  const storedIdentifiers = new Set();
  const pool = {
    async query(sql, values) {
      if (!sql.includes('INSERT INTO product_identifiers')) {
        return { rowCount: 1, rows: [] };
      }

      const identifier = values[0];
      if (storedIdentifiers.has(identifier)) {
        return { rowCount: 0, rows: [] };
      }

      storedIdentifiers.add(identifier);
      return {
        rowCount: 1,
        rows: [{ id: '1', identifier, created_at: '2026-01-01T00:00:00.000Z' }]
      };
    }
  };
  const server = createApp(pool).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/api/product-identifiers`;

  const invalidResponse = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: ' ' })
  });
  assert.equal(invalidResponse.status, 400);

  const firstResponse = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: ' SKU-001 ' })
  });
  assert.equal(firstResponse.status, 201);
  assert.equal((await firstResponse.json()).product.identifier, 'SKU-001');

  const duplicateResponse = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'SKU-001' })
  });
  assert.equal(duplicateResponse.status, 409);
});
