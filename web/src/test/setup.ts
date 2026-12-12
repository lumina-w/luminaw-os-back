import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// Module pages render many w-ui components; a busy runner needs more than the 1 s default to settle.
configure({ asyncUtilTimeout: 4000 });

// jsdom does not implement modal dialogs; w-ui's Dialog calls showModal() and close().
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
}
