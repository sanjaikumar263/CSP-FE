/**
 * Dynamically creates and submits a hidden HTML POST form to iPay88 OPSG (entry.asp).
 * Must run in the customer's browser from the registered Request URL domain so HTTP_REFERER matches.
 */
export function submitIPay88Form(paymentSession) {
  if (!paymentSession || !paymentSession.paymentUrl || !paymentSession.fields) {
    throw new Error('Invalid iPay88 payment session received from server.');
  }

  const form = document.createElement('form');
  form.method = paymentSession.method || 'POST';
  form.action = paymentSession.paymentUrl;
  form.name = 'ePayment';
  form.style.display = 'none';

  Object.entries(paymentSession.fields).forEach(([key, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = value !== undefined && value !== null ? String(value) : '';
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
}
