import '@testing-library/jest-dom';

// jsdom has no PointerEvent, so fireEvent.pointerMove would drop clientX, clientY and
// pointerType. A MouseEvent with those fields is enough for the charts' pointer handling.
if (typeof window !== 'undefined' && !('PointerEvent' in window)) {
  class PointerEvent extends MouseEvent {
    pointerType: string;
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? 'mouse';
      this.pointerId = init.pointerId ?? 1;
    }
  }
  Object.defineProperty(window, 'PointerEvent', { value: PointerEvent, writable: true });
}
