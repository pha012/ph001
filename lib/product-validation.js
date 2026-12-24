'use strict';

function validateText(value, maxLength) {
  if (typeof value !== 'string') {
    return null;
  }

  const text = value.trim();
  if (
    text.length === 0
    || Array.from(text).length > maxLength
    || /[\u0000-\u001f\u007f]/.test(text)
  ) {
    return null;
  }

  return text;
}

function validateProductName(value) {
  return validateText(value, 150);
}

function validateBarcode(value) {
  return validateText(value, 100);
}

module.exports = { validateProductName, validateBarcode };
