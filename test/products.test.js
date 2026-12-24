'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { validateProductName, validateBarcode } = require('../lib/product-validation');
const { createApp } = require('../server');

test('trims valid product names and barcodes', () => {
  assert.equal(validateProductName('  Tea  '), 'Tea');
  assert.equal(validateBarcode('  001234  '), '001234');
});

test('rejects missing, control-character, and overlong product fields', () => {
  assert.equal(validateProductName('   '), null);
  assert.equal(validateBarcode(null), null);
  assert.equal(validateProductName('Tea\nBox'), null);
  assert.equal(validateProductName('x'.repeat(151)), null);
  assert.equal(validateBarcode('x'.repeat(101)), null);
});

test('API stores a product and rejects duplicate barcodes', async (t) => {
  const storedBarcodes = new Set();
  const pool = {
    async query(sql, values) {
      if (!sql.includes('INSERT INTO products')) {
        return { rowCount: 1, rows: [] };
      }

      const [productName, barcode] = values;
      if (storedBarcodes.has(barcode)) {
        return { rowCount: 0, rows: [] };
      }

      storedBarcodes.add(barcode);
      return {
        rowCount: 1,
        rows: [{
          id: '1',
          product_name: productName,
          barcode,
          created_at: '2026-01-01T00:00:00.000Z'
        }]
      };
    }
  };
  const server = createApp(pool).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/api/products`;

  const invalidResponse = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productName: 'Tea', barcode: ' ' })
  });
  assert.equal(invalidResponse.status, 400);

  const firstResponse = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productName: ' Tea ', barcode: ' 001234 ' })
  });
  assert.equal(firstResponse.status, 201);
  assert.deepEqual(
    ((await firstResponse.json()).product),
    {
      id: '1',
      product_name: 'Tea',
      barcode: '001234',
      created_at: '2026-01-01T00:00:00.000Z'
    }
  );

  const duplicateResponse = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productName: 'Other product', barcode: '001234' })
  });
  assert.equal(duplicateResponse.status, 409);

  const pageResponse = await fetch(`http://127.0.0.1:${address.port}/`);
  const page = await pageResponse.text();
  assert.equal(pageResponse.status, 200);
  assert.match(page, /Product name/);
  assert.match(page, /Barcode/);
});
