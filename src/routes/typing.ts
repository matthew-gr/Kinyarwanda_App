/** True when a key goes to a text field, so card shortcuts such as Space leave it alone. */
export const isTyping = (e: KeyboardEvent): boolean => {
  const t = e.target;
  return (
    t instanceof HTMLElement &&
    (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
  );
};
