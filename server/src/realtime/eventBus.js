
import { EventEmitter } from "node:events";

export const eventBus = new EventEmitter();

// Avoid warnings if many internal listeners are added later.
eventBus.setMaxListeners(100);
