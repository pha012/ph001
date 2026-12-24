'use strict';

function validateProductIdentifier(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const identifier = value.trim();
  if (
    identifier.length === 0
    || Array.from(identifier).length > 100
    || /[\u0000-\u001f\u007f]/.test(identifier)
  ) {
    return null;
  }

  return identifier;
}

module.exports = { validateProductIdentifier };
