/** Every question the system asks opens in the same dress: DialogV2 with the ink-and-paper classes. */
export const inkDialog = (kind, options) =>
  foundry.applications.api.DialogV2[kind]({
    ...options,
    classes: ['eoc-ink', 'eoc-dialog', ...(options.classes ?? [])],
  });
