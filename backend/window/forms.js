function formValues(form) {
  const values = {};
  for (const field of form.elements)
    if (field.name)
      values[field.name] = field.type === 'checkbox' ? (field.checked ? 'true' : '') : field.value;
  return values;
}
const missingField = (form, values) =>
  [...form.elements].find(
    field => field.name && field.previousElementSibling?.textContent.endsWith('*') && !values[field.name],
  );
async function sendForm(form) {
  const values = formValues(form);
  const missing = missingField(form, values);
  if (missing) {
    missing.focus();
    return toast('Fill in the required fields');
  }
  return api('form', { agentId: cur, entryId: form.dataset.form, values });
}
async function sendSecret(form) {
  const { value } = form.elements.v;
  if (value) await api('secret', { entryId: form.dataset.secret, value });
}

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.dataset.form && !form.dataset.secret) return;
  event.preventDefault();
  try {
    await (form.dataset.form ? sendForm(form) : sendSecret(form));
  } catch (error) {
    toast(error.message);
  }
});
