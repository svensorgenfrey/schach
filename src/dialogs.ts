export type DialogAction = {label: string; action: () => void; primary?: boolean};

export function showDialog(title: string, body: string, actions: DialogAction[]) {
  const dialog = document.querySelector<HTMLDialogElement>('#dialog')!;
  document.querySelector<HTMLElement>('#dialog-title')!.textContent = title;
  document.querySelector<HTMLElement>('#dialog-body')!.innerHTML = body;
  const container = document.querySelector<HTMLElement>('#dialog-actions')!;
  container.replaceChildren();
  for (const item of actions) {
    const button = document.createElement('button');
    button.className = item.primary ? 'button primary' : 'button';
    button.textContent = item.label;
    button.addEventListener('click', () => { dialog.close(); item.action(); });
    container.append(button);
  }
  dialog.showModal();
}
