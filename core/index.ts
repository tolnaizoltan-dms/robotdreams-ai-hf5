// core — a customer widget backendje ezt importálja (nem duplikálja az agent-logikát).
export { askCustomerAgent } from './ask-agent.js';
export type { AskCustomerInput, AskCustomerOutput } from './ask-agent.js';
export { closePool } from './run-sql.js';
export { searchCare } from './care-search.js';
export { checkSensitive } from './escalation.js';
export type {
  CustomerAnswer,
  Source,
  EscalationReason,
  Handoff,
  LogEntry,
} from './types.js';
