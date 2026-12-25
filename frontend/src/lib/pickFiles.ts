export function pickFiles(options: { accept?: string; multiple?: boolean }) {
  return new Promise<File[]>(resolve => {
    const picker = Object.assign(document.createElement('input'), { type: 'file', ...options });
    picker.onchange = () => resolve([...(picker.files ?? [])]);
    picker.oncancel = () => resolve([]);
    picker.click();
  });
}
