// Sustituto de "cloudflare:workers" para las pruebas en Node (el Workflow real solo existe en Cloudflare).
export class WorkflowEntrypoint {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
}
export class NonRetryableError extends Error {}
